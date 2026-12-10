import { describe, it, expect, beforeEach } from 'vitest';
import { applyStartTemplate, applyBrandLook } from '../../src/lib/startTemplate';
import useProfileStore from '../../src/store/useProfileStore';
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

// Calle 2026-12-10: en butiksimport slår på varumärkets hela utseende, mallen är fallback.
describe('varumärkets utseende efter en butiksimport', () => {
  beforeEach(() => { localStorage.clear(); });
  it('färger, papper, bilder och typsnitt från butiken; layouten och hennes justeringar står kvar', () => {
    useCatalogPageStore.setState({ documentStyles: { ...defaultDocumentStyles } });
    applyStartTemplate();
    useCatalogPageStore.getState().setDocumentStyle({ layout: 'cards', cardsPerRow: 2 });
    useProfileStore.setState({
      brandColors: [{ name: 'Background', hex: '#f5efe8' }, { name: 'Text', hex: '#121212' }, { name: 'Accent', hex: '#3b3900' }],
      brandFieldSources: { paper: 's', text: 's', accent: 's', headingFont: 's', bodyFont: 's' },
      headingFont: 'Jost', bodyFont: 'Jost',
    });
    expect(applyBrandLook()).toEqual(['colours', 'fonts']);
    const ds = useCatalogPageStore.getState().documentStyles;
    expect(ds.catalogBgColor).toBe('#f5efe8');
    expect(ds.coverImageTreatment).toBe('none');
    expect(ds.headerFontFamily).toBe('Jost');
    expect(ds.cardsPerRow).toBe(2);
    expect(applyBrandLook()).toEqual([]);
  });
  it('utan något läst behåller katalogen mallen', () => {
    useCatalogPageStore.setState({ documentStyles: { ...defaultDocumentStyles } });
    applyStartTemplate();
    useProfileStore.setState({ brandColors: [{ name: 'Accent', hex: '#1a1a2e' }], brandFieldSources: {}, headingFont: '', bodyFont: '' });
    const before = useCatalogPageStore.getState().documentStyles;
    expect(applyBrandLook()).toEqual([]);
    expect(useCatalogPageStore.getState().documentStyles).toEqual(before);
  });
});
