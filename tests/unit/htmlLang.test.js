import { describe, it, expect } from 'vitest';
import { syncHtmlLang } from '../../src/i18n/useI18n';

// cowork-html-lang-static: <html lang> stod på "en" även i svenskt läge.
describe('syncHtmlLang', () => {
  it('skriver UI-språket på <html lang>', () => {
    const doc = { documentElement: { lang: 'en' } };
    syncHtmlLang('sv', doc);
    expect(doc.documentElement.lang).toBe('sv');
    syncHtmlLang('en', doc);
    expect(doc.documentElement.lang).toBe('en');
  });

  it('gör inget utan dokument eller språk (Node, enhetstester)', () => {
    expect(() => syncHtmlLang('sv', undefined)).not.toThrow();
    const doc = { documentElement: { lang: 'en' } };
    syncHtmlLang('', doc);
    expect(doc.documentElement.lang).toBe('en');
  });
});
