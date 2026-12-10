import useCatalogPageStore from '../../store/useCatalogPageStore';
import useProfileStore from '../../store/useProfileStore';
import { CATALOG_TEMPLATES } from '../../data/catalogTemplates';
import { lookPatch, brandOf, brandLookAvailable, nativeTone } from '../../lib/applyTemplate';
import { useT } from '../../i18n/useI18n';

// Kort brand-fetch-preview-and-template-fonts, del A (Fable-dom 2026-11-13): "Färger: Mallens ·
// Varumärkets" and "Typsnitt: Mallens · Varumärkets" on the catalog. A switch re-applies the
// catalog's template with that choice, but writes ONLY the keys that choice touches (the
// difference between the two sides), so card fields and her form tweaks stay. ⌘Z undoes it.

// Ton: Ljus · Mörk på den mall katalogen har (kort template-colour-mode-swap, dom
// 2026-12-01). Bara färgerna byts; upplägg, typsnitt och bilder står kvar. Samma
// kontroll i inspektorns Template-block och i Design ▾ (en mekanism, två dörrar).
export function catalogTone() {
  const ds = useCatalogPageStore.getState().documentStyles || {};
  const template = CATALOG_TEMPLATES.find((x) => x.id === ds.templateId);
  if (!template) return null;
  return ds.tone || nativeTone(template.styles);
}

export function setCatalogTone(tone) {
  const page = useCatalogPageStore.getState();
  const cur = page.documentStyles || {};
  const template = CATALOG_TEMPLATES.find((x) => x.id === cur.templateId);
  if (!template || catalogTone() === tone) return;
  page.snapshot?.();
  page.setDocumentStyle(lookPatch(template, { brand: brandOf(useProfileStore.getState()), current: cur, axis: 'tone', on: tone }));
}

export function ToneSwitch({ labelWidth = 64, compact = false, inMenu = false }) {
  const t = useT();
  const current = useCatalogPageStore((s) => s.documentStyles) || {};
  const template = CATALOG_TEMPLATES.find((x) => x.id === current.templateId);
  if (!template) return null;
  const tone = current.tone || nativeTone(template.styles);
  const native = nativeTone(template.styles);
  const row = (
    <div style={{ display: 'grid', gridTemplateColumns: `${labelWidth}px 1fr`, alignItems: 'center', gap: 8 }} data-template-look="tone">
      <span style={{ fontSize: compact ? 12 : 11, color: compact ? 'var(--fg-2)' : 'var(--fg-3)' }}>{t('tlTone')}</span>
      <div role="radiogroup" aria-label={t('tlTone')} style={{ display: 'flex', border: '1px solid var(--rule-2)', borderRadius: 6, overflow: 'hidden' }}>
        {[['light', t('tlLight')], ['dark', t('tlDark')]].map(([id, text], i) => {
          const active = tone === id;
          return (
            <button key={id} type="button" role="radio" aria-checked={active} data-template-look-option={id}
              title={id === native ? t('tlToneNative') : t('tlToneOther')}
              onClick={(e) => { e.stopPropagation(); setCatalogTone(id); }}
              style={{ flex: 1, padding: '5px 8px', fontSize: 11, lineHeight: 1.3, border: 0, cursor: 'pointer',
                borderLeft: i ? '1px solid var(--rule-2)' : 0,
                background: active ? 'var(--accent)' : 'transparent', color: active ? 'var(--bg)' : 'var(--fg-2)', fontWeight: active ? 600 : 400 }}>
              {text}
            </button>
          );
        })}
      </div>
    </div>
  );
  if (!inMenu) return row;
  return (
    <>
      <div style={{ height: 1, background: 'var(--rule)', margin: '4px 6px' }} />
      <div style={{ padding: '6px 10px' }} data-design-tone>{row}</div>
    </>
  );
}

