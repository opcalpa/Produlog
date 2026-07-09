// Inspector body for a selected accessory block (data-role="accessoryBlock").
// Document-wide by design: how add-ons present is ONE decision for the whole
// catalog (like color swatches), so these controls write documentStyles —
// clicking any block edits them all. Mirrors the Accessories section in the
// left Layout panel; this is the click-what-you-see route to the same state.

import useCatalogPageStore from '../../store/useCatalogPageStore';
import { CHROME_HEAD, ChromeSeg, ChromeToggle } from './panelControls';

export default function AccessoryDisplayPanel({ onSnapshot }) {
  const ds = useCatalogPageStore((s) => s.documentStyles);
  const setDocumentStyle = useCatalogPageStore((s) => s.setDocumentStyle);

  function set(key, value) {
    onSnapshot?.();
    setDocumentStyle({ [key]: value });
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
              { value: 'table', label: 'Mini table', title: 'Data rows: name · sku · price' },
            ]}
            onChange={(v) => set('accessoriesDisplay', v)} />
          <ChromeToggle label="Only under parent" on={ds.accessoriesHideFromFlow !== false}
            onChange={(v) => set('accessoriesHideFromFlow', v)} />
        </>
      )}

      <p className="pl-mono" style={{ fontSize: 9, color: 'var(--fg-3)', lineHeight: 1.5, margin: '10px 0 0' }}>
        One style for every product&rsquo;s add-ons. Link products with an
        <strong> Accessory of</strong> column (Content → table).
      </p>
    </div>
  );
}
