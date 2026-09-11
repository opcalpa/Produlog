import { describe, it, expect } from 'vitest';
import { pickEmail, decodeCfEmail } from '../../functions/api/site-story.js';

// Kort `profile-email-field`. Fallen är mätta på goatlane.com 2026-09-11:
// adressen står som ren text i sidfoten, och policysidan bär en främmande
// butiks kundtjänst (kopierad policymall).

const BASE = 'https://goatlane.com';
const footer = (inner) => `<html><body><main>…</main><footer><div class="footer__contact">${inner}</div></footer></body></html>`;

// Cloudflares e-postskydd: nyckel 0x42, sedan varje tecken XOR 0x42.
const cf = (email, key = 0x42) => key.toString(16).padStart(2, '0')
  + [...email].map((c) => (c.charCodeAt(0) ^ key).toString(16).padStart(2, '0')).join('');

describe('pickEmail', () => {
  it('läser adressen som REN TEXT i sidfoten — goatlanes fall', () => {
    expect(pickEmail([footer('Questions? begoat@goatlane.com')], BASE)).toBe('begoat@goatlane.com');
  });

  it('läser mailto-länkar som förut', () => {
    expect(pickEmail([footer('<a href="mailto:hello@goatlane.com?subject=Hi">Mail us</a>')], BASE)).toBe('hello@goatlane.com');
  });

  it('🔑 sajtens egen domän slår en främmande, även när den främmande står först', () => {
    const policy = footer('<a href="mailto:customercare@net-a-porter.com">customercare@net-a-porter.com</a>');
    const home = footer('begoat@goatlane.com');
    expect(pickEmail([policy, home], BASE)).toBe('begoat@goatlane.com');
  });

  it('en främmande adress väljs när ingen egen finns — små märken kör Gmail', () => {
    expect(pickEmail([footer('studio.nord@gmail.com')], 'https://studionord.se')).toBe('studio.nord@gmail.com');
  });

  it('hello/order före contact/support före övrigt, inom samma domän', () => {
    const html = footer('press@goatlane.com · support@goatlane.com · hello@goatlane.com');
    expect(pickEmail([html], BASE)).toBe('hello@goatlane.com');
  });

  it('adresser i skript räknas inte — där bor Sentry och plattformens egna', () => {
    const html = `<script>Sentry.init({dsn:"https://abc@o1.ingest.sentry.io/1"});var s="support@shopify.com";</script>${footer('')}`;
    expect(pickEmail([html], BASE)).toBe('');
  });

  it('bildfilnamn med @2x och noreply-adresser filtreras bort', () => {
    expect(pickEmail([footer('<img src="logo@2x.png"> noreply@goatlane.com')], BASE)).toBe('');
  });

  it('avkodar Cloudflares e-postskydd', () => {
    const html = footer(`<a href="/cdn-cgi/l/email-protection#${cf('hej@studionord.se')}">[email protected]</a>`);
    expect(pickEmail([html], 'https://studionord.se')).toBe('hej@studionord.se');
  });

  it('tomt är ett giltigt svar', () => {
    expect(pickEmail([footer('Ring oss')], BASE)).toBe('');
    expect(pickEmail([], BASE)).toBe('');
  });
});

describe('decodeCfEmail', () => {
  it('kodar tillbaka en giltig adress och vägrar skräp', () => {
    expect(decodeCfEmail(cf('a@b.se', 0x1f))).toBe('a@b.se');
    expect(decodeCfEmail('zz')).toBe('');
    expect(decodeCfEmail(cf('inte en adress'))).toBe('');
  });
});
