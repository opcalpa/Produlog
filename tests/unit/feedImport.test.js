import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';

// Kaskaden "klistra in vilken adress som helst → produkter" är nu EN primitiv
// som fyra ytor delar (gäst-onboarding, inloggad onboarding, Kaisa/paste,
// editorn). Det gör den till precis den sortens kod där ett tyst fel kostar på
// alla fyra ställen samtidigt — och till skillnad från dörrarna själva, som är
// bevisade mot 16 riktiga butiker, är dess värde ORDNINGEN och FALLBACKEN.
// Det är de som testas här: vilken dörr som knackas på först, vad som händer
// när den svarar fel, och att gästgrinden alltid vinner över ett felmeddelande
// (den har ett svar; felet har inget).

const getSession = vi.fn(async () => ({ data: { session: null } }));
vi.mock('../../src/lib/supabase.js', () => ({ supabase: { auth: { getSession } } }));

async function loadModule() {
  vi.resetModules();
  return import('../../src/lib/feedImport.js');
}

/** Vilken edge-funktion ett anrop gick till: 'ingest-feed' | 'ingest-store'. */
const fnOf = (call) => String(call[0]).split('/functions/v1/')[1];

/** Ett riktigt formad — om än kort — Shopify-svar från `ingest-store`. */
const STORE_OK = {
  platform: 'shopify',
  origin: 'https://minbutik.se',
  currency: 'SEK',
  count: 1,
  total: 42,
  shopName: 'Min Butik',
  items: [{
    title: 'Ullkofta',
    handle: 'ullkofta',
    vendor: 'Nordbrenn',
    body_html: '<p>Mjuk</p>',
    images: [{ src: 'https://minbutik.se/1.jpg' }],
    variants: [{ sku: 'NB-1', price: '1290.00', available: true }],
  }],
};

const FEED_XML = `<?xml version="1.0"?>
<rss xmlns:g="http://base.google.com/ns/1.0"><channel>
  <item><g:id>A-1</g:id><g:title>Ullkofta</g:title><g:price>1290.00 SEK</g:price>
    <g:image_link>https://minbutik.se/1.jpg</g:image_link><g:brand>Nordbrenn</g:brand></item>
</channel></rss>`;

/**
 * Programmera svaren per edge-funktion. Värdet är antingen ett Response-lik
 * objekt eller 'throw' (nätverket är nere).
 */
function mockDoors({ feed, store }) {
  const fetchMock = vi.fn(async (url) => {
    const which = String(url).includes('ingest-feed') ? feed : store;
    if (which === 'throw') throw new Error('offline');
    return {
      ok: which.status ? which.status < 400 : true,
      status: which.status || 200,
      json: async () => which.body,
    };
  });
  globalThis.fetch = fetchMock;
  return fetchMock;
}

const FEED_OK = { body: { text: FEED_XML, bytes: FEED_XML.length } };
const FEED_NOT_A_FEED = { status: 422, body: { error: 'Det där ser ut som en webbsida, inte en feed.' } };
const STORE_OK_RES = { body: STORE_OK };
const STORE_NO_PRODUCTS = { status: 422, body: { error: 'Vi nådde butiken men hittade inga produkter.' } };
const GUEST_GATE = { status: 429, body: { signup: true, error: 'Du har testat klart för i dag.' } };

beforeEach(() => { getSession.mockClear(); });
afterEach(() => { delete globalThis.fetch; });

describe('looksLikeFeedUrl — vilken dörr som är trolig', () => {
  it('känner igen en feed på filändelse eller känd sökväg', async () => {
    const { looksLikeFeedUrl } = await loadModule();
    for (const url of [
      'https://shop.se/feed.xml',
      'https://shop.se/products.tsv',
      'https://shop.se/export.csv?token=abc',
      'https://shop.se/merchant/items.txt',
      'https://shop.se/feed/google',
      'https://shop.se/google-feed',
      'https://shop.se/product_feed?id=1',
    ]) expect(looksLikeFeedUrl(url), url).toBe(true);
  });

  it('behandlar en vanlig butiksadress som butik', async () => {
    const { looksLikeFeedUrl } = await loadModule();
    for (const url of [
      'allbirds.com',
      'https://www.gymshark.com',
      'https://minbutik.se/collections/all',
      // .xml måste ligga i SÖKVÄGEN, inte var som helst i strängen
      'https://minbutik.se/xmlrpc',
      '',
      null,
    ]) expect(looksLikeFeedUrl(url), String(url)).toBe(false);
  });
});

