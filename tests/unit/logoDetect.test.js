import { readFileSync } from 'node:fs';
import { describe, it, expect } from 'vitest';

// Nekandelistan i capture-site avgör om ett Visa-märke eller butikens riktiga
// logga hamnar på omslaget. Testet läser regexen UR DEN RIKTIGA FILEN i stället
// för att kopiera den — en kopia hade kunnat glida och fortsatt vara grön.
//
// Två fel den finns för, båda mätta 2026-08-25:
//  · sandqvist.com: första "logo"-träffen var visa.svg — en betalkortslogga.
//  · mitt eget första utkast nekade allt från cdn.shopify.com, alltså den
//    riktiga loggan i VARJE Shopify-butik — de vi är bäst på.

function denyListFromSource() {
  const src = readFileSync(new URL('../../functions/api/capture-site.js', import.meta.url), 'utf8');
  const open = 'const pageProbe = `';
  const a = src.indexOf(open) + open.length;
  const b = src.indexOf('`;', a);
  // Proben bor i en template literal — lös upp escaperna som körningen gör.
  const probe = src.slice(a, b).replace(/\\\\/g, '\\').replace(/\\`/g, '`');
  const m = probe.match(/const NOT_BRAND = \/(.*)\/i;/);
  if (!m) throw new Error('NOT_BRAND hittades inte i capture-site.js');
  return new RegExp(m[1], 'i');
}

const NOT_BRAND = denyListFromSource();

describe('logotyp-detekteringens nekandelista', () => {
  it('nekar betal-, social- och fraktmärken', () => {
    for (const url of [
      'https://media.crystallize.com/sandqvist/25/11/18/4/visa.svg',
      'https://x.com/assets/klarna-badge.svg',
      'https://butik.se/icons/facebook.svg',
      'https://butik.se/frakt/postnord-logo.png',
      'https://butik.se/img/mastercard.svg',
      'https://butik.se/apple-pay.png',
    ]) expect(NOT_BRAND.test(url), url).toBe(true);
  });

  it('släpper igenom riktiga butikslogotyper', () => {
    for (const url of [
      // De två sista är de farliga: plattformens CDN står i adressen till
      // varenda bild i butiken, inklusive loggan.
      'https://cdn.gymshark.com/images/branding/gs-logo-black-text.svg',
      'https://www.nopong.com.au/wp-content/uploads/2025/12/cropped-nopong-email.png',
      'https://cdn.shopify.com/s/files/1/0000/logo.png',
      'https://butik.se/wp-content/uploads/woocommerce-uploads/logo.png',
    ]) expect(NOT_BRAND.test(url), url).toBe(false);
  });

  it('ordgränsen skyddar vanliga ord som råkar innehålla ett märkesnamn', () => {
    // ups i groups/startups, zip i zip-hoodie, bring i bringing, cert i concert.
    for (const url of [
      'https://butik.se/img/groups-hero.png',
      'https://startups-brand.com/logo.svg',
      'https://butik.se/media/zip-hoodie-logo.png',
      'https://bringing-joy.com/logo.svg',
      'https://concert-store.se/logo.png',
    ]) expect(NOT_BRAND.test(url), url).toBe(false);
  });
});
