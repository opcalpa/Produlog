// Phase 4 — reflects data-page selection + has-override state back onto the
// canvas purely via CSS attribute selectors. Declarative on purpose: the
// rule matches by [data-element-id], so it survives any Preview*.jsx
// re-render without imperative class juggling or touching the renderers.

import { useMemo } from 'react';
import useCatalogSelectionStore from '../../hooks/useCatalogSelection';
import useCatalogPageStore from '../../store/useCatalogPageStore';
import { hasAnyOverride } from '../../lib/catalogOverrides';
import { ROLE_KEY, roleLabel } from './inspector/helpers';
import { useT } from '../../i18n/useI18n';

// Element-ids are store-derived (row-<id>::col-<id>, …) — no quotes/backslash
// — but escape defensively so the attribute-selector string is always valid.
function esc(id) {
  return String(id).replace(/\\/g, '\\\\').replace(/"/g, '\\"');
}

// Innehåll i en CSS-sträng: apostrofer och backslash måste ut, annars bryter
// ett namn som "Collection's title" hela regeln.
function cssString(s) {
  return String(s).replace(/\\/g, '\\\\').replace(/'/g, "\\'");
}

/**
 * Hover-brickans text, EN gång för alla roller.
 *
 * 🔑 Kortet `cowork-technical-labels-leak`: brickan skrev `attr(data-role)` —
 * alltså variabelnamnet, versalt och ihopskrivet ("PRODUCTNAME",
 * "COLORVARIANTS"). Kartan från maskinnamn till mänsklig etikett fanns redan i
 * inspector/helpers.js; brickan gick bara aldrig via den.
 *
 * Att i stället sätta ett `data-role-label` på varje element hade betytt 78
 * anropsställen i 22 filer — och en ny renderare som glömmer attributet hade
 * tyst fått en tom bricka. Här räcker EN regel per roll, den följer med
 * språkbytet, och den kan inte glömmas bort på ett enskilt ställe.
 */
function roleLabelCss(t) {
  return Object.keys(ROLE_KEY)
    .map((role) => `.pl-design-canvas [data-role="${role}"]::after{content:'${cssString(roleLabel(t, role))}';}`)
    .join('\n');
}

export default function CatalogSelectionStyles() {
  const t = useT();
  const selected = useCatalogSelectionStore((s) => s.selected);
  const overrides = useCatalogPageStore((s) => s.overrides);

  const labelCss = useMemo(() => roleLabelCss(t), [t]);

  const css = useMemo(() => {
    const out = [];
    for (const { id } of selected) {
      const sel = `.pl-design-canvas [data-element-id="${esc(id)}"]`;
      out.push(`${sel}{outline-color:var(--accent)!important;outline-offset:3px;}`);
      out.push(`${sel}::after{opacity:1;}`);
    }
    for (const id in overrides) {
      if (!hasAnyOverride(overrides[id])) continue;
      out.push(
        `.pl-design-canvas [data-element-id="${esc(id)}"]::before{` +
          `content:'';position:absolute;top:-9px;right:-9px;width:13px;height:13px;` +
          `border-radius:50%;background:var(--warn);border:2px solid var(--bg);` +
          `pointer-events:none;z-index:7;}`
      );
    }
    return out.join('\n');
  }, [selected, overrides]);

  // Etiketterna gäller ALLTID, även när ingenting är markerat — brickan visas
  // på hover, inte på selektion. Därför får de aldrig ligga bakom `if (!css)`.
  return <style>{labelCss + (css ? `\n${css}` : '')}</style>;
}
