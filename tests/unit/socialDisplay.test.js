import { describe, it, expect } from 'vitest';
import { socialDisplay, coverContactGroups, sharedContactProfile, CONTACT_PROFILE_FIELDS } from '../../src/lib/coverObjects';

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

// Kort `profile-email-field`: en adress är redan sin korta form.
describe('socialDisplay — e-post', () => {
  it('skrivs som adressen, aldrig som ett @handtag', () => {
    expect(socialDisplay('email', 'begoat@goatlane.com')).toBe('begoat@goatlane.com');
    expect(socialDisplay('email', 'mailto:hello@goatlane.com')).toBe('hello@goatlane.com');
  });

  it('står bland kanalerna i kontaktblocket när flaggan är på', () => {
    const { socials } = coverContactGroups({ email: true }, { email: 'begoat@goatlane.com' });
    expect(socials).toEqual([{ source: 'email', value: 'begoat@goatlane.com', display: 'begoat@goatlane.com' }]);
  });
});

// Mätt 2026-09-11: delningslänkens profil bar inga kontaktfält, och
// ShareViewer slår ihop den med mottagarens egen lokala profil.
describe('sharedContactProfile', () => {
  const profile = {
    websiteUrl: 'https://goatlane.com', email: 'begoat@goatlane.com', instagram: 'https://instagram.com/goatlanegolfers',
    companyAddress: 'Storgatan 1', postalCode: '111 22', city: 'Stockholm', country: 'Sweden',
  };
  const pages = (front, back, backEnabled = true) => ({
    page_front: { enabled: true, coverFields: front },
    page_back: { enabled: backEnabled, coverFields: back },
  });

  it('bär varje kontaktnyckel, alltid — tomma skriver över mottagarens egna', () => {
    const out = sharedContactProfile(pages({}, {}), profile);
    expect(Object.keys(out).sort()).toEqual([...CONTACT_PROFILE_FIELDS].sort());
    expect(Object.values(out).every((v) => v === '')).toBe(true);
  });

  it('bär värdet när framsidan ELLER baksidan visar fältet', () => {
    const out = sharedContactProfile(pages({ websiteUrl: true }, { email: true }), profile);
    expect(out.websiteUrl).toBe('https://goatlane.com');
    expect(out.email).toBe('begoat@goatlane.com');
    expect(out.instagram).toBe('');
  });

  it('adressflaggan släpper igenom alla fem adressfält', () => {
    const out = sharedContactProfile(pages({ companyAddress: true }, {}), profile);
    expect([out.companyAddress, out.postalCode, out.city, out.country]).toEqual(['Storgatan 1', '111 22', 'Stockholm', 'Sweden']);
  });

  it('en släckt baksida delar inget av det bara den visar', () => {
    const out = sharedContactProfile(pages({}, { email: true }, false), profile);
    expect(out.email).toBe('');
  });
});
