import { normalizeLayout, applyLayoutChoice } from '../../lib/layoutNormalize';
import { useT } from '../../i18n/useI18n';
import { DISPOSITIONS, closestDispositionId } from '../../data/dispositions';
import { formPatchOf } from '../../lib/chapterFlips';

// The primary Table vs Visual choice — a catalog-wide product-presentation
// decision (writes documentStyles.layout). Extracted so the SAME markup +
// state can live in two entry points with zero drift:
//   • the right Inspector's LayoutPanel (with all the fine-tuning below it)
//   • the left DESIGN tab (discoverable without clicking a product page)
// Both call applyLayoutChoice on the one documentStyles.layout source of
// truth, so they always stay in sync (decision_layout_to_inspector).
const MODES = [
  { key: 'table', label: 'Table', desc: 'Data-first rows' },
  { key: 'visual', label: 'Visual', desc: 'Image-first grid' },
];

export default function LayoutModeToggle({ documentStyles, onDocumentStyleChange }) {
  const t = useT();
  const s = documentStyles;
  const n = normalizeLayout(s);
  const isTable = n.layout === 'table';
  // Aktiv disposition: det sparade id:t, annars den vars form katalogen
  // faktiskt har (befintliga kataloger har inget id — de ska ändå se sitt
  // upplägg markerat, inte "inget valt").
  const activeDisposition = s?.dispositionId || closestDispositionId(s || {});
  return (
    <>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 4 }}>
        {MODES.map(({ key, label, desc }) => {
          const active = n.layout === key;
          return (
            <button
              key={key}
              onClick={() => onDocumentStyleChange(applyLayoutChoice(s, key))}
              className="pl-mono"
              title={desc}
              style={{
                textAlign: 'left', padding: '8px 10px', cursor: 'pointer',
                background: active ? 'var(--accent)' : 'transparent',
                color: active ? 'var(--bg)' : 'var(--fg-2)',
                border: '1px solid ' + (active ? 'var(--accent)' : 'var(--rule-2)'),
              }}
            >
              <div style={{ fontSize: 11, fontWeight: 600 }}>{label}</div>
              <div style={{ fontSize: 9, marginTop: 2, color: active ? 'var(--bg)' : 'var(--fg-4)', opacity: active ? 0.85 : 1 }}>{desc}</div>
            </button>
          );
        })}
      </div>
      {/* DISPOSITIONER — barn under Visual (Calle 2026-08-26: "primärt i
          vänstermenyn precis under grundvalet Tabell vs Visuals, som child-val
          under Visuals"). Keynote-modellen: det här är slide-layouten för HELA
          katalogen; ett enskilt kapitel byter i Inspektorn ("Gör kapitlet mer").
          Typsnitt och färger är temat och står kvar oavsett val. Skriver bara
          formnycklar via formPatchOf — samma allow-lista som kapitel-flippen. */}
      {!isTable && (
        <div style={{ marginTop: 10 }}>
          <div className="pl-mono pl-caps" style={{ fontSize: 9, color: 'var(--fg-3)', marginBottom: 6 }}>
            {t('layoutDispositions')}
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 4 }}>
            {DISPOSITIONS.map((d) => {
              const active = activeDisposition === d.id;
              const ready = d.engine;
              return (
                <button
                  key={d.id}
                  disabled={!ready}
                  onClick={() => ready && onDocumentStyleChange({ ...formPatchOf(d.form), dispositionId: d.id })}
                  className="pl-mono"
                  title={t(d.descKey)}
                  style={{
                    textAlign: 'left', padding: '7px 9px', cursor: ready ? 'pointer' : 'default',
                    background: active ? 'var(--accent-tint)' : 'transparent',
                    color: ready ? 'var(--fg)' : 'var(--fg-4)',
                    border: '1px solid ' + (active ? 'var(--accent)' : 'var(--rule-2)'),
                    opacity: ready ? 1 : 0.6,
                  }}
                >
                  <div style={{ fontSize: 11, fontWeight: active ? 600 : 500, display: 'flex', justifyContent: 'space-between', gap: 6 }}>
                    <span>{t(d.labelKey)}</span>
                    {!ready && <span style={{ fontSize: 8, letterSpacing: '.06em', textTransform: 'uppercase', color: 'var(--fg-4)' }}>{t('dispComingSoon')}</span>}
                  </div>
                  <div style={{ fontSize: 9, marginTop: 2, color: 'var(--fg-4)', lineHeight: 1.35 }}>{t(d.descKey)}</div>
                </button>
              );
            })}
          </div>
          <p className="pl-mono" style={{ fontSize: 9, color: 'var(--fg-4)', lineHeight: 1.5, marginTop: 6 }}>
            {t('layoutDispositionHint')}
          </p>
        </div>
      )}

      {/* Column-header switch, right where the Table choice is made. It only
          concerns the table layout, so it appears with it instead of hiding in
          the Info panel — the "how do I turn table headers on?" question
          (Calle 2026-08-23). Lives in the SHARED toggle, so it shows in both
          entry points (left DESIGN tab + right Inspector) with zero drift. */}
      {isTable && (
        <label
          className="pl-mono"
          style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 8, fontSize: 11, color: 'var(--fg-2)', cursor: 'pointer' }}
        >
          <input
            type="checkbox"
            checked={!s?.tableHeaderHidden}
            onChange={(e) => onDocumentStyleChange({ tableHeaderHidden: !e.target.checked })}
            style={{ width: 13, height: 13, accentColor: 'var(--accent)', cursor: 'pointer' }}
          />
          {t('layoutShowColumnHeaders')}
        </label>
      )}
    </>
  );
}
