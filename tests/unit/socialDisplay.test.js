import { describe, it, expect } from 'vitest';
import { socialDisplay, coverContactGroups } from '../../src/lib/coverObjects';

// Omslagets kontaktrad läste som en adresslista: fem fulla URL:er på rad
// ("https://www.instagram.com/goatlanegolfers") därför att URL-importen skriver
// det den hittar i en <a href>. Ett varumärke säger sitt handtag, inte sin
// adress — och handtaget är oftast detsamma på varje kanal. Testerna pinnar
// formen, och lika viktigt: att profilens värde INTE rörs (visningslager).
describe('socialDisplay', () => {
  it('gör en profil-URL till ett handtag', () => {
    expect(socialDisplay('instagram', 'https://www.instagram.com/goatlanegolfers')).toBe('@goatlanegolfers');
    expect(socialDisplay('tiktok', 'https://www.tiktok.com/@goatlane')).toBe('@goatlane');
    expect(socialDisplay('facebook', 'https://www.facebook.com/goatlanegolfers/')).toBe('@goatlanegolfers');
  });

  it('skriver webben som ren domän', () => {
    expect(socialDisplay('websiteUrl', 'https://goatlane.com')).toBe('goatlane.com');
    expect(socialDisplay('websiteUrl', 'https://www.goatlane.com/shop/')).toBe('goatlane.com/shop');
  });

  it('LinkedIn har ingen @-form — sista segmentet står självt', () => {
    expect(socialDisplay('linkedin', 'https://www.linkedin.com/company/goatlane')).toBe('goatlane');
  });

  it('släpper igenom ett handtag som redan är skrivet för hand', () => {
    expect(socialDisplay('instagram', '@goatlane')).toBe('@goatlane');
    expect(socialDisplay('instagram', 'goatlane')).toBe('@goatlane');
    expect(socialDisplay('linkedin', 'goatlane')).toBe('goatlane');
  });

  it('kastar spårparametrar och skräp, och tål tomt', () => {
    expect(socialDisplay('instagram', 'instagram.com/goatlane?igsh=abc123#top')).toBe('@goatlane');
    expect(socialDisplay('instagram', '')).toBe('');
    expect(socialDisplay('instagram', undefined)).toBe('');
    expect(socialDisplay('instagram', 'https://instagram.com/')).toBe('');
  });

  it('coverContactGroups bär BÅDA: hela värdet + den korta formen', () => {
    const { socials } = coverContactGroups(
      { instagram: true, websiteUrl: true, twitter: false },
      { instagram: 'https://www.instagram.com/goatlanegolfers', websiteUrl: 'https://goatlane.com', twitter: '@x' },
    );
    expect(socials).toEqual([
      { source: 'websiteUrl', value: 'https://goatlane.com', display: 'goatlane.com' },
      { source: 'instagram', value: 'https://www.instagram.com/goatlanegolfers', display: '@goatlanegolfers' },
    ]);
  });
});