describe('importProductsFromUrl — rätt dörr först', () => {
  it('butiksadress → butiksdörren, och feed-dörren rörs aldrig när den svarar', async () => {
    const fetchMock = mockDoors({ feed: FEED_OK, store: STORE_OK_RES });
    const { importProductsFromUrl } = await loadModule();

    const out = await importProductsFromUrl('minbutik.se');

    expect(fetchMock.mock.calls.map(fnOf)).toEqual(['ingest-store']);
    expect(out.rows).toHaveLength(1);
    expect(out.shopName).toBe('Min Butik');
    expect(out.total).toBe(42);
    // Valutan följer med från butikens meta.json — "1290 kr" på en svensk
    // butik är rätt av en slump, på en amerikansk är det en pinsamhet.
    expect(out.rows[0].cells.join(' ')).toContain('SEK');
  });

  it('feed-adress → feed-dörren först', async () => {
    const fetchMock = mockDoors({ feed: FEED_OK, store: STORE_OK_RES });
    const { importProductsFromUrl } = await loadModule();

    const out = await importProductsFromUrl('https://shop.se/feed.xml');

    expect(fetchMock.mock.calls.map(fnOf)).toEqual(['ingest-feed']);
    expect(out.rows).toHaveLength(1);
  });

  it('gissade fel: butiksdörren faller → feed-dörren räddar', async () => {
    const fetchMock = mockDoors({ feed: FEED_OK, store: STORE_NO_PRODUCTS });
    const { importProductsFromUrl } = await loadModule();

    const out = await importProductsFromUrl('https://shop.se/produkter');

    expect(fetchMock.mock.calls.map(fnOf)).toEqual(['ingest-store', 'ingest-feed']);
    expect(out.error).toBeUndefined();
    expect(out.rows).toHaveLength(1);
  });

  it('gissade fel åt andra hållet: feed-dörren faller → butiksdörren räddar', async () => {
    const fetchMock = mockDoors({ feed: FEED_NOT_A_FEED, store: STORE_OK_RES });
    const { importProductsFromUrl } = await loadModule();

    const out = await importProductsFromUrl('https://shop.se/feed/');

    expect(fetchMock.mock.calls.map(fnOf)).toEqual(['ingest-feed', 'ingest-store']);
    expect(out.rows).toHaveLength(1);
  });

  it('båda faller → FÖRSTA dörrens besked, inte den andras', async () => {
    mockDoors({ feed: FEED_NOT_A_FEED, store: STORE_NO_PRODUCTS });
    const { importProductsFromUrl } = await loadModule();

    const out = await importProductsFromUrl('minbutik.se');

    // Vi gissade "butik", så butikens förklaring är den som hjälper.
    expect(out.error).toBe(STORE_NO_PRODUCTS.body.error);
  });

  it('gästgrinden i första dörren stoppar kaskaden — knacka inte på nästa', async () => {
    const fetchMock = mockDoors({ feed: FEED_OK, store: GUEST_GATE });
    const { importProductsFromUrl } = await loadModule();

    const out = await importProductsFromUrl('minbutik.se');

    expect(out.needsSignup).toBe(true);
    // Andra dörren har ett eget tak. Att prova den här hade dels ätit det,
    // dels gett en gäst produkter EFTER att taket sagt stopp.
    expect(fetchMock.mock.calls.map(fnOf)).toEqual(['ingest-store']);
  });

  it('gästgrinden i ANDRA dörren vinner över första dörrens felmeddelande', async () => {
    mockDoors({ feed: GUEST_GATE, store: STORE_NO_PRODUCTS });
    const { importProductsFromUrl } = await loadModule();

    const out = await importProductsFromUrl('minbutik.se');

    // "Skapa konto" är ett svar användaren kan agera på; "hittade inga
    // produkter" är en återvändsgränd. Grinden ska synas.
    expect(out.needsSignup).toBe(true);
  });

  it('tom adress frågar efter en, utan att röra servern', async () => {
    const fetchMock = mockDoors({ feed: FEED_OK, store: STORE_OK_RES });
    const { importProductsFromUrl } = await loadModule();

    expect((await importProductsFromUrl('   ')).error).toBeTruthy();
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe('importProductsForReview — samma kaskad, kolumndoktorns form', () => {
  it('butiksdörren ger ett förslag per kolumn', async () => {
    mockDoors({ feed: FEED_OK, store: STORE_OK_RES });
    const { importProductsForReview } = await loadModule();

    const out = await importProductsForReview('minbutik.se');

    expect(out.suggestions).toHaveLength(out.headers.length);
    const byName = Object.fromEntries(out.headers.map((h, i) => [h.name, out.suggestions[i]]));
    expect(byName['Pris'].type).toBe('price');
    expect(byName['Bild'].type).toBe('image-library');
    expect(byName['Bild'].imageRole).toBeTruthy();
  });

  it('feed-dörren ger sina egna förslag', async () => {
    mockDoors({ feed: FEED_OK, store: STORE_NO_PRODUCTS });
    const { importProductsForReview } = await loadModule();

    const out = await importProductsForReview('https://shop.se/feed.xml');
    expect(out.suggestions).toHaveLength(out.headers.length);
  });
});

describe('suggestionsFromTypedHeaders', () => {
  it('bär över allt kolumndoktorn läser — inte bara typen', async () => {
    const { suggestionsFromTypedHeaders } = await loadModule();

    const out = suggestionsFromTypedHeaders([
      { name: 'Bild', type: 'image-library', imageRole: 'main' },
      { name: 'Kategori 1', type: 'category', categoryLevel: 1 },
      { name: 'Pris', type: 'price', currency: 'SEK' },
      { name: 'Tillbehör till', type: 'text', role: 'accessory-link' },
      { name: 'Beskrivning', type: 'text' },
    ]);

    expect(out[0]).toMatchObject({ type: 'image-library', imageRole: 'main' });
    expect(out[1]).toMatchObject({ type: 'category', categoryLevel: 1 });
    expect(out[2]).toMatchObject({ type: 'price', currency: 'SEK' });
    expect(out[3]).toMatchObject({ role: 'accessory-link' });
    // Tappade fält blir en tyst nedgradering i doktorn: en bildkolumn utan
    // roll landar som "main" igen och en prisvaluta försvinner.
    expect(out[4].imageRole).toBeUndefined();
    expect(out[4].currency).toBeUndefined();
    // Typen kommer ur butikens eget schema, inte ur en gissning på namnet.
    expect(out.every((s) => s.confidence === 'high')).toBe(true);
  });

  it('tål tomt och trasigt utan att kasta', async () => {
    const { suggestionsFromTypedHeaders } = await loadModule();
    expect(suggestionsFromTypedHeaders()).toEqual([]);
    expect(suggestionsFromTypedHeaders([null])).toEqual([{ type: 'text', confidence: 'high', reason: 'Hämtad från din butik' }]);
  });
});

describe('brandFromTable', () => {
  it('vanligaste varumärket vinner — inte det första', async () => {
    const { brandFromTable } = await loadModule();
    const headers = [{ name: 'Produktnamn' }, { name: 'Varumärke' }];
    const rows = [
      { cells: ['A', 'Underleverantör'] },
      { cells: ['B', 'Nordbrenn'] },
      { cells: ['C', 'Nordbrenn'] },
      { cells: ['D', ''] },
    ];
    expect(brandFromTable(headers, rows)).toBe('Nordbrenn');
  });

  it('utan varumärkeskolumn: tomt, aldrig en gissning', async () => {
    const { brandFromTable } = await loadModule();
    expect(brandFromTable([{ name: 'Produktnamn' }], [{ cells: ['A'] }])).toBe('');
  });
});

describe('butiksdörrens orsakskod och telemetri (kort ingest-store-shell-honest-answer, ingest-telemetry-host-on-failure)', () => {
  it('serverns orsakskod följer med felet hela vägen ut', async () => {
    mockDoors({
      feed: FEED_NOT_A_FEED,
      store: { status: 422, body: { error: 'Your shop builds its pages in the browser…', reason: 'client-rendered' } },
    });
    const { importProductsFromUrl } = await loadModule();
    const out = await importProductsFromUrl('vanbruun.com');
    expect(out.reason).toBe('client-rendered');
  });

  it('importErrorText översätter känd kod och faller tillbaka på serverns text', async () => {
    const { importErrorText } = await loadModule();
    const t = (k) => `[${k}]`;
    expect(importErrorText({ error: 'x', reason: 'client-rendered' }, t)).toBe('[importWhyClientRendered]');
    expect(importErrorText({ error: 'x', reason: 'blocked' }, t)).toBe('[importWhyBlocked]');
    expect(importErrorText({ error: 'serverns rad', reason: 'okänd' }, t)).toBe('serverns rad');
    expect(importErrorText({ error: 'serverns rad' }, t)).toBe('serverns rad');
  });

  it('gästtaket (429) blir en egen orsak som ytan översätter, inte serverns engelska (kort guest-quota-message-language)', async () => {
    mockDoors({
      feed: FEED_NOT_A_FEED,
      store: { status: 429, body: { error: 'You have tried a few shops already. Create a free account to keep importing.', guest: true, signup: true } },
    });
    const { importProductsFromUrl, importErrorText } = await loadModule();
    const out = await importProductsFromUrl('vanbruun.com');
    expect(out.needsSignup).toBe(true);
    expect(out.reason).toBe('guest-quota');
    expect(importErrorText(out, (k) => `[${k}]`)).toBe('[importWhyGuestQuota]');
  });

  it('hostFromInput läser värdnamnet ur det som klistrades in, med eller utan schema', async () => {
    const { hostFromInput } = await loadModule();
    expect(hostFromInput('https://vanbruun.com/sv-se/vigselringar')).toBe('vanbruun.com');
    expect(hostFromInput('vanbruun.com')).toBe('vanbruun.com');
    expect(hostFromInput('  ')).toBe(null);
    expect(hostFromInput('http://[::1')).toBe(null);
  });

  it('en MISSLYCKAD import loggas med butikens värdnamn, inte null', async () => {
    mockDoors({ feed: FEED_NOT_A_FEED, store: STORE_NO_PRODUCTS });
    const captured = [];
    globalThis.window = { posthog: { capture: (ev, props) => captured.push({ ev, props }) } };
    try {
      const { importProductsFromUrl } = await loadModule();
      await importProductsFromUrl('https://vanbruun.com/');
    } finally {
      delete globalThis.window;
    }
    const ev = captured.find((c) => c.ev === 'guest_import');
    expect(ev, 'guest_import ska skickas även vid fel').toBeTruthy();
    expect(ev.props.ok).toBe(false);
    expect(ev.props.host).toBe('vanbruun.com');
  });
});

describe('golvet: listingAsTable (kort ingest-brand-book-floor)', () => {
  const LISTING = {
    chapter: 'Alla Förlovningsringar', from: 'nav', url: 'https://vanbruun.com/sv-se/f%C3%B6rlovningsringar', total: 60, images: 'upgraded:0',
    products: ['Celeste', 'Celine', 'Angelica'].map((n) => ({
      '@type': 'Product', name: n, image: [`https://vanbruun.com/__media-service/img/product/1600/${n.toLowerCase()}-wg.jpg`],
      url: `https://vanbruun.com/sv-se/${n.toLowerCase()}`, offers: { price: '9900', priceCurrency: 'SEK' }, category: 'Alla Förlovningsringar',
    })),
  };

  it('kort → samma färdigtypade tabell som butiksdörren, med kapitlet i kvittot', async () => {
    const { listingAsTable } = await loadModule();
    const t = listingAsTable(LISTING, 'https://vanbruun.com/sv-se/');
    expect(t.rows).toHaveLength(3);
    expect(t.platform).toBe('listing');
    expect(t.origin).toBe('https://vanbruun.com');
    expect(t.listing).toMatchObject({ chapter: 'Alla Förlovningsringar', from: 'nav', count: 3, total: 60 });
    const names = t.headers.map((h) => h.name);
    for (const col of ['Produktnamn', 'Pris', 'Bild']) expect(names).toContain(col);
    const iImg = names.indexOf('Bild');
    expect(String((t.rows[0].cells || t.rows[0])[iImg])).toContain('/1600/');
  });

  it('färre än tre produkter är inget golv: felraden är ärligare', async () => {
    const { listingAsTable } = await loadModule();
    expect(listingAsTable({ ...LISTING, products: LISTING.products.slice(0, 2) }, 'https://vanbruun.com')).toBe(null);
    expect(listingAsTable(null, 'https://vanbruun.com')).toBe(null);
  });
});

describe('golvets butiksnamn (Goatlane-läckan, Calle 2026-11-03)', () => {
  const products = ['A', 'B', 'C'].map((n) => ({ '@type': 'Product', name: n, image: [`https://v.com/${n}.jpg`], offers: { price: '1', priceCurrency: 'SEK' } }));

  it('sajtens eget namn vinner', async () => {
    const { listingAsTable } = await loadModule();
    expect(listingAsTable({ products, siteName: 'Vanbruun', url: 'https://vanbruun.com/sv-se/x' }, 'https://vanbruun.com').shopName).toBe('Vanbruun');
  });

  it('utan sajtnamn: värdnamnet, aldrig tomt (då ärvde omslaget förra butikens namn)', async () => {
    const { listingAsTable } = await loadModule();
    expect(listingAsTable({ products, url: 'https://www.bellroy.com/all' }, 'https://bellroy.com').shopName).toBe('Bellroy');
  });
});
