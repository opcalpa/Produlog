import { useState } from 'react';
import { takeCoalescedUndoSnapshot } from '../../../lib/undoBus';
/* Shared small controls for the catalog Inspector. Extracted verbatim from
   EditorInspector.jsx — no behaviour change. */

import useCatalogPageStore from '../../../store/useCatalogPageStore';
import useTableStore from '../../../store/useTableStore';
import useProfileStore from '../../../store/useProfileStore';
import useProfileDrawer from '../../../store/useProfileDrawer';
import { ROW, LABEL, FIELD, HintMark } from '../panelControls';
import { COVER_COMPANY_OBJECTS, COVER_SOCIAL_OBJECTS } from '../../../lib/coverObjects';
import { pickRenderer } from '../../../lib/layoutNormalize';
import { roleLabel, rowIdFromElementId, categoryRowIds, cardIdOf, findFreeElement, contactFieldTargets } from './helpers';
import { useT } from '../../../i18n/useI18n';

// Räckvidden som ETT segment på domraden (kort `insp-scope-one-line`, Calle
// 2026-11-05: "Apply changes to tar upp ännu större yta"). Samma två val och
// samma tillstånd som förr; rubriken blev aria-label och förklaringsstycket
// blev title, så inget gick förlorat (ui-proffs regel 2 + 16). Bredare val än
// förut vore fel: "Alla" är standard och rätt i 90 % av fallen.
export function ScopeToggle({ scope, setScope, role, roleCount, multiCount = 0 }) {
  const t = useT();
  const label = roleLabel(t, role);
  const justN = multiCount > 1 ? multiCount : 1;
  const [open, setOpen] = useState(false);
  const opts = [
    { k: 'global', l: t('ctlScopeAll', roleCount), title: t('ctlChangesGlobal', label.toLowerCase()) },
    { k: 'override', l: multiCount > 1 ? t('ctlScopeTheseN', justN) : t('ctlScopeJustThis'), title: multiCount > 1 ? t('ctlChangesOverrideN', justN) : t('ctlChangesOverride1') },
  ];
  const cur = opts.find((o) => o.k === scope) || opts[0];
  // 🔑 EN RAD "GÄLLER ▾" (Calle 2026-12-15, skissen "en modell, två ingångar"):
  // samma rad i varje dörr och i varje markering. Förvalet är Alla; "Bara den
  // här" ligger ett klick bort i listan i stället för som ett segment som
  // alltid tar plats.
  return (
    <div data-insp-scope-row style={{ position: 'relative', width: '100%' }}>
      <button type="button" data-insp-scope={scope} aria-expanded={open} aria-label={t('ctlApplyChangesTo')} title={cur.title}
        onClick={() => setOpen((o) => !o)}
        style={{ display: 'flex', alignItems: 'center', gap: 8, width: '100%', height: 30, padding: '0 10px', border: '1px solid var(--rule-2)', borderRadius: 5, background: 'var(--bg-2)', color: 'var(--fg)', fontSize: 12, cursor: 'pointer', textAlign: 'left' }}>
        <span style={{ color: 'var(--fg-3)' }}>{t('ctlScopeLead')}</span>
        <span style={{ marginLeft: 'auto', color: scope === 'override' ? 'var(--warn)' : 'var(--fg)', whiteSpace: 'nowrap' }}>{cur.l}</span>
        <svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ flexShrink: 0, color: 'var(--fg-3)', transform: open ? 'rotate(180deg)' : 'none' }}><polyline points="6 9 12 15 18 9" /></svg>
      </button>
      {open && (
        <div role="group" style={{ marginTop: 4, padding: 4, border: '1px solid var(--rule-2)', borderRadius: 5, background: 'var(--bg-2)' }}>
          {opts.map((o) => (
            <button key={o.k} type="button" data-scope-value={o.k} aria-pressed={scope === o.k} title={o.title}
              onClick={() => { setScope(o.k); setOpen(false); }}
              onMouseEnter={(e) => { e.currentTarget.style.background = 'var(--bg-3)'; }}
              onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent'; }}
              style={{ display: 'flex', alignItems: 'center', width: '100%', height: 28, padding: '0 8px', border: 0, borderRadius: 4, background: 'transparent', color: scope === o.k ? 'var(--fg)' : 'var(--fg-2)', fontWeight: scope === o.k ? 600 : 400, fontSize: 12, cursor: 'pointer', textAlign: 'left' }}>
              {o.l}{scope === o.k && <span aria-hidden="true" style={{ marginLeft: 'auto' }}>✓</span>}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

// "Återställ alla N egna" — bara när Bara detta är valt OCH det finns något att
// återställa. Samma knapp som satt längst ned i den gamla rutan.
export function ScopeResetRow({ role, roleOverrideCount, onResetRole }) {
  const t = useT();
  const label = roleLabel(t, role);
  return (
    <button onClick={onResetRole} className="pl-mono pl-caps" data-scope-reset
      style={{ marginTop: 8, width: '100%', padding: '6px 8px', fontSize: 9, cursor: 'pointer', background: 'transparent', color: 'var(--warn)', border: '1px solid var(--rule-2)' }}>
      {t('ctlResetRoleOverrides', label.toLowerCase(), roleOverrideCount)}
    </button>
  );
}

export function BodyPlaceholder({ kind, phase }) {
  const t = useT();
  return (
    <div style={{ flex: 1, overflow: 'auto', padding: 20 }}>
      <div style={{ padding: 14, background: 'var(--bg-3)', border: '1px solid var(--rule)', borderLeft: '2px solid var(--accent)' }}>
        <div className="pl-mono pl-caps" style={{ fontSize: 9, color: 'var(--accent)', marginBottom: 6 }}>{t('ctlKindControls', kind)}</div>
        <div style={{ fontSize: 12, lineHeight: 1.55, color: 'var(--fg-2)' }}>
          {t('ctlKindPhase', kind.toLowerCase(), phase)}
        </div>
      </div>
    </div>
  );
}

export function PositionControl({ single, onSnapshot }) {
  const t = useT();
  const overrides = useCatalogPageStore((s) => s.overrides);
  const setOverride = useCatalogPageStore((s) => s.setOverride);
  const o = overrides[single.id]?.overrides || {};
  const dx = o.dx || 0;
  const dy = o.dy || 0;
  const moved = !!(dx || dy);
  const nudge = (ddx, ddy) => { onSnapshot?.(); setOverride(single.id, single.role, { dx: dx + ddx, dy: dy + ddy }); };
  const reset = () => { onSnapshot?.(); setOverride(single.id, single.role, { dx: null, dy: null }); };
  // Align the object's center to the page axis. The cover is a centered flex
  // column, so we can't read a stored x/y — instead measure the live canvas node
  // and its cover root (which carries the zoom) and convert the screen-space
  // delta back into layout-pixel offset.
  const centerOn = (axis) => {
    const node = [...document.querySelectorAll(`[data-element-id="${single.id}"]`)]
      .sort((a, b) => b.getBoundingClientRect().width - a.getBoundingClientRect().width)[0];
    const root = node?.closest('[data-cover-root]');
    if (!node || !root) return;
    const z = parseFloat(root.getAttribute('data-cover-zoom')) || 1;
    const nr = node.getBoundingClientRect();
    const rr = root.getBoundingClientRect();
    onSnapshot?.();
    if (axis === 'x') {
      const d = ((rr.left + rr.width / 2) - (nr.left + nr.width / 2)) / z;
      setOverride(single.id, single.role, { dx: Math.round(dx + d) });
    } else {
      const d = ((rr.top + rr.height / 2) - (nr.top + nr.height / 2)) / z;
      setOverride(single.id, single.role, { dy: Math.round(dy + d) });
    }
  };
  const NudgeBtn = ({ label, onClick, title }) => (
    <button onClick={onClick} title={title} className="pl-mono"
      style={{ width: 26, height: 24, cursor: 'pointer', background: 'var(--bg-3)', color: 'var(--fg)', border: '1px solid var(--rule-2)', fontSize: 12, lineHeight: 1 }}>{label}</button>
  );
  return (
    <div style={{ padding: '14px 16px', borderTop: '1px solid var(--rule)' }}>
      <div className="pl-mono pl-caps" style={{ fontSize: 9, color: 'var(--fg-3)', marginBottom: 8 }}>{t('s3Position')}<HintMark text={t('ctlDragHint')} /></div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
        <div style={{ display: 'flex', gap: 4 }} title={t('ctlDragHint')}>
          <NudgeBtn label="←" onClick={() => nudge(-1, 0)} title={t('alignLeft')} />
          <NudgeBtn label="→" onClick={() => nudge(1, 0)} title={t('alignRight')} />
          <NudgeBtn label="↑" onClick={() => nudge(0, -1)} title={t('alignTop')} />
          <NudgeBtn label="↓" onClick={() => nudge(0, 1)} title={t('alignBottom')} />
        </div>
        <span className="pl-mono" style={{ fontSize: 10, color: 'var(--fg-3)' }}>{dx}, {dy}</span>
      </div>
      <div style={{ display: 'flex', gap: 4, marginBottom: 8 }}>
        <button onClick={() => centerOn('x')} title={t('ctlCenterHTitle')} className="pl-mono pl-caps"
          style={{ flex: 1, height: 24, cursor: 'pointer', background: 'var(--bg-3)', color: 'var(--fg)', border: '1px solid var(--rule-2)', fontSize: 9 }}>{t('ctlCenterH')}</button>
        <button onClick={() => centerOn('y')} title={t('ctlCenterVTitle')} className="pl-mono pl-caps"
          style={{ flex: 1, height: 24, cursor: 'pointer', background: 'var(--bg-3)', color: 'var(--fg)', border: '1px solid var(--rule-2)', fontSize: 9 }}>{t('ctlCenterV')}</button>
      </div>
      {moved && (
        <button onClick={reset} className="pl-mono pl-caps"
          style={{ fontSize: 10, width: '100%', padding: 8, cursor: 'pointer', background: 'transparent', color: 'var(--warn)', border: '1px solid var(--warn)' }}>
          {t('ctlResetToTemplate')}
        </button>
      )}
    </div>
  );
}

// Per-product format toggle (Card ↔ Row). The catalog's Layout (Table/Visual)
// sets the default; this overrides it for the selected product(s) so the page
// can mix both. Stored in documentStyles.productFormats keyed by row id; a
// value equal to the baseline default is removed (so the product simply
// follows the catalog again).
export function ProductFormatControl({ ids, onSnapshot, onlyWhenException = false }) {
  const t = useT();
  const documentStyles = useCatalogPageStore((s) => s.documentStyles);
  const setDocumentStyle = useCatalogPageStore((s) => s.setDocumentStyle);
  const renderer = pickRenderer(documentStyles);
  const baseFormat = renderer === 'table' ? 'row' : 'card';
  const rowIds = [...new Set((ids || []).map((id) => rowIdFromElementId(id)).filter(Boolean))];
  const formats = documentStyles.productFormats || {};
  const cur = formats[rowIds[0]] || baseFormat;
  const apply = (fmt) => {
    onSnapshot?.();
    const next = { ...formats };
    rowIds.forEach((rid) => {
      if (fmt === baseFormat) delete next[rid];
      else next[rid] = fmt;
    });
    setDocumentStyle({ productFormats: next });
  };
  // 🔑 ETT UNDANTAG ÄR ETT ORD, INTE EN SEKTION (kort `insp-scope-one-line`,
  // Calle 2026-11-05). Kort/Rad bryter mönstret för EN produkt och används
  // sällan; förut rubrik + två knappar + stycke (≈75 px) i varje produktval,
  // även när "Alla" var valt. Nu en rad som säger vad klicket gör, och den
  // ritas bara under Bara detta (EditorInspector). Samma `apply`, samma nyckel.
  // Under "Alla" syns raden bara när produkten redan ÄR ett undantag, så den
  // alltid går att föra tillbaka till mönstret.
  if (onlyWhenException && cur === baseFormat) return null;
  const next = cur === 'row' ? 'card' : 'row';
  const n = rowIds.length;
  return (
    <div style={{ padding: '10px 16px 14px', borderTop: '1px solid var(--rule)' }}>
      <button
        type="button"
        onClick={() => apply(next)}
        data-product-format={cur}
        title={cur === baseFormat ? t('ctlFollowsLayout') : t('ctlOverridesLayout')}
        className="pl-mono"
        style={{ background: 'transparent', border: 0, padding: 0, cursor: 'pointer', fontSize: 11, color: 'var(--fg-2)', textAlign: 'left', textDecoration: 'underline', textUnderlineOffset: 3, textDecorationColor: 'var(--rule-2)' }}
      >
        {next === 'row'
          ? (n > 1 ? t('ctlShowTheseAsRows', n) : t('ctlShowThisAsRow'))
          : (n > 1 ? t('ctlShowTheseAsCards', n) : t('ctlShowThisAsCard'))}
      </button>
    </div>
  );
}

// Section-level format: select a category header → make the WHOLE section render
// as cards or rows in one move. This is the "big chunk" control between the
// catalog-wide Layout and the per-product toggle. Writes the same per-product
// productFormats map for every product in the section.
export function SectionFormatControl({ value, onSnapshot }) {
  const t = useT();
  const documentStyles = useCatalogPageStore((s) => s.documentStyles);
  const setDocumentStyle = useCatalogPageStore((s) => s.setDocumentStyle);
  const rows = useTableStore((s) => s.rows);
  const headers = useTableStore((s) => s.headers);
  const renderer = pickRenderer(documentStyles);
  const baseFormat = renderer === 'table' ? 'row' : 'card';
  const ids = categoryRowIds(rows, headers, value);
  const formats = documentStyles.productFormats || {};
  const effs = ids.map((id) => formats[id] || baseFormat);
  const cur = effs.length && effs.every((e) => e === effs[0]) ? effs[0] : null;
  const apply = (fmt) => {
    onSnapshot?.();
    const next = { ...formats };
    ids.forEach((id) => { if (fmt === baseFormat) delete next[id]; else next[id] = fmt; });
    setDocumentStyle({ productFormats: next });
  };
  if (ids.length === 0) return null;
  return (
    <div style={{ marginBottom: 16, paddingBottom: 16, borderBottom: '1px solid var(--rule)' }}>
      <div className="pl-mono pl-caps" style={{ fontSize: 9, color: 'var(--fg-3)', marginBottom: 6 }}>
        {t('ctlWholeSectionAs', ids.length)}
      </div>
      <div style={{ display: 'flex', gap: 4 }}>
        {[{ k: 'card', l: t('s3Cards') }, { k: 'row', l: t('s3Rows') }].map((o) => (
          <button key={o.k} onClick={() => apply(o.k)} className="pl-mono pl-caps"
            style={{
              flex: 1, padding: '7px 0', fontSize: 10, cursor: 'pointer',
              background: cur === o.k ? 'var(--accent)' : 'transparent',
              color: cur === o.k ? 'var(--bg)' : 'var(--fg-3)',
              border: '1px solid ' + (cur === o.k ? 'var(--accent)' : 'var(--rule-2)'),
              fontWeight: cur === o.k ? 600 : 400,
            }}>{o.l}</button>
        ))}
      </div>
      <div className="pl-mono" style={{ fontSize: 9, color: 'var(--fg-4)', marginTop: 6, lineHeight: 1.5 }}>
        {cur === null ? t('ctlSectionMixed') : t('ctlSectionSets')}
      </div>
    </div>
  );
}

// Per-card "featured" size. In a uniform grid a single image can't have its
// own width — making it bigger means spanning more grid cells. So "Just this"
// size = a manual featured override written to the CARD element (which wins
// over the rule-based featuredMode). Applies to every selected card so a
// Shift/Cmd multi-selection can feature several at once.
const CARD_SPANS = {
  normal: { gridColumn: 'auto', gridRow: 'auto' },
  large: { gridColumn: 'span 2', gridRow: 'span 2' },
  full: { gridColumn: '1 / -1', gridRow: 'auto' },
};
export function CardFeaturedControl({ ids, onSnapshot, label }) {
  const t = useT();
  const overrides = useCatalogPageStore((s) => s.overrides);
  const setOverride = useCatalogPageStore((s) => s.setOverride);
  const cardIds = [...new Set((ids || []).map(cardIdOf))];
  const firstOv = (overrides[cardIds[0]] && overrides[cardIds[0]].overrides) || {};
  const level = firstOv.gridColumn === '1 / -1' ? 'full'
    : firstOv.gridColumn === 'span 2' ? 'large'
      : firstOv.gridColumn === 'auto' ? 'normal' : null;
  const apply = (lvl) => {
    onSnapshot?.();
    cardIds.forEach((cid) => setOverride(cid, 'productCard', CARD_SPANS[lvl]));
  };
  return (
    <div style={ROW}>
      <span className="pl-mono pl-caps" style={LABEL}>{label || t('s3Size')}</span>
      <div style={{ display: 'flex', gap: 4 }}>
        {[
          { key: 'normal', label: t('s3Normal') },
          { key: 'large', label: t('s3Large') },
          { key: 'full', label: t('s3Full') },
        ].map((o) => (
          <button key={o.key} onClick={() => apply(o.key)} className="pl-mono"
            style={{
              flex: 1, padding: '5px 0', fontSize: 9, cursor: 'pointer',
              background: level === o.key ? 'var(--accent)' : 'transparent',
              color: level === o.key ? 'var(--bg)' : 'var(--fg-3)',
              border: '1px solid ' + (level === o.key ? 'var(--accent)' : 'var(--rule-2)'),
            }}>{o.label}</button>
        ))}
      </div>
    </div>
  );
}

// Multiline-aware text field in the inspector idiom.
export function PageTextField({ label, value, placeholder, multiline, onChange }) {
  // Ett ångra-steg per fältbesök, inte per tecken (kort undo-covers-text-and-brand:
  // "2027" blev "202" efter ett tryck på Ångra).
  const write = (v) => { takeCoalescedUndoSnapshot(`pagetext:${label}`); onChange(v); };
  return (
    <div style={{ marginBottom: 8 }}>
      <span className="pl-mono pl-caps" style={{ ...LABEL, display: 'block', marginBottom: 4 }}>{label}</span>
      {multiline ? (
        <textarea value={value || ''} placeholder={placeholder} rows={3}
          onChange={(e) => write(e.target.value)} style={{ ...FIELD, resize: 'vertical', lineHeight: 1.4 }} />
      ) : (
        <input type="text" value={value || ''} placeholder={placeholder}
          onChange={(e) => write(e.target.value)} style={FIELD} />
      )}
    </div>
  );
}

// Which company / social details appear in the cover contact block. Shown at
// the top of the contact-block inspector (role `pageContact`) so picking the
// fields and styling them live in one place. Writes per-field via setCoverField
// (merges one flag — never clobbers the rest).
export function ContactFieldsControl({ single, scope = 'global', onSnapshot }) {
  const t = useT();
  const specialPages = useCatalogPageStore((s) => s.specialPages);
  const setCoverField = useCatalogPageStore((s) => s.setCoverField);
  const profile = useProfileStore();
  const setField = useProfileStore((s) => s.setField);
  const openProfile = useProfileDrawer((s) => s.openProfile);
  const pageId = single.id.startsWith('back') ? 'page_back' : 'page_front';
  const coverFields = specialPages?.[pageId]?.coverFields || {};
  // 🔑 RÄCKVIDDEN GÄLLER ÄVEN VILKA FÄLT SOM VISAS (kort
  // `story-cut-midword-and-contact-all`). MÄTT 2026-11-06 i Drakenberg: "Alla 2"
  // stod på domraden, men × på Facebook ändrade bara framsidan, baksidan behöll
  // alla sju. Typografin följde räckvidden, fälten skrevs bara på egen sida.
  // Nu: "Alla" skriver på båda omslagen, "Bara den här" på den markerade.
  const toggle = (source, on) => {
    onSnapshot?.();
    contactFieldTargets(scope, pageId, specialPages).forEach((id) => setCoverField(id, source, on));
  };

  // The contact VALUES live in the Profile (one source of truth). The toggle
  // decides which show; an inline field lets the user fill the value without
  // leaving — it writes straight to the Profile. The multi-part address is too
  // big for inline, so it links out to the Profile drawer.
  // Plain function (not a nested component) so the inline input keeps focus
  // across re-renders — a `<Row/>` element would remount on every keystroke.
  // 🔑 BARA DET SOM ÄR PÅ SOM RADER (kort `insp-contact-fields-fold`). Förut
  // listades alla tolv fält med egen Av/På, åtta av dem "· tom": 53 rader för
  // ett block som visar tre saker. Nu: de påslagna som rader (namn · värde · ×)
  // och en meny för resten. Varje fält går fortfarande att slå på/av, inom ett
  // klick.
  const row = (source, label) => {
    const isAddress = source === 'companyAddress';
    return (
      <div key={source} data-contact-field={source} style={{ marginBottom: 8 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <span className="pl-mono pl-caps" style={{ fontSize: 9, color: 'var(--fg-3)', flex: 1 }}>{label}</span>
          <button onClick={() => toggle(source, false)} title={t('ctlContactRemove', label)} aria-label={t('ctlContactRemove', label)}
            data-contact-remove={source} className="pl-mono"
            style={{ width: 20, height: 20, fontSize: 12, lineHeight: 1, cursor: 'pointer', background: 'transparent', color: 'var(--fg-3)', border: 0 }}>×</button>
        </div>
        {isAddress ? (
          <button onClick={openProfile} className="pl-mono"
            style={{ marginTop: 2, fontSize: 9, color: 'var(--accent)', background: 'transparent', border: 0, cursor: 'pointer', padding: '0 2px' }}>
            {t('ctlEditAddress')}
          </button>
        ) : (
          <input type="text" value={profile[source] || ''} placeholder={t('ctlYourField', label.toLowerCase())}
            onChange={(e) => { onSnapshot?.(); setField(source, e.target.value); }}
            style={{ ...FIELD, marginTop: 2 }} />
        )}
      </div>
    );
  };

  const all = [...COVER_COMPANY_OBJECTS, ...COVER_SOCIAL_OBJECTS];
  const onFields = all.filter((o) => !!coverFields[o.source]);
  const offCompany = COVER_COMPANY_OBJECTS.filter((o) => !coverFields[o.source]);
  const offSocial = COVER_SOCIAL_OBJECTS.filter((o) => !coverFields[o.source]);
  const optLabel = (o) => (profile[o.source] ? o.label : `${o.label} ${t('ctlContactFillInBrand')}`);

  return (
    <div style={{ padding: '14px 16px', borderBottom: '1px solid var(--rule)' }}>
      <div className="pl-mono pl-caps" style={{ fontSize: 9, color: 'var(--fg-3)', marginBottom: 8 }}>{t('ctlContactShown')}</div>
      {onFields.map((o) => row(o.source, o.label))}
      {(offCompany.length > 0 || offSocial.length > 0) && (
        <select
          data-contact-add
          value=""
          title={t('ctlContactHint')}
          onChange={(e) => { if (e.target.value) toggle(e.target.value, true); }}
          className="pl-mono"
          style={{ ...FIELD, marginTop: onFields.length ? 4 : 0, cursor: 'pointer' }}
        >
          <option value="">{t('ctlContactAdd')}</option>
          {offCompany.length > 0 && (
            <optgroup label={t('ctlCompanyDetails')}>
              {offCompany.map((o) => <option key={o.source} value={o.source}>{optLabel(o)}</option>)}
            </optgroup>
          )}
          {offSocial.length > 0 && (
            <optgroup label={t('ctlSocial')}>
              {offSocial.map((o) => <option key={o.source} value={o.source}>{optLabel(o)}</option>)}
            </optgroup>
          )}
        </select>
      )}
    </div>
  );
}

// Position footer for a free object — absolute x/y nudge + center on the page
// axes (measured off the DOM, so it works at any zoom). Mirrors the cover
// PositionControl visually so positioning feels identical for every object.
export function FreeElementPosition({ single, onSnapshot }) {
  const t = useT();
  const specialPages = useCatalogPageStore((s) => s.specialPages);
  const updateElement = useCatalogPageStore((s) => s.updateElement);
  const found = findFreeElement(specialPages, single.id);
  if (!found) return null;
  const { pageId, el } = found;
  const x = Math.round(el.x || 0);
  const y = Math.round(el.y || 0);
  const nudge = (ddx, ddy) => { onSnapshot?.(); updateElement(pageId, single.id, { x: x + ddx, y: y + ddy }); };
  const center = (axis) => {
    const node = document.querySelector(`[data-elements-overlay] [data-element-id="${single.id}"]`);
    // ALLA sidor, inte bara specialsidor: ett radankrat objekt på en produktsida
    // har ingen `data-special-page-id` ovanför sig, så centreringen gjorde tyst
    // ingenting där.
    const page = node?.closest('[data-page]') || node?.closest('[data-special-page-id]');
    if (!node || !page) return;
    const nr = node.getBoundingClientRect();
    const pr = page.getBoundingClientRect();
    // Zoom from a cover root if present, else derive from the element's own box.
    const zAttr = page.querySelector('[data-cover-zoom]')?.getAttribute('data-cover-zoom');
    const z = (zAttr && parseFloat(zAttr)) || (el.width ? nr.width / el.width : 1) || 1;
    onSnapshot?.();
    if (axis === 'x') {
      const d = ((pr.left + pr.width / 2) - (nr.left + nr.width / 2)) / z;
      updateElement(pageId, single.id, { x: Math.round(x + d) });
    } else {
      const d = ((pr.top + pr.height / 2) - (nr.top + nr.height / 2)) / z;
      updateElement(pageId, single.id, { y: Math.round(y + d) });
    }
  };
  const NudgeBtn = ({ label, onClick, title }) => (
    <button onClick={onClick} title={title} className="pl-mono"
      style={{ width: 26, height: 24, cursor: 'pointer', background: 'var(--bg-3)', color: 'var(--fg)', border: '1px solid var(--rule-2)', fontSize: 12, lineHeight: 1 }}>{label}</button>
  );
  return (
    <div style={{ padding: '14px 16px', borderTop: '1px solid var(--rule)' }}>
      <div className="pl-mono pl-caps" style={{ fontSize: 9, color: 'var(--fg-3)', marginBottom: 8 }}>{t('s3Position')}<HintMark text={t('ctlDragHint')} /></div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
        <div style={{ display: 'flex', gap: 4 }} title={t('ctlDragHint')}>
          <NudgeBtn label="←" onClick={() => nudge(-1, 0)} title={t('alignLeft')} />
          <NudgeBtn label="→" onClick={() => nudge(1, 0)} title={t('alignRight')} />
          <NudgeBtn label="↑" onClick={() => nudge(0, -1)} title={t('alignTop')} />
          <NudgeBtn label="↓" onClick={() => nudge(0, 1)} title={t('alignBottom')} />
        </div>
        <span className="pl-mono" style={{ fontSize: 10, color: 'var(--fg-3)' }}>{x}, {y}</span>
      </div>
      <div style={{ display: 'flex', gap: 4 }}>
        <button onClick={() => center('x')} title={t('ctlCenterHTitle')} className="pl-mono pl-caps"
          style={{ flex: 1, height: 24, cursor: 'pointer', background: 'var(--bg-3)', color: 'var(--fg)', border: '1px solid var(--rule-2)', fontSize: 9 }}>{t('ctlCenterH')}</button>
        <button onClick={() => center('y')} title={t('ctlCenterVTitle')} className="pl-mono pl-caps"
          style={{ flex: 1, height: 24, cursor: 'pointer', background: 'var(--bg-3)', color: 'var(--fg)', border: '1px solid var(--rule-2)', fontSize: 9 }}>{t('ctlCenterV')}</button>
      </div>
    </div>
  );
}
