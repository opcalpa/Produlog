import { describe, it, expect, beforeEach } from 'vitest';
import { applyStartTemplate } from '../../src/lib/startTemplate';
import useCatalogPageStore from '../../src/store/useCatalogPageStore';
import { defaultDocumentStyles } from '../../src/data/catalogDefaults';

// Samma första mall i alla dörrar (kort template-journey-preview-revert, dom punkt 1).
describe('startmallen', () => {
  beforeEach(() => { localStorage.clear(); });
  it('en färsk katalog utan mall får Nordic Minimal, som startsidans dörr', () => {
    useCatalogPageStore.setState({ documentStyles: { ...defaultDocumentStyles } });
    expect(applyStartTemplate()).toBe(true);
    expect(useCatalogPageStore.getState().documentStyles.templateId).toBe('nordic-minimal');
  });
  it('en katalog som redan har en mall rörs aldrig', () => {
    const ds = { ...defaultDocumentStyles, templateId: 'luxury-noir', fontSize: 17 };
    useCatalogPageStore.setState({ documentStyles: ds });
    expect(applyStartTemplate()).toBe(false);
    expect(useCatalogPageStore.getState().documentStyles).toEqual(ds);
  });
});
