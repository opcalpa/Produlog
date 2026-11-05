import { useState, useMemo } from 'react';
import { scopeText } from '../../lib/importScope';
import { useT } from '../../i18n/useI18n';
import { IMAGE_ROLES, IMAGE_ROLE_GROUPS } from '../../utils/imageAnalyzer';
// Valutavalen bor bredvid detekteringen så de två inte kan glida isär.
import { currencyOptions } from '../../utils/inferColumnTypes';

// Review step shown after CSV parse. User confirms the auto-detected
// column types before we commit them to the table store.
//
// Props:
//   headers:     the parsed header objects (name, id)
//   rows:        parsed rows (for preview values)
//   suggestions: parallel array of { type, imageRole?, categoryLevel?, confidence, reason }
//   onConfirm:   (finalHeaders) => void  — called with the user-approved headers
//   onCancel:    () => void              — back out of review
//
// Direction-B dark (chunk 5.4). Styled with inline tokens + pl-* utilities
// so it renders correctly both standalone (TablePage Analyze / import
// wizard) and inside the OnboardingWizard's .pl-root (whose button/input
// reset would otherwise strip Tailwind styling).

// Up to `max` DISTINCT non-empty examples — one value is too thin to trust a
// type guess from; a few makes the guess (and any override) feel grounded.
function sampleValues(rows, colIndex, max = 3) {
  const seen = [];
  for (const row of rows) {
    const v = row?.cells?.[colIndex];
    const s = v != null ? String(v).trim() : '';
    if (s && !seen.includes(s)) {
      seen.push(s);
      if (seen.length >= max) break;
    }
  }
  return seen;
}

const CONF_COLOR = { high: 'var(--good)', medium: 'var(--warn)', low: 'var(--fg-3)' };

function ConfidenceBadge({ level }) {
  const c = CONF_COLOR[level] || CONF_COLOR.low;
  return (
    <span
      className="pl-mono pl-caps"
      style={{ fontSize: 9, padding: '2px 6px', color: c, border: `1px solid ${c}`, opacity: 0.9 }}
    >
      {level}
    </span>
  );
}

const SELECT_STYLE = {
  background: 'var(--bg-3)',
  border: '1px solid var(--rule-2)',
  color: 'var(--fg)',
  fontFamily: 'var(--mono)',
  fontSize: 11,
  padding: '5px 8px',
  outline: 'none',
};

