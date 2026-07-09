// Inspector body for a selected accessory block (data-role="accessoryBlock").
// Document-wide by design: how add-ons present is ONE decision for the whole
// catalog (like color swatches), so these controls write documentStyles —
// clicking any block edits them all. Mirrors the Accessories section in the
// left Layout panel; this is the click-what-you-see route to the same state,
// plus the deeper options (heading, visible fields) that only live here.

import useCatalogPageStore from '../../store/useCatalogPageStore';
import useTableStore from '../../store/useTableStore';
import { CHROME_HEAD, ChromeSeg, ChromeToggle, ChromeText } from './panelControls';
import { accessoryFieldCandidates, defaultAccessoryFieldIds } from '../../lib/accessoryColumns';
import { useT } from '../../i18n/useI18n';

export default function AccessoryDisplayPanel({ onSnapshot }) {
  const t = useT();
  const ds = useCatalogPageStore((s) => s.documentStyles);
  const setDocumentStyle = useCatalogPageStore((s) => s.setDocumentStyle);
  const headers = useTableStore((s) => s.headers);

  function set(key, value) {
    onSnapshot?.();
    setDocumentStyle({ [key]: value });
  }

  // Effective field pick (stored or default) drives the checkboxes; toggling
  // always writes the explicit array so the choice survives column changes.
  const candidates = accessoryFieldCandidates(headers);
  const effectiveIds = Array.isArray(ds.accessoriesFields)
    ? ds.accessoriesFields
    : defaultAccessoryFieldIds(headers);

  function toggleField(id) {
    const next = effectiveIds.includes(id)
      ? effectiveIds.filter((x) => x !== id)
      : [...effectiveIds, id];
    set('accessoriesFields', next);
  }

  return (
    <div style={{ padding: '14px 16px', overflowY: 'auto' }}>
      <div className="pl-mono pl-caps" style={{ ...CHROME_HEAD, margin: '0 0 10px' }}>Accessories · all products</div>

      <ChromeToggle label="Show" on={ds.accessoriesEnabled !== false}
        onChange={(v) => set('accessoriesEnabled', v)} />

      {ds.accessoriesEnabled !== false && (
        <>
          <ChromeSeg label="Show as" value={ds.accessoriesDisplay || 'strip'}
            options={[
              { value: 'strip', label: 'Rows', title: 'Compact "+ name price" rows' },
              { value: 'cards', label: 'Mini cards', title: 'Small thumbnail tiles' },
              { value: 'table', label: 'Mini table', title: 'Data columns with a header row' },
            ]}
            onChange={(v) => set('accessoriesDisplay', v)} />
          <ChromeToggle label="Only under parent" on={ds.accessoriesHideFromFlow !== false}
            onChange={(v) => set('accessoriesHideFromFlow', v)} />

          {/* Section heading — a small label above the add-ons ("Tillbehör").
              Defaults to the UI language; free-text overridable. */}
          <ChromeToggle label="Heading" on={!!ds.accessoriesHeadingEnabled}
            onChange={(v) => set('accessoriesHeadingEnabled', v)} />
          {ds.accessoriesHeadingEnabled && (
            <ChromeText label="Text" value={ds.accessoriesHeadingText || ''}
              placeholder={t('accessoriesHeadingDefault')}
              onChange={(v) => set('accessoriesHeadingText', v)} />
          )}

          {/* Which data columns each add-on line shows (name is always on;
              image renders as the thumb). Default: the price column. */}
          {candidates.length > 0 && (
            <>
              <div className="pl-mono pl-caps" style={CHROME_HEAD}>Fields</div>
              {candidates.map(({ header }) => (
                <label key={header.id} className="flex items-center gap-2 mb-1 cursor-pointer" style={{ fontSize: 11, color: 'var(--fg-2)' }}>
                  <input
                    type="checkbox"
                    checked={effectiveIds.includes(header.id)}
                    onChange={() => toggleField(header.id)}
                    style={{ accentColor: 'var(--accent)' }}
                  />
                  {header.name}
                </label>
              ))}
            </>
          )}
        </>
      )}

      <p className="pl-mono" style={{ fontSize: 9, color: 'var(--fg-3)', lineHeight: 1.5, margin: '10px 0 0' }}>
        One style for every product&rsquo;s add-ons. Link products with an
        <strong> Accessory of</strong> column (Content → table).
      </p>
    </div>
  );
}
