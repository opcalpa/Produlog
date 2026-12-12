import { describe, it, expect, beforeEach } from 'vitest';
import { CATALOG_TEMPLATES, mapTemplateToDocumentStyles } from '../../src/data/catalogTemplates';
import { templateFormParts, templateFormLine, exactPatch } from '../../src/lib/templateTrial';
import useCatalogPageStore from '../../src/store/useCatalogPageStore';
import { catalogKey } from '../../src/lib/workspaceKey';

// Kort template-journey-preview-revert: raden under mallens namn räknas fram
// ur samma nycklar som katalogen ritas av, och ett prov sparas aldrig.
const t = (k, ...a) => `${k}${a.length ? '(' + a.join(',') + ')' : ''}`;
const parts = (id) => templateFormParts(mapTemplateToDocumentStyles(CATALOG_TEMPLATES.find((x) => x.id === id)));

describe('mallens rad', () => {
  it('säger ton, form och versaler som katalogen ritar dem', () => {
    expect(parts('luxury-noir')).toMatchObject({ tone: 'dark', form: 'grid', per: 2, upper: true });
    expect(parts('tokyo-precision')).toMatchObject({ tone: 'white', form: 'table' });
    expect(parts('aesop-clean')).toMatchObject({ form: 'editorial' });
    expect(parts('japanese-margin')).toMatchObject({ per: 4, upper: false });
  });
  it('alla elva mallar får en rad, och ingen rad är tom', () => {
    for (const tpl of CATALOG_TEMPLATES) {
      expect(templateFormLine(mapTemplateToDocumentStyles(tpl), t).split(' · ')).toHaveLength(3);
    }
  });
});

describe('prova en mall', () => {
  beforeEach(() => {
    useCatalogPageStore.setState({ templateTrial: null, documentStyles: { templateId: 'luxury-noir', catalogBgColor: '#0e0e0e' } });
    localStorage.clear();
  });
  it('visar provet men sparar den fastställda stilen', () => {
    const st = useCatalogPageStore.getState();
    st.showTemplateTrial({ id: 'warm-sand', label: 'Warm Sand', patch: { templateId: 'warm-sand', catalogBgColor: '#e8e4de' } });
    expect(useCatalogPageStore.getState().documentStyles.templateId).toBe('warm-sand');
    st.setDocumentStyle({}); // vilken skrivning som helst sparar
    const saved = JSON.parse(localStorage.getItem(catalogKey()));
    expect(saved.documentStyles.templateId).toBe('luxury-noir');
  });
  it('nästa prov räknas från den fastställda stilen, inte ovanpå förra', () => {
    const st = useCatalogPageStore.getState();
    st.showTemplateTrial({ id: 'a', patch: { extra: 1, templateId: 'a' } });
    st.showTemplateTrial({ id: 'b', patch: { templateId: 'b' } });
    expect(useCatalogPageStore.getState().documentStyles.extra).toBeUndefined();
  });
  it('Tillbaka ger exakt det hon hade', () => {
    const st = useCatalogPageStore.getState();
    st.showTemplateTrial({ id: 'a', patch: { templateId: 'a', catalogBgColor: '#fff' } });
    st.endTemplateTrial();
    expect(useCatalogPageStore.getState().documentStyles).toEqual({ templateId: 'luxury-noir', catalogBgColor: '#0e0e0e' });
  });
  it('en titt går tillbaka till det hon provar när musen lämnar', () => {
    const st = useCatalogPageStore.getState();
    st.showTemplateTrial({ id: 'a', patch: { templateId: 'a' } });
    st.showTemplateTrial({ id: 'b', patch: { templateId: 'b' }, peek: true });
    st.endTemplatePeek();
    expect(useCatalogPageStore.getState().documentStyles.templateId).toBe('a');
    expect(useCatalogPageStore.getState().templateTrial.peek).toBe(false);
  });
  it('exactPatch nollar mallens rester', () => {
    expect(exactPatch({ a: 1, rest: 2 }, { a: 3 })).toEqual({ a: 3, rest: undefined });
  });
});

