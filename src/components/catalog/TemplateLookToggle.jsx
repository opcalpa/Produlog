import useCatalogPageStore from '../../store/useCatalogPageStore';
import useProfileStore from '../../store/useProfileStore';
import { CATALOG_TEMPLATES } from '../../data/catalogTemplates';
import { lookPatch, brandOf, brandLookAvailable } from '../../lib/applyTemplate';
import { useT } from '../../i18n/useI18n';

// Kort brand-fetch-preview-and-template-fonts, del A (Fable-dom 2026-11-13): "Färger: Mallens ·
// Varumärkets" and "Typsnitt: Mallens · Varumärkets" on the catalog. A switch re-applies the
// catalog's template with that choice, but writes ONLY the keys that choice touches (the
// difference between the two sides), so card fields and her form tweaks stay. ⌘Z undoes it.

export default function TemplateLookToggle() {
  const t = useT();
  const current = useCatalogPageStore((s) => s.documentStyles) || {};
  const profile = useProfileStore((s) => s);
  const template = CATALOG_TEMPLATES.find((x) => x.id === current.templateId);
  const avail = brandLookAvailable(profile);
  if (!template || (!avail.colours && !avail.fonts)) return null;

  function set(axis, on) {
    const page = useCatalogPageStore.getState();
    const cur = page.documentStyles || {};
    if (!!cur[axis === 'colours' ? 'brandColours' : 'brandFonts'] === on) return;
    page.snapshot?.();
    page.setDocumentStyle(lookPatch(template, { brand: brandOf(useProfileStore.getState()), current: cur, axis, on }));
  }
  const Seg = ({ axis, label }) => {
    const on = !!current[axis === 'colours' ? 'brandColours' : 'brandFonts'];
    return (
      <div style={{ display: 'grid', gridTemplateColumns: '64px 1fr', alignItems: 'center', gap: 8 }} data-template-look={axis}>
        <span style={{ fontSize: 11, color: 'var(--fg-3)' }}>{label}</span>
        <div role="radiogroup" aria-label={label} style={{ display: 'flex', border: '1px solid var(--rule-2)', borderRadius: 6, overflow: 'hidden' }}>
          {[[false, t('tlTemplate'), 'template'], [true, t('tlBrand'), 'brand']].map(([val, text, id]) => {
            const active = on === val;
            return (
              <button key={id} type="button" role="radio" aria-checked={active} onClick={() => set(axis, val)} data-template-look-option={id}
                style={{ flex: 1, padding: '5px 8px', fontSize: 11, lineHeight: 1.3, border: 0, cursor: 'pointer',
                  borderLeft: val ? '1px solid var(--rule-2)' : 0,
                  background: active ? 'var(--accent)' : 'transparent', color: active ? 'var(--bg)' : 'var(--fg-2)', fontWeight: active ? 600 : 400 }}>
                {text}
              </button>
            );
          })}
        </div>
      </div>
    );
  };
  return (
    <div style={{ display: 'grid', gap: 6, marginBottom: 4 }} data-template-look-toggle data-tour="template-look">
      {avail.colours && <Seg axis="colours" label={t('tlColours')} />}
      {avail.fonts && <Seg axis="fonts" label={t('tlFonts')} />}
    </div>
  );
}