export default function TemplateLookToggle({ axes = ['look', 'tone', 'colours', 'fonts'], embedded = false } = {}) {
  const t = useT();
  const current = useCatalogPageStore((s) => s.documentStyles) || {};
  const profile = useProfileStore((s) => s);
  const template = CATALOG_TEMPLATES.find((x) => x.id === current.templateId);
  const avail = brandLookAvailable(profile);
  if (!template) return null;

  function set(axis, on) {
    const page = useCatalogPageStore.getState();
    const cur = page.documentStyles || {};
    if (!!cur[axis === 'colours' ? 'brandColours' : 'brandFonts'] === on) return;
    page.snapshot?.();
    page.setDocumentStyle(lookPatch(template, { brand: brandOf(useProfileStore.getState()), current: cur, axis, on }));
  }
  // Calle 2026-12-10: EN växel för hela utseendet (färger, papper, bildernas färg, typsnitt).
  // Raderna Färger och Typsnitt under är finjusteringen. Ett klick = ett ångra-steg.
  const lookAxes = ['colours', 'fonts'].filter((a) => avail[a]);
  const flagOf = (a) => (a === 'colours' ? 'brandColours' : 'brandFonts');
  const lookOn = lookAxes.length > 0 && lookAxes.every((a) => !!current[flagOf(a)]);
  const lookOff = lookAxes.every((a) => !current[flagOf(a)]);
  function setLook(on) {
    const page = useCatalogPageStore.getState();
    const todo = lookAxes.filter((a) => !!(page.documentStyles || {})[flagOf(a)] !== on);
    if (!todo.length) return;
    page.snapshot?.();
    for (const axis of todo) {
      const cur = useCatalogPageStore.getState().documentStyles || {};
      page.setDocumentStyle(lookPatch(template, { brand: brandOf(useProfileStore.getState()), current: cur, axis, on }));
    }
  }
  const site = String(profile.websiteUrl || '').replace(/^https?:\/\//, '').replace(/^www\./, '').replace(/\/.*$/, '');
  const Look = () => (
    <div style={{ display: 'grid', gap: 4 }} data-template-look="look">
      <div style={{ display: 'grid', gridTemplateColumns: '64px 1fr', alignItems: 'center', gap: 8 }}>
        <span style={{ fontSize: 11, color: 'var(--fg-2)', fontWeight: 600 }}>{t('tlLook')}</span>
        <div role="radiogroup" aria-label={t('tlLook')} style={{ display: 'flex', border: '1px solid var(--rule-2)', borderRadius: 6, overflow: 'hidden' }}>
          {[[true, t('tlBrand'), 'brand', lookOn], [false, t('tlTemplate'), 'template', lookOff]].map(([val, text, id, active], i) => (
            <button key={id} type="button" role="radio" aria-checked={active} onClick={() => setLook(val)} data-template-look-option={id}
              style={{ flex: 1, padding: '5px 8px', fontSize: 11, lineHeight: 1.3, border: 0, cursor: 'pointer',
                borderLeft: i ? '1px solid var(--rule-2)' : 0,
                background: active ? 'var(--accent)' : 'transparent', color: active ? 'var(--bg)' : 'var(--fg-2)', fontWeight: active ? 600 : 400 }}>
              {text}
            </button>
          ))}
        </div>
      </div>
      <div style={{ fontSize: 11, lineHeight: 1.4, color: 'var(--fg-3)', paddingLeft: 72 }} data-template-look-hint>
        {lookOff ? t('tlLookTemplateHint') : (site ? t('tlLookBrandHintSite', site) : t('tlLookBrandHint'))}
      </div>
    </div>
  );
  const Seg = ({ axis, label }) => {
    const on = !!current[axis === 'colours' ? 'brandColours' : 'brandFonts'];
    return (
      <div style={{ display: 'grid', gridTemplateColumns: '64px 1fr', alignItems: 'center', gap: 8 }} data-template-look={embedded ? undefined : axis} data-brand-look={embedded ? axis : undefined}>
        <span style={{ fontSize: 11, color: 'var(--fg-3)' }}>{label}</span>
        <div role="radiogroup" aria-label={label} style={{ display: 'flex', border: '1px solid var(--rule-2)', borderRadius: 6, overflow: 'hidden' }}>
          {[[false, t('tlTemplate'), 'template'], [true, t('tlBrand'), 'brand']].map(([val, text, id]) => {
            const active = on === val;
            return (
              <button key={id} type="button" role="radio" aria-checked={active} onClick={() => set(axis, val)} data-template-look-option={embedded ? undefined : id} data-brand-look-option={embedded ? id : undefined}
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
    <div style={{ display: 'grid', gap: 6, marginBottom: 4 }} data-template-look-toggle={embedded ? undefined : true} {...(embedded ? {} : { 'data-tour': 'template-look' })}>
      {lookAxes.length > 0 && axes.includes('look') && <Look />}
      {axes.includes('tone') && <ToneSwitch />}
      {avail.colours && axes.includes('colours') && <Seg axis="colours" label={t('tlColours')} />}
      {avail.fonts && axes.includes('fonts') && <Seg axis="fonts" label={t('tlFonts')} />}
    </div>
  );
}