describe('"· ändrad" (templateDrift)', () => {
  beforeEach(() => { useCatalogPageStore.setState({ templateTrial: null }); localStorage.clear(); });
  it('en nyss använd mall är oförändrad, för alla elva och från vilken start som helst', async () => {
    const { defaultDocumentStyles } = await import('../../src/data/catalogDefaults');
    const { templatePatchFor, templateDrift } = await import('../../src/lib/templateTrial');
    for (const tpl of CATALOG_TEMPLATES) {
      // Start i en ANNAN mall (rester), sedan bytet.
      const other = CATALOG_TEMPLATES[(CATALOG_TEMPLATES.indexOf(tpl) + 3) % CATALOG_TEMPLATES.length];
      const start = { ...defaultDocumentStyles, ...templatePatchFor(other, defaultDocumentStyles) };
      const ds = { ...start, ...templatePatchFor(tpl, start) };
      expect([tpl.id, templateDrift(tpl, ds)]).toEqual([tpl.id, []]);
    }
  });
  it('en egen justering syns, och tonen räknas inte som ändring', async () => {
    const { defaultDocumentStyles } = await import('../../src/data/catalogDefaults');
    const { templatePatchFor, templateDrift } = await import('../../src/lib/templateTrial');
    const tpl = CATALOG_TEMPLATES.find((x) => x.id === 'warm-sand');
    const ds = { ...defaultDocumentStyles, ...templatePatchFor(tpl, defaultDocumentStyles) };
    const key = Object.keys(templatePatchFor(tpl, ds)).find((k) => typeof ds[k] === 'number');
    expect(templateDrift(tpl, { ...ds, [key]: ds[key] + 3 })).toEqual([key]);
    const toned = { ...ds, ...templatePatchFor(tpl, ds, { tone: 'dark' }) };
    expect(templateDrift(tpl, toned)).toEqual([]);
  });
});

describe('"· ändrad" utan falska träffar (mätt i demot 2026-12-03)', () => {
  it('null mot false och layoutens två namn räknas inte som ändring', async () => {
    const { defaultDocumentStyles } = await import('../../src/data/catalogDefaults');
    const { templatePatchFor, templateDrift } = await import('../../src/lib/templateTrial');
    const tpl = CATALOG_TEMPLATES.find((x) => x.id === 'luxury-noir');
    const ds = { ...defaultDocumentStyles, ...templatePatchFor(tpl, defaultDocumentStyles) };
    const seeded = { ...ds, brandColours: null, brandFonts: undefined, layout: ds.layout === 'grid' ? 'visual' : ds.layout };
    expect(templateDrift(tpl, seeded)).toEqual([]);
  });
});

describe('"· ändrad" räknar inte importens tre-rader-förminskning (2026-12-10)', () => {
  it('Nordic Minimal efter import: fit-steget är inte hennes ändring, men hennes egen flytt är det', async () => {
    const { defaultDocumentStyles } = await import('../../src/data/catalogDefaults');
    const { templatePatchFor, templateDrift } = await import('../../src/lib/templateTrial');
    const { nextFitStep } = await import('../../src/lib/fitRows');
    const tpl = CATALOG_TEMPLATES.find((x) => x.id === 'nordic-minimal');
    const applied = { ...defaultDocumentStyles, ...templatePatchFor(tpl, defaultDocumentStyles), fitRows: 'pending' };
    // Redigeraren mäter två rader per sida och tar första steget, sedan tre rader: klart.
    const step = nextFitStep(applied, 2);
    expect(step.productImageRatio).toBeDefined();
    const fitted = { ...applied, ...step, ...nextFitStep({ ...applied, ...step }, 3) };
    expect(fitted.fitRows).toBe('done');
    expect(fitted.productImageRatio).not.toBe(applied.productImageRatio);
    expect(templateDrift(tpl, fitted)).toEqual([]);
    // Hon väljer själv ett annat bildformat: då är det hennes, och mallen står som ändrad.
    const other = ['1:1', '4:3', '16:9', '2:3', '3:4'].find((r) => r !== fitted.productImageRatio && r !== applied.productImageRatio);
    expect(templateDrift(tpl, { ...fitted, productImageRatio: other })).toContain('productImageRatio');
  });
});

describe('"Behåll mina justeringar" (tillägg 1 punkt 2)', () => {
  it('lägger hennes formjusteringar ovanpå nästa mall, och tar bort dem igen', async () => {
    const { defaultDocumentStyles } = await import('../../src/data/catalogDefaults');
    const m = await import('../../src/lib/templateTrial');
    const noir = CATALOG_TEMPLATES.find((x) => x.id === 'luxury-noir');
    const sand = CATALOG_TEMPLATES.find((x) => x.id === 'warm-sand');
    const base = { ...defaultDocumentStyles, ...m.templatePatchFor(noir, defaultDocumentStyles) };
    const mine = { ...base, fontSize: (base.fontSize || 10) + 4 };
    useCatalogPageStore.setState({ templateTrial: null, documentStyles: mine });
    expect(m.myAdjustments(mine)).toEqual({ fontSize: mine.fontSize });
    m.tryTemplate(sand, 'Warm Sand');
    const sandFont = useCatalogPageStore.getState().documentStyles.fontSize;
    m.keepAdjustments(true);
    expect(useCatalogPageStore.getState().documentStyles.fontSize).toBe(mine.fontSize);
    expect(useCatalogPageStore.getState().documentStyles.templateId).toBe('warm-sand');
    m.keepAdjustments(false);
    expect(useCatalogPageStore.getState().documentStyles.fontSize).toBe(sandFont);
    m.cancelTrial();
    expect(useCatalogPageStore.getState().documentStyles).toEqual(mine);
  });
});
