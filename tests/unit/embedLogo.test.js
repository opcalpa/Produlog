import { describe, it, expect, afterEach, vi } from 'vitest';
import { embedLogo } from '../../functions/api/capture-site';

// 🔑 VARFÖR DET HÄR TESTET FINNS
//
// `embedLogo` hade fyra `return null` som såg IDENTISKA ut för anroparen:
// icke-ok svar · fel content-type · över taket · kastat fel. Resultatet mättes
// 2026-09-04 mot prod: stutterheim.com svarade `logoFrom: 'named'` med tom
// logotyp — svaret påstod att loggan hittades samtidigt som fältet var tomt,
// och ingen kunde säga vilken av de fyra grenarna som fyrat.
//
// Tredje gången samma defektklass på ett dygn (efter `adoptSiteLogo` på
// morgonen och `learn:none` på eftermiddagen). Testet är vakten: fyra fejkade
// svar MÅSTE ge fyra SKILDA orsaker. Ett test som bara kollar att dataUrl är
// null hade varit grönt genom hela buggen.

const PNG = 'data:image/png;base64,AAAA';

function fakeFetch({ ok = true, status = 200, type = 'image/png', bytes = 128, throws = null }) {
  return vi.fn(async () => {
    if (throws) throw throws;
    return {
      ok, status,
      headers: { get: (h) => (h.toLowerCase() === 'content-type' ? type : null) },
      arrayBuffer: async () => new ArrayBuffer(bytes),
    };
  });
}

afterEach(() => { vi.unstubAllGlobals(); });

describe('embedLogo skiljer sina utgångar åt', () => {
  it('fyra misslyckanden ger fyra OLIKA orsaker', async () => {
    const url = 'https://butik.se/logo.png';

    vi.stubGlobal('fetch', fakeFetch({ ok: false, status: 403 }));
    const forbidden = await embedLogo(url);

    vi.stubGlobal('fetch', fakeFetch({ type: 'text/html' }));
    const notImage = await embedLogo(url);

    vi.stubGlobal('fetch', fakeFetch({ bytes: 400 * 1024 }));
    const tooBig = await embedLogo(url);

    vi.stubGlobal('fetch', fakeFetch({ throws: new TypeError('network') }));
    const threw = await embedLogo(url);

    for (const r of [forbidden, notImage, tooBig, threw]) expect(r.dataUrl).toBe(null);

    const reasons = [forbidden.reason, notImage.reason, tooBig.reason, threw.reason];
    expect(new Set(reasons).size).toBe(4);        // ← hela poängen med kortet
    expect(forbidden.reason).toBe('http403');
    expect(notImage.reason).toBe('not-an-image:text/html');
    expect(threw.reason).toBe('threw:typeerror');
  });

  it('säger HUR stor loggan var — siffran avgör om omskalning är värd att bygga', async () => {
    vi.stubGlobal('fetch', fakeFetch({ bytes: 412 * 1024 }));
    const r = await embedLogo('https://butik.se/logo.png');
    expect(r.reason).toBe('too-big:412kb');
  });

  it('ett tomt svar är inte samma sak som ett för stort', async () => {
    vi.stubGlobal('fetch', fakeFetch({ bytes: 0 }));
    expect((await embedLogo('https://butik.se/logo.png')).reason).toBe('empty');
  });

  it('lyckad hämtning ger dataUrl och orsaken ok', async () => {
    vi.stubGlobal('fetch', fakeFetch({ type: 'image/svg+xml', bytes: 64 }));
    const r = await embedLogo('https://butik.se/logo.svg');
    expect(r.reason).toBe('ok');
    expect(r.dataUrl.startsWith('data:image/svg+xml;base64,')).toBe(true);
  });

  it('en färdig data-URL slipper hämtas — men taket gäller den också', async () => {
    expect(await embedLogo(PNG)).toEqual({ dataUrl: PNG, reason: 'ok' });
    const huge = 'data:image/png;base64,' + 'A'.repeat(300 * 1024);
    expect((await embedLogo(huge)).reason).toMatch(/^too-big:\d+kb$/);
  });

  it('ingen logga, trasig adress och fel protokoll är tre skilda besked', async () => {
    expect((await embedLogo('')).reason).toBe('no-logo');
    expect((await embedLogo('inte en url')).reason).toBe('bad-url');
    expect((await embedLogo('ftp://butik.se/logo.png')).reason).toBe('bad-protocol');
  });

  it('saneringen släpper inte igenom en främmande servers content-type rakt av', async () => {
    vi.stubGlobal('fetch', fakeFetch({ type: 'image/<script>alert(1)</script>' }));
    const r = await embedLogo('https://butik.se/logo.png');
    // Content-type börjar med image/ → den grenen är inte not-an-image, utan
    // hämtningen fortsätter. Testet finns för den ANDRA vägen: att en typ som
    // INTE är en bild aldrig kan bära taggar vidare in i logoFrom.
    expect(r.reason === 'ok' || /^[a-z0-9:/+.-]+$/.test(r.reason)).toBe(true);

    vi.stubGlobal('fetch', fakeFetch({ type: 'text/html<b>x</b>' }));
    expect((await embedLogo('https://butik.se/logo.png')).reason).toBe('not-an-image:text/htmlbx/b');
  });
});
