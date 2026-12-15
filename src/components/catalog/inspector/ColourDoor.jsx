import { useState } from 'react';
import useProfileStore from '../../../store/useProfileStore';
import { CURATED_PALETTES } from '../../../data/palettes';
import { mapPaletteToTemplate } from '../../../lib/paletteMapping';
import { CATALOG_TEMPLATES, mapTemplateToDocumentStyles } from '../../../data/catalogTemplates';
import { useT } from '../../../i18n/useI18n';

/* Färger-dörren (Calle 2026-12-15, skissen "en modell, två ingångar"):
   man tänker i tre saker, pappret, texten och märkesfärgen. Tre stora rutor,
   en väljare med varumärkets färger först, fyra färdiga par som rutor. Resten
   (varumärkets färger, alla paletter, sidans bakgrund) ligger under Mer i
   LookDoors. Inga nya nycklar: Papper = catalogBgColor, Text = cellColor och
   textrollerna som läser den, Märkesfärg = accentColor. */

const TEXT_KEYS = ['cellColor', 'nameColor', 'descColor', 'metaColor'];
const MORE = ['#ffffff', '#f4f1ea', '#ece8e0', '#e4d9c6', '#1f1d1a', '#111111', '#2b2622', '#8a6a4a', '#b2452c', '#1b2a41'];
const PAIR_IDS = ['editorial-red', 'nordic-ink'];

const isHex = (c) => typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c);

