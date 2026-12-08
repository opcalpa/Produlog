import { normalizeLayout, applyLayoutChoice } from '../../lib/layoutNormalize';
import { useT } from '../../i18n/useI18n';
import { DISPOSITIONS, closestDispositionId } from '../../data/dispositions';
import { formPatchOf } from '../../lib/chapterFlips';
import LayoutThumbPicker from './LayoutThumbPicker';

// The primary Table vs Visual choice — a catalog-wide product-presentation
// decision (writes documentStyles.layout). Extracted so the SAME markup +
// state can live in two entry points with zero drift:
//   • the right Inspector's LayoutPanel (with all the fine-tuning below it)
//   • the left DESIGN tab (discoverable without clicking a product page)
// Both call applyLayoutChoice on the one documentStyles.layout source of
// truth, so they always stay in sync (decision_layout_to_inspector).
const MODES = [
  { key: 'table', labelKey: 'lmTable', descKey: 'lmTableDesc' },
  { key: 'visual', labelKey: 'lmVisual', descKey: 'lmVisualDesc' },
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
      {/* Bild + titel, samma väljare som dispositionerna och sidornas upplägg
          (Calle 2026-08-27). Beskrivningen lever som hover-titel. */}
      <LayoutThumbPicker
        kind="mode"
        testId="mode"
        value={n.layout}
        onChange={(key) => onDocumentStyleChange(applyLayoutChoice(s, key))}
        options={MODES.map(({ key, labelKey, descKey }) => ({ value: key, label: t(labelKey), title: t(descKey) }))}
      />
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
          <LayoutThumbPicker
            kind="disposition"
            value={activeDisposition}
            onChange={(id) => {
              const d = DISPOSITIONS.find((x) => x.id === id);
              if (d?.engine) onDocumentStyleChange({ ...formPatchOf(d.form), dispositionId: d.id });
            }}
            options={DISPOSITIONS.map((d) => ({
              value: d.id,
              label: t(d.labelKey),
              title: t(d.descKey),
              disabled: !d.engine,
              badge: d.engine ? undefined : t('dispComingSoon'),
            }))}
          />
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
