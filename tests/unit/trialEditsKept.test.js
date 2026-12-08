import { describe, it, expect, beforeEach } from 'vitest';
import useCatalogPageStore from '../../src/store/useCatalogPageStore';

// Kort template-journey-preview-revert, Läge 2026-12-07: allt man ändrade medan man
// provade en mall försvann vid Använd. Buggjaktens mätning: 2 per rad, prov, sätt 5 → 2.
describe('ändringar under ett mallprov', () => {
  beforeEach(() => {
    useCatalogPageStore.setState({ templateTrial: null, documentStyles: { templateId: 'a', productsPerRow: 2, accentColor: '#111111' } });
  });

  it('följer med provets patch, så Använd tar med dem', () => {
    const st = useCatalogPageStore.getState();
    st.showTemplateTrial({ id: 'b', label: 'B', patch: { templateId: 'b', accentColor: '#222222' } });
    useCatalogPageStore.getState().setDocumentStyle({ productsPerRow: 5 });
    expect(useCatalogPageStore.getState().documentStyles.productsPerRow).toBe(5);
    const trial = useCatalogPageStore.getState().endTemplateTrial();
    expect(trial.patch).toMatchObject({ templateId: 'b', productsPerRow: 5 });
    expect(Object.keys(trial.edits)).toEqual(['productsPerRow']);
  });

  it('Tillbaka kastar dem och ger exakt det förra', () => {
    useCatalogPageStore.getState().showTemplateTrial({ id: 'b', label: 'B', patch: { templateId: 'b' } });
    useCatalogPageStore.getState().setDocumentStyle({ productsPerRow: 5 });
    useCatalogPageStore.getState().endTemplateTrial();
    expect(useCatalogPageStore.getState().documentStyles).toEqual({ templateId: 'a', productsPerRow: 2, accentColor: '#111111' });
  });

  it('följer med till nästa mall hon provar', () => {
    useCatalogPageStore.getState().showTemplateTrial({ id: 'b', label: 'B', patch: { templateId: 'b' } });
    useCatalogPageStore.getState().setDocumentStyle({ productsPerRow: 5 });
    useCatalogPageStore.getState().showTemplateTrial({ id: 'c', label: 'C', patch: { templateId: 'c', productsPerRow: 3 } });
    expect(useCatalogPageStore.getState().documentStyles.productsPerRow).toBe(5);
  });

  it('utan prov: som förut', () => {
    useCatalogPageStore.getState().setDocumentStyle({ productsPerRow: 4 });
    expect(useCatalogPageStore.getState().templateTrial).toBe(null);
    expect(useCatalogPageStore.getState().documentStyles.productsPerRow).toBe(4);
  });
});