export default function ColourDoor({ documentStyles, onChange }) {
  const t = useT();
  const s = documentStyles || {};
  const brandColors = useProfileStore((st) => st.brandColors) || [];
  const [pick, setPick] = useState(null);
  const tpl = CATALOG_TEMPLATES.find((x) => x.id === s.templateId) || null;
  const base = tpl ? mapTemplateToDocumentStyles(tpl) : null;

  const paper = s.catalogBgColor || '#ffffff';
  const ink = s.nameColor || s.cellColor || '#1a1a1a';
  const accent = s.accentColor || '#111111';
  const ROLES = [
    { id: 'paper', label: t('cdPaper'), value: paper, patch: (c) => ({ catalogBgColor: c }) },
    { id: 'text', label: t('cdText'), value: ink, patch: (c) => Object.fromEntries(TEXT_KEYS.map((k) => [k, c])) },
    { id: 'accent', label: t('cdAccent'), value: accent, patch: (c) => ({ accentColor: c }) },
  ];
  const cur = ROLES.find((r) => r.id === pick);
  const choose = (c) => { if (cur && isHex(c)) onChange(cur.patch(c)); };

  // Paren: mallens egna färger, varumärkets, och två ur paletterna.
  const anchors = tpl?.styles || s;
  const COLOUR_KEYS = ['catalogBgColor', 'accentColor', ...TEXT_KEYS, 'priceColor', 'coverAccent', 'groupHeaderBg', 'groupHeaderColor'];
  const pairs = [
    // Mallens: dess egna färger, och textfärger mallen inte sätter tas bort
    // (annars blev en Text-färg kvar på metaraderna, mätt 2026-12-15).
    base && { id: 'template', label: t('cdPairTemplate'), patch: Object.fromEntries(COLOUR_KEYS.filter((k) => k in base || TEXT_KEYS.includes(k)).map((k) => [k, k in base ? base[k] : null])) },
    brandColors.length > 1 && { id: 'brand', label: t('cdPairBrand'), patch: mapPaletteToTemplate(brandColors.map((c) => c.hex), anchors).patch },
    ...PAIR_IDS.map((id) => CURATED_PALETTES.find((p) => p.id === id)).filter(Boolean)
      .map((p) => ({ id: p.id, label: p.name.split(' ')[0], patch: mapPaletteToTemplate(p.colors, anchors).patch })),
  ].filter(Boolean).slice(0, 4);
  const isOn = (patch) => Object.keys(patch).length > 0 && Object.entries(patch).every(([k, v]) => (s[k] ?? null) === v);

  const swatch = (bg) => ({ display: 'block', width: '100%', height: 28, borderRadius: 3, background: bg, border: '1px solid var(--rule-2)', boxSizing: 'border-box' });
  const dot = (c, on, onClick, key) => (
    <button key={key || c} type="button" data-cd-swatch={c} onClick={onClick} title={c} aria-pressed={on}
      style={{ width: 24, height: 24, borderRadius: '50%', padding: 0, cursor: 'pointer', background: c, border: '1px solid var(--rule-2)', boxShadow: on ? '0 0 0 2px var(--bg-2), 0 0 0 3px var(--fg)' : 'none' }} />
  );

  return (
    <div data-colour-door>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, marginBottom: 12 }}>
        {ROLES.map((r) => (
          <button key={r.id} type="button" data-cd-role={r.id} aria-expanded={pick === r.id} onClick={() => setPick((p) => (p === r.id ? null : r.id))}
            style={{ flex: '1 1 0', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, background: 'transparent', border: 0, padding: 0, cursor: 'pointer', color: pick === r.id ? 'var(--fg)' : 'var(--fg-3)', fontSize: 11 }}>
            <span style={{ width: 52, height: 52, borderRadius: 10, background: r.value, border: '1px solid var(--rule-2)', boxShadow: pick === r.id ? '0 0 0 2px var(--bg-2), 0 0 0 4px var(--accent)' : 'none' }} />
            {r.label}
          </button>
        ))}
      </div>

      {cur && (
        <div data-cd-picker={cur.id} style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 6, padding: 8, marginBottom: 12, border: '1px solid var(--rule-2)', borderRadius: 6 }}>
          {brandColors.length > 0 && <span style={{ width: '100%', fontSize: 11, color: 'var(--fg-3)' }}>{t('cdFromBrand')}</span>}
          {brandColors.map((c, i) => dot(c.hex, c.hex?.toLowerCase() === String(cur.value).toLowerCase(), () => choose(c.hex), `b${i}`))}
          <span style={{ width: '100%', fontSize: 11, color: 'var(--fg-3)', marginTop: 2 }}>{t('cdMore')}</span>
          {MORE.map((c) => dot(c, c.toLowerCase() === String(cur.value).toLowerCase(), () => choose(c)))}
          <label title={t('cdOwn')} style={{ position: 'relative', width: 24, height: 24, borderRadius: '50%', border: '1px dashed var(--rule-2)', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: 14, color: 'var(--fg-3)', cursor: 'pointer' }}>
            +
            <input type="color" data-cd-own value={isHex(cur.value) ? cur.value : '#000000'} onChange={(e) => choose(e.target.value)}
              style={{ position: 'absolute', inset: 0, opacity: 0, cursor: 'pointer' }} />
          </label>
        </div>
      )}

      {pairs.length > 0 && (
        <div style={{ display: 'grid', gridTemplateColumns: `repeat(${pairs.length}, minmax(0, 1fr))`, gap: 6 }}>
          {pairs.map((p) => {
            const on = isOn(p.patch);
            const pp = { ...s, ...p.patch };
            return (
              <button key={p.id} type="button" data-cd-pair={p.id} aria-pressed={on} onClick={() => { if (!on && Object.keys(p.patch).length) onChange(p.patch); }}
                style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, padding: '5px 3px', borderRadius: 6, cursor: 'pointer', background: 'transparent', minWidth: 0,
                  border: `1px solid ${on ? 'var(--fg)' : 'var(--rule-2)'}`, boxShadow: on ? 'inset 0 0 0 1px var(--fg)' : 'none', color: on ? 'var(--fg)' : 'var(--fg-3)', fontSize: 10 }}>
                <span style={{ ...swatch(pp.catalogBgColor || '#ffffff'), display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <span style={{ fontFamily: 'Georgia, serif', fontSize: 13, lineHeight: 1.1, color: pp.nameColor || pp.cellColor || '#1a1a1a', borderBottom: `2px solid ${pp.accentColor || '#111'}` }}>Aa</span>
                </span>
                <span style={{ maxWidth: '100%', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.label}</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
