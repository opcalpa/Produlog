// Phase 4 — reflects data-page selection + has-override state back onto the
// canvas purely via CSS attribute selectors. Declarative on purpose: the
// rule matches by [data-element-id], so it survives any Preview*.jsx
// re-render without imperative class juggling or touching the renderers.

import { useMemo } from 'react';
import useCatalogSelectionStore from '../../hooks/useCatalogSelection';
import useCatalogPageStore from '../../store/useCatalogPageStore';

// Element-ids are store-derived (row-<id>::col-<id>, …) — no quotes/backslash
// — but escape defensively so the attribute-selector string is always valid.
function esc(id) {
  return String(id).replace(/\\/g, '\\\\').replace(/"/g, '\\"');
}

export default function CatalogSelectionStyles() {
  const selectedIds = useCatalogSelectionStore((s) => s.selectedIds);
  const overrides = useCatalogPageStore((s) => s.overrides);

  const css = useMemo(() => {
    const out = [];
    for (const id of selectedIds) {
      const sel = `.pl-design-canvas [data-element-id="${esc(id)}"]`;
      out.push(`${sel}{outline-color:var(--accent)!important;outline-offset:3px;}`);
      out.push(`${sel}::after{opacity:1;}`);
    }
    for (const id in overrides) {
      const ov = overrides[id] && overrides[id].overrides;
      if (!ov || !Object.keys(ov).length) continue;
      out.push(
        `.pl-design-canvas [data-element-id="${esc(id)}"]::before{` +
          `content:'';position:absolute;top:-9px;right:-9px;width:13px;height:13px;` +
          `border-radius:50%;background:var(--warn);border:2px solid var(--bg);` +
          `pointer-events:none;z-index:7;}`
      );
    }
    return out.join('\n');
  }, [selectedIds, overrides]);

  if (!css) return null;
  return <style>{css}</style>;
}
