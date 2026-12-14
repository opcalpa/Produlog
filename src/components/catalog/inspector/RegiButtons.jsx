import { useState } from 'react';
import { ChromeSlider, ChromeSeg } from '../panelControls';
import { ToneSwitch, catalogTone, setCatalogTone } from '../TemplateLookToggle';
import { normalizeLayout } from '../../../lib/layoutNormalize';
import { CATALOG_TEMPLATES } from '../../../data/catalogTemplates';
import { useT } from '../../../i18n/useI18n';

/* Förslagen överst i Utseende (kort `insp-what-then-how`, Calle 2026-12-14:
   "enkla knappförslag, men trycker man på en så dyker ett manuellt reglage upp
   precis nedanför knapparna, utan att ta bort resten"). Varje knapp gör en vanlig
   ändring på hela katalogen med ett ångra-steg, och fäller ut sitt reglage under
   raden. Tryck igen fäller ihop. Inga nya nycklar: samma som dörrarna skriver. */
export default function RegiButtons({ documentStyles, onDocumentStyleChange, onOpenDoor }) {
  const t = useT();
  const s = documentStyles || {};
  const set = onDocumentStyleChange;
  const [active, setActive] = useState(null);
  const [done, setDone] = useState({});
  const n = normalizeLayout(s);
  const template = CATALOG_TEMPLATES.find((x) => x.id === s.templateId);
  const fromTemplate = (k, dflt) => template?.styles?.[k] ?? dflt;
  const gap = s.rowGap ?? 20;
  const tone = template ? catalogTone() : null;
  const upper = (s.productNameTransform || 'none') === 'uppercase';

  const DEFS = [
    {
      id: 'air', label: t('regiMoreAir'), live: t('regiMoreAir'),
      apply: () => { const v = Math.min(60, gap + 14); set({ rowGap: v, columnGap: v }); },
      reset: () => { const v = fromTemplate('rowGap', 20); set({ rowGap: v, columnGap: fromTemplate('columnGap', v) }); },
      door: 'spacing', more: t('regiMoreSpacing'),
      tune: <ChromeSlider label={t('lookDoorSpacing')} value={gap} min={0} max={60} onChange={(v) => set({ rowGap: v, columnGap: v })} />,
      note: t('lookGapSub', gap),
    },
    n.layout !== 'table' && {
      id: 'big', label: t('regiBiggerImages'), live: t('regiBiggerImages'),
      apply: () => set({ cardsPerRow: Math.max(1, n.itemsPerRow - 1) }),
      reset: () => set({ cardsPerRow: fromTemplate('cardsPerRow', 3) }),
      door: 'view', more: t('regiMoreView'),
      tune: <ChromeSlider label={t('lookProductsPerRow')} value={n.itemsPerRow} min={1} max={6} suffix="" onChange={(v) => set({ cardsPerRow: v })} />,
      note: t('lookPerRow', n.itemsPerRow),
    },
    template && {
      id: 'paper', label: tone === 'dark' ? t('regiLightPaper') : t('regiDarkPaper'), live: tone === 'dark' ? t('regiDarkPaper') : t('regiLightPaper'),
      apply: () => setCatalogTone(tone === 'dark' ? 'light' : 'dark'),
      reset: null,
      door: 'colours', more: t('regiMoreColours'),
      tune: <ToneSwitch />,
      note: '',
    },
    {
      id: 'case', label: upper ? t('regiNamesNoCaps') : t('regiNamesCaps'), live: upper ? t('regiNamesCaps') : t('regiNamesNoCaps'),
      apply: () => set({ productNameTransform: upper ? 'none' : 'uppercase' }),
      reset: () => set({ productNameTransform: fromTemplate('productNameTransform', 'none') }),
      door: 'type', more: t('regiMoreType'),
      tune: (
        <ChromeSeg label={t('lookNameCase')} value={s.productNameTransform || 'none'}
          options={[{ value: 'none', label: t('lookCaseAsTable') }, { value: 'uppercase', label: 'ABC' }, { value: 'capitalize', label: 'Abc' }]}
          onChange={(v) => set({ productNameTransform: v })} />
      ),
      note: '',
    },
  ].filter(Boolean);

  const act = DEFS.find((d) => d.id === active);
  const press = (d) => {
    if (active === d.id) { setActive(null); return; }
    if (!done[d.id]) { d.apply(); setDone((x) => ({ ...x, [d.id]: true })); }
    setActive(d.id);
  };

  return (
    <div data-regi style={{ margin: '6px 4px 10px' }}>
      <div className="pl-mono pl-caps" style={{ fontSize: 9, color: 'var(--fg-3)', margin: '4px 4px 8px', display: 'flex', justifyContent: 'space-between' }}>
        <span>{t('regiTitle')}</span>
        <span style={{ textTransform: 'none', letterSpacing: 0, color: 'var(--fg-4)' }}>{t('regiUndoNote')}</span>
      </div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
        {DEFS.map((d) => {
          const on = !!done[d.id];
          return (
            <button
              key={d.id}
              type="button"
              data-regi-button={d.id}
              aria-pressed={on}
              aria-expanded={active === d.id}
              onClick={() => press(d)}
              style={{
                height: 30, padding: '0 12px', borderRadius: 15, fontSize: 12, cursor: 'pointer', whiteSpace: 'nowrap',
                border: `1px solid ${on ? 'var(--fg)' : 'var(--rule-2)'}`,
                background: on ? 'var(--fg)' : 'transparent', color: on ? 'var(--bg)' : 'var(--fg)',
                boxShadow: active === d.id ? '0 0 0 2px var(--accent)' : 'none',
              }}
            >
              {on ? `✓ ${d.live}` : d.label}
            </button>
          );
        })}
      </div>
      {act && (
        <div data-regi-tune={act.id} style={{ marginTop: 10, padding: 10, border: '1px solid var(--rule-2)', borderRadius: 6 }}>
          {act.tune}
          {act.note && <div className="pl-mono" style={{ fontSize: 10, color: 'var(--fg-3)', marginTop: 4 }}>{act.note}</div>}
          <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 8 }}>
            {act.reset ? (
              <button type="button" data-regi-reset onClick={() => { act.reset(); setDone((x) => ({ ...x, [act.id]: false })); setActive(null); }}
                style={{ background: 'transparent', border: 0, padding: 0, cursor: 'pointer', fontSize: 11, color: 'var(--fg-3)' }}>
                ↺ {t('regiAsTemplate')}
              </button>
            ) : <span />}
            <button type="button" data-regi-more onClick={() => { setActive(null); onOpenDoor?.(act.door); }}
              style={{ background: 'transparent', border: 0, padding: 0, cursor: 'pointer', fontSize: 11, color: 'var(--accent)' }}>
              {act.more} ›
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