export default function ColumnReviewStep({
  headers, rows, suggestions, onConfirm, onCancel,
  // Hur många produkter butiken HAR. `MAX_PRODUCTS = 24` i ingest-store är ett
  // hårt tak för alla, och fram till 2026-09-03 sa ingenting det: goatlane.com
  // har 76 produkter, katalogen fick 24, och skillnaden syntes först när en
  // kund frågade efter något som inte fanns med. Taket är rimligt (dörr 3
  // hämtar en sida PER produkt) — TYSTNADEN var defekten.
  // Kortet `ur-product-cap-is-silent`. 0 = okänt (CSV/fil har inget tak).
  storeTotal = 0,
  // { kind, handle, applied } ur importen: vad den inklistrade adressen lästes
  // som. Ett tyst "läste hela butiken" när hon pekade på en kollektion är samma
  // defekt som det tysta taket ovan (kort `ingest-pasted-path-all-doors`).
  storeScope = null,
}) {
  const t = useT();
  const scopeLine = scopeText(storeScope, t);
  const [decisions, setDecisions] = useState(() => suggestions.map((s) => ({ ...s })));

  const counts = useMemo(() => {
    const out = { text: 0, 'image-library': 0, category: 0 };
    for (const d of decisions) out[d.type] = (out[d.type] || 0) + 1;
    return out;
  }, [decisions]);

  // How many guesses we're NOT confident about — the rows the user should
  // actually look at. Drives the summary line + per-row highlighting.
  const attentionCount = useMemo(
    () => decisions.filter((d) => d.confidence !== 'high').length,
    [decisions],
  );

  function setDecision(i, patch) {
    setDecisions((prev) => prev.map((d, idx) => (idx === i ? { ...d, ...patch } : d)));
  }

  function handleConfirm() {
    const finalHeaders = headers.map((h, i) => {
      const d = decisions[i];
      const next = { id: h.id, name: h.name, type: d.type };
      if (d.type === 'image-library' && d.imageRole) next.imageRole = d.imageRole;
      if (d.type === 'category' && d.categoryLevel) next.categoryLevel = d.categoryLevel;
      if (d.type === 'price') next.currency = d.currency || 'kr';
      if (d.role) next.role = d.role;
      return next;
    });
    onConfirm(finalHeaders);
  }

  return (
    <div className="pl-fade-up" style={{ width: '100%', maxWidth: 768, margin: '0 auto', color: 'var(--fg)' }}>
      <div style={{ textAlign: 'center', marginBottom: 24 }}>
        <h2 className="pl-display" style={{ fontSize: 24, fontWeight: 700, marginBottom: 8 }}>{t('reviewColumnsTitle')}</h2>
        <p className="pl-fg-2" style={{ fontSize: 13 }}>{t('reviewColumnsDesc')}</p>
      </div>

      <div className="pl-mono pl-caps" style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 14, fontSize: 10, color: 'var(--fg-3)' }}>
        <span>{headers.length} {t('reviewColumnsTotal')}</span>
        {storeTotal > rows.length && (
          <>
            <span style={{ color: 'var(--fg-4)' }}>·</span>
            <span data-import-cap-notice style={{ color: 'var(--warn)' }}>
              {rows.length} {t('reviewOfProducts')} {storeTotal} {t('reviewProducts')}
            </span>
          </>
        )}
        {scopeLine && (
          <>
            <span style={{ color: 'var(--fg-4)' }}>·</span>
            <span data-import-scope={storeScope.kind} style={{ color: storeScope.applied ? undefined : 'var(--warn)' }}>{scopeLine}</span>
          </>
        )}
        <span style={{ color: 'var(--fg-4)' }}>·</span>
        <span>{counts.text} text</span>
        <span style={{ color: 'var(--fg-4)' }}>·</span>
        <span>{counts['image-library']} {t('reviewColumnsImages')}</span>
        <span style={{ color: 'var(--fg-4)' }}>·</span>
        <span>{counts.category} {t('reviewColumnsCategories')}</span>
        <span style={{ flex: 1 }} />
        {/* Re-pitch: "we did the work — just check the few I'm unsure about". */}
        <span style={{ color: attentionCount > 0 ? 'var(--warn)' : 'var(--good)' }}>
          {attentionCount > 0 ? t('reviewNeedsAttention', attentionCount) : t('reviewAllClear')}
        </span>
      </div>

      <div style={{ border: '1px solid var(--rule)', background: 'var(--bg-2)' }}>
        <div style={{ maxHeight: '50vh', overflowY: 'auto' }}>
          <table style={{ width: '100%', fontSize: 13, borderCollapse: 'collapse' }}>
            <thead>
              <tr className="pl-mono pl-caps" style={{ textAlign: 'left', fontSize: 10, color: 'var(--fg-3)' }}>
                <th style={{ padding: '10px 16px', fontWeight: 500, background: 'var(--bg-2)', borderBottom: '1px solid var(--rule-2)', position: 'sticky', top: 0 }}>{t('reviewColumnName')}</th>
                <th style={{ padding: '10px 16px', fontWeight: 500, background: 'var(--bg-2)', borderBottom: '1px solid var(--rule-2)', position: 'sticky', top: 0 }}>{t('reviewColumnSample')}</th>
                <th style={{ padding: '10px 16px', fontWeight: 500, background: 'var(--bg-2)', borderBottom: '1px solid var(--rule-2)', position: 'sticky', top: 0 }}>{t('reviewColumnType')}</th>
                <th style={{ padding: '10px 16px', fontWeight: 500, background: 'var(--bg-2)', borderBottom: '1px solid var(--rule-2)', position: 'sticky', top: 0 }}>{t('reviewColumnDetail')}</th>
              </tr>
            </thead>
            <tbody>
              {headers.map((h, i) => {
                const d = decisions[i];
                const samples = sampleValues(rows, i);
                // Only the uncertain rows earn the badge + reason + highlight; the
                // confident ones stay calm so the eye lands on what needs a look.
                const needsLook = d.confidence !== 'high';
                return (
                  <tr key={h.id} style={{ borderTop: '1px solid var(--rule)', background: needsLook ? 'color-mix(in srgb, var(--warn) 8%, transparent)' : 'transparent' }}>
                    <td style={{ padding: '10px 16px', boxShadow: needsLook ? 'inset 3px 0 0 0 var(--warn)' : 'none' }}>
                      <div style={{ fontWeight: 500, color: 'var(--fg)', maxWidth: 160, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{h.name}</div>
                      {needsLook && (
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 3 }}>
                          <ConfidenceBadge level={d.confidence} />
                          <span className="pl-mono" style={{ fontSize: 10, color: 'var(--fg-3)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{d.reason}</span>
                        </div>
                      )}
                    </td>
                    <td className="pl-mono" style={{ padding: '10px 16px', color: 'var(--fg-3)', fontSize: 11, maxWidth: 200, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={samples.join('   ·   ')}>
                      {samples.length ? samples.join('  ·  ') : <span style={{ color: 'var(--fg-4)' }}>—</span>}
                    </td>
                    <td style={{ padding: '10px 16px' }}>
                      <select
                        value={d.type}
                        onChange={(e) => {
                          const type = e.target.value;
                          const patch = { type };
                          if (type === 'image-library' && !d.imageRole) patch.imageRole = 'main';
                          if (type === 'category' && !d.categoryLevel) patch.categoryLevel = 1;
                          if (type === 'price' && !d.currency) patch.currency = 'kr';
                          setDecision(i, patch);
                        }}
                        style={SELECT_STYLE}
                      >
                        <option value="text">{t('columnTypeText')}</option>
                        <option value="image-library">{t('columnTypeImage')}</option>
                        <option value="category">{t('columnTypeCategory')}</option>
                        <option value="price">{t('columnTypePrice')}</option>
                        {/* 🔑 Utan denna option visar rutan "Text" medan
                            beslutet är 'colors' — en <select> vars value saknar
                            option faller tyst till första posten. Exakt samma
                            lögn som valuta-väljaren hade (se inferColumnTypes). */}
                        <option value="colors">{t('columnTypeColors')}</option>
                      </select>
                    </td>
                    <td style={{ padding: '10px 16px' }}>
                      {d.type === 'image-library' && (
                        <select
                          value={d.imageRole || 'main'}
                          onChange={(e) => setDecision(i, { imageRole: e.target.value })}
                          style={SELECT_STYLE}
                        >
                          {IMAGE_ROLE_GROUPS.map((g) => (
                            <optgroup key={g.key} label={t(g.labelKey)}>
                              {g.roles.map((role) => (
                                <option key={role} value={role}>
                                  {t(IMAGE_ROLES[role].labelKey)}
                                </option>
                              ))}
                            </optgroup>
                          ))}
                        </select>
                      )}
                      {d.type === 'category' && (
                        <select
                          value={d.categoryLevel || 1}
                          onChange={(e) => setDecision(i, { categoryLevel: parseInt(e.target.value, 10) })}
                          style={SELECT_STYLE}
                        >
                          {[1, 2, 3, 4, 5].map((lvl) => (
                            <option key={lvl} value={lvl}>{t('reviewLevelPrefix')} {lvl}</option>
                          ))}
                        </select>
                      )}
                      {d.type === 'price' && (
                        <select
                          value={d.currency || 'kr'}
                          onChange={(e) => setDecision(i, { currency: e.target.value })}
                          style={SELECT_STYLE}
                        >
                          {currencyOptions(d.currency).map(([value, label]) => (
                            <option key={value} value={value}>{label}</option>
                          ))}
                        </select>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 24 }}>
        <button
          onClick={onCancel}
          className="pl-mono pl-caps"
          style={{ padding: '8px 14px', fontSize: 11, color: 'var(--fg-3)', background: 'transparent', border: 0, cursor: 'pointer' }}
        >
          {t('cancel')}
        </button>
        <button
          onClick={handleConfirm}
          className="pl-mono pl-caps"
          style={{ padding: '10px 18px', fontSize: 11, fontWeight: 600, background: 'var(--accent)', color: 'var(--bg)', border: 0, cursor: 'pointer' }}
        >
          {t('reviewConfirm')}
        </button>
      </div>
    </div>
  );
}
