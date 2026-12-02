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
