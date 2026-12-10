import { readFileSync } from 'node:fs';
import { describe, it, expect } from 'vitest';
import {
  storeOriginFromUrl, parseSitemap, pickProductSitemaps, pickProductUrls,
  extractJsonLdProducts, looksLikeShopifyPayload, looksLikeWooPayload, dedupeLocales,
  sitemapsFromRobots, productLinksFromHtml, pageFallbacks, detectStoreEngine,
} from '../../supabase/functions/_shared/storeCrawl.js';
import {
  storeItemsToRecords, storeToTable, stripHtml,
  flattenProductGroup, isPlaceholderImage, looksLikeSku, dropSharedPlaceholders,
} from '../../src/agent/sourceAdapters/storeProducts';
import { typeTable, buildCatalogPlan } from '../../src/agent/buildCatalogPlan';
import { applyKnownTypes } from '../../src/agent/sourceAdapters/googleFeed';
import { isKeyCatalogColumn, nameColumnIndex } from '../../src/utils/cardColumns';

// 🔑 FIXTURERNA ÄR RIKTIGA SVAR FRÅN RIKTIGA BUTIKER, hämtade 2026-08-25:
// allbirds.com/products.json (Shopify) och en produktsida från nudiejeans.com
// (Centra, JSON-LD) med sin äkta sitemap. Lärdomen som kostade den här veckan
// var att en handskriven fixtur bara bekräftar mina egna antaganden — feedens
// `Produktlänk` typades som bild och 35 gröna test missade det, för att mina
// testfeedar saknade <link>. Samma misstag ska inte göras om här.

const fx = (n) => readFileSync(new URL(`../fixtures/store/${n}`, import.meta.url), 'utf8');
const shopify = JSON.parse(fx('shopify-products.json'));
const centraPage = fx('centra-product-page.html');
const centraIndex = fx('centra-sitemap-index.xml');
const woo = JSON.parse(fx('woo-products.json'));
const magentoPage = fx('magento-productgroup-page.html');

describe('storeOriginFromUrl', () => {
  it('tar emot det en människa faktiskt klistrar in', () => {
    expect(storeOriginFromUrl('minbutik.se')).toBe('https://minbutik.se');
    expect(storeOriginFromUrl('https://www.minbutik.se/collections/all?x=1')).toBe('https://www.minbutik.se');
    // http uppgraderas hellre än nekas — ingen butik saknar https 2026.
    expect(storeOriginFromUrl('http://minbutik.se')).toBe('https://minbutik.se');
  });

  it('nekar allt inåtpekande — samma SSRF-grind som feeden', () => {
    for (const bad of ['localhost', 'http://127.0.0.1', '169.254.169.254', 'db.internal', 'file:///etc/passwd', '']) {
      expect(storeOriginFromUrl(bad), bad).toBeNull();
    }
  });
});

describe('Shopify-dörren (allbirds.com, riktigt svar)', () => {
  it('känns igen som Shopify', () => {
    expect(looksLikeShopifyPayload(shopify)).toBe(true);
    expect(looksLikeShopifyPayload({ products: [] })).toBe(false);
    expect(looksLikeWooPayload(shopify)).toBe(false);
  });

  it('ger namn, pris, SKU, beskrivning OCH flera bilder', () => {
    const [r] = storeItemsToRecords(shopify.products, 'shopify', 'https://www.allbirds.com');
    expect(r['Produktnamn']).toContain('Dasher');
    expect(r['SKU']).toBe('A12464W050');
    expect(r['Pris']).toBe('140.00'); // utan meta.json: bara talet, ingen gissad valuta
    expect(r['Varumärke']).toBe('Allbirds');
    expect(r['Bild']).toMatch(/^https:\/\/cdn\.shopify\.com\//);
    expect(r['Fler bilder'].split(', ').length).toBeGreaterThan(0);
    expect(r['Produktlänk']).toBe('https://www.allbirds.com/products/' + shopify.products[0].handle);
    // body_html är HTML — hade den gått in rå hade katalogen visat <p>-taggar.
    expect(r['Beskrivning']).not.toMatch(/<[a-z]/i);
    expect(r['Beskrivning'].length).toBeGreaterThan(20);
  });

  it('🔑 väver in butikens valuta — products.json bär ingen', () => {
    // Utan detta renderades allbirds (USD) som "140 kr" i katalogen.
    const [r] = storeItemsToRecords(shopify.products, 'shopify', 'https://x.se', { currency: 'USD' });
    expect(r['Pris']).toBe('140.00 USD');
    // Och saknas valutan gissar vi ALDRIG — ett blott tal är ärligare.
    const [noCur] = storeItemsToRecords(shopify.products, 'shopify', 'https://x.se');
    expect(noCur['Pris']).toBe('140.00');
  });

  it('gör product_type till en kategorinivå', () => {
    const [r] = storeItemsToRecords(shopify.products, 'shopify', 'https://x.se');
    expect(r['Kategori 1']).toBe('Shoes');
  });
});

describe('JSON-LD-dörren (nudiejeans.com, riktig produktsida)', () => {
  const products = extractJsonLdProducts(centraPage);

  it('hittar Product-noden bland sidans alla ld+json-block', () => {
    expect(products.length).toBeGreaterThan(0);
    expect(products[0].name).toBe('Ada Workwear Jacket Ivory');
  });

  it('ger exakt de fält en katalog behöver', () => {
    const [r] = storeItemsToRecords(products, 'jsonld');
    expect(r['Produktnamn']).toBe('Ada Workwear Jacket Ivory');
    expect(r['SKU']).toBe('160974');
    expect(r['Varumärke']).toBe('Nudie Jeans');
    expect(r['Pris']).toBe('1800 SEK'); // valutan följer med → pris-typningen läser den
    expect(r['Bild']).toMatch(/^https:\/\//);
    expect(r['Beskrivning']).toMatch(/denim/i);
  });

  it('struntar i block som inte går att parsa i stället för att tappa sidan', () => {
    const broken = '<script type="application/ld+json">{ trasigt </script>' + centraPage;
    expect(extractJsonLdProducts(broken).length).toBe(products.length);
  });

  it('hittar produkten även när den ligger i @graph eller mainEntity', () => {
    const g = '<script type="application/ld+json">' + JSON.stringify({ '@graph': [{ '@type': 'WebSite' }, { '@type': 'Product', name: 'X' }] }) + '</script>';
    expect(extractJsonLdProducts(g).map((p) => p.name)).toEqual(['X']);
    const m = '<script type="application/ld+json">' + JSON.stringify({ '@type': 'ItemPage', mainEntity: { '@type': 'Product', name: 'Y' } }) + '</script>';
    expect(extractJsonLdProducts(m).map((p) => p.name)).toEqual(['Y']);
  });
});

describe('Magento/ProductGroup (byredo.com, riktig produktsida)', () => {
  // 🔑 MÄTT 2026-08-26, och det sänkte kortets egen premiss. Kortet
  // `ingest-magento-placeholder-and-sku-names` antog att Magento fyllde
  // JSON-LD `image` med en PLATSHÅLLARE och `name` med ett artikelnummer.
  // Körning av hela dörr 3 mot byredo.com visade något annat och värre:
  // 13 av 14 parfymsidor är `ProductGroup`, vars gruppnod saknar bild OCH
  // pris helt — allt ligger i `hasVariant`, som vi aldrig klev ner i.
  // Katalogen fick alltså tomma kort, inte falska bilder.
  const products = extractJsonLdProducts(magentoPage);

  it('sidan ger en ProductGroup vars gruppnod saknar bild och pris', () => {
    expect(products).toHaveLength(1);
    const g = products[0];
    expect(g['@type']).toBe('ProductGroup');
    expect(g.name).toBe("Bal d'Afrique");
    // Detta ÄR buggen, ordagrant ur butikens eget svar:
    expect(g.image).toBeUndefined();
    expect(g.offers).toBeUndefined();
    expect(g.sku).toBeUndefined();
    // …medan varianterna har allt.
    expect(g.hasVariant.length).toBeGreaterThan(1);
    expect(g.hasVariant[0].image).toMatch(/^https:\/\//);
  });

  it('🔑 varianten fyller luckorna — gruppen behåller sitt eget namn', () => {
    const flat = flattenProductGroup(products[0]);
    expect(flat.name).toBe("Bal d'Afrique"); // INTE "Bal d'Afrique 100 ml"
    expect(Array.isArray(flat.image)).toBe(true);
    expect(flat.image[0]).toMatch(/^https:\/\//);
    expect(flat.sku).toBeTruthy();
    const offer = Array.isArray(flat.offers) ? flat.offers[0] : flat.offers;
    expect(Number(offer.price)).toBeGreaterThan(0);
    expect(offer.priceCurrency).toBe('USD');
  });

  it('hela vägen: en parfym blir ett komplett kort i stället för ett tomt', () => {
    const [r] = storeItemsToRecords(products, 'jsonld');
    expect(r['Produktnamn']).toBe("Bal d'Afrique");
    expect(r['Bild']).toMatch(/^https:\/\//);
    expect(r['Pris']).toMatch(/^\d+(\.\d+)? USD$/);
    expect(r['SKU']).toBeTruthy();
    // Flera storlekar → flera vinklar, precis vad "Fler bilder" är till för.
    expect(r['Fler bilder'].length).toBeGreaterThan(0);
    expect(r['Beskrivning']).toMatch(/Africa/i);
  });

  it('en vanlig Product utan hasVariant rörs inte', () => {
    const plain = { '@type': 'Product', name: 'X', image: 'https://x.se/a.jpg', sku: 'A1' };
    expect(flattenProductGroup(plain)).toBe(plain);
  });

  it('sidans egna reserver läses: og:image, og:title, h1', () => {
    const fb = pageFallbacks(magentoPage);
    expect(fb.ogImage).toMatch(/^https:\/\//);
    expect(fb.ogTitle).toMatch(/Bal d/);
    // Helparen EXTRAHERAR, den avkodar inte — entiteterna hör till
    // normaliseringen (stripHtml), precis som för JSON-LD-fälten. Att avkoda
    // på två ställen är hur de börjar avvika.
    expect(fb.h1).toBe('Bal d&#x27;Afrique');
    expect(stripHtml(fb.h1)).toBe("Bal d'Afrique");
    expect(pageFallbacks('').ogImage).toBe('');
  });

  it('motorn etiketteras magento — men dörren förblir jsonld', () => {
    // 🔑 Byredo kör HEADLESS Magento: Next.js-front, noll klassiska markörer.
    // Bara media-sökvägen avslöjar backenden. En sökning på "mage/" hade gett
    // 19 träffar på den här sidan — alla i ordet "i·mage/".
    expect(magentoPage).not.toMatch(/Magento_|\/static\/version\d+\//);
    expect(detectStoreEngine(magentoPage, null)).toBe('magento');
    expect(detectStoreEngine('<html><script src="https://cdn.shopify.com/x.js"></script>', null)).toBe('shopify');
    expect(detectStoreEngine('<html>inget</html>', null)).toBe('');
    expect(detectStoreEngine('<img src="https://x.se/cdn-cgi/image/format=auto/a.jpg">', null)).toBe('');
    // 🔑 Motorn får ALDRIG hamna i `platform` — den styr normaliseraren.
    const [r] = storeItemsToRecords(products, 'magento');
    expect(r['Produktnamn']).toBe("Bal d'Afrique"); // föll till jsonld-grenen
  });
});

describe('platshållarbilder och SKU-namn', () => {
  it('känner igen butikens "ingen bild"-fil på namnet', () => {
    for (const u of [
      'https://x.se/media/catalog/product/placeholder/default/img.jpg',
      'https://x.se/media/catalog/product/cache/a/no_selection.jpg',
      'https://x.se/img/default-product.png',
      'https://x.se/assets/no-image.svg',
    ]) expect(isPlaceholderImage(u), u).toBe(true);
    // En riktig produktbild får aldrig kastas.
    expect(isPlaceholderImage('https://x.se/media/catalog/product/b/y/byr_edp_50ml.jpg')).toBe(false);
    expect(isPlaceholderImage('')).toBe(false);
  });

  it('platshållare blir TOM cell, inte en falsk bild', () => {
    const items = [{ '@type': 'Product', name: 'Vas', image: 'https://x.se/catalog/placeholder/default/x.jpg' }];
    const [r] = storeItemsToRecords(items, 'jsonld');
    expect(r['Bild']).toBeUndefined();
    expect(r['Produktnamn']).toBe('Vas');
  });

  it('og:image räddar bilden när JSON-LD:n är tom — men konkurrerar aldrig', () => {
    const withOg = [{ '@type': 'Product', name: 'Vas', __page: { ogImage: 'https://x.se/og.jpg' } }];
    expect(storeItemsToRecords(withOg, 'jsonld')[0]['Bild']).toBe('https://x.se/og.jpg');
    // Finns en riktig JSON-LD-bild vinner den.
    const both = [{ '@type': 'Product', name: 'Vas', image: 'https://x.se/ld.jpg', __page: { ogImage: 'https://x.se/og.jpg' } }];
    expect(storeItemsToRecords(both, 'jsonld')[0]['Bild']).toBe('https://x.se/ld.jpg');
  });

  it('ett artikelnummer som namn ersätts av sidans h1', () => {
    expect(looksLikeSku('0065247009')).toBe(true);
    expect(looksLikeSku('LYK-101')).toBe(false); // bokstäver → kan vara ett modellnamn
    expect(looksLikeSku('AB-12', 'ab-12')).toBe(true); // identiskt med SKU
    expect(looksLikeSku('Bal d\'Afrique')).toBe(false);
    const items = [{ '@type': 'Product', name: '0065247009', sku: '0065247009', __page: { h1: 'Mojave Ghost', ogTitle: 'Mojave Ghost EDP 50 ml | Byredo' } }];
    expect(storeItemsToRecords(items, 'jsonld')[0]['Produktnamn']).toBe('Mojave Ghost');
  });

  it('🔑 samma bild på ≥40 % av produkterna ÄR en platshållare, vad den än heter', () => {
    const rows = Array.from({ length: 10 }, (_, i) => ({ 'Produktnamn': `P${i}`, 'Bild': i < 6 ? 'https://x.se/generic.jpg' : `https://x.se/p${i}.jpg` }));
    const out = dropSharedPlaceholders(rows);
    expect(out.slice(0, 6).every((r) => !r['Bild'])).toBe(true);
    expect(out[9]['Bild']).toBe('https://x.se/p9.jpg');
  });

  it('…men en riktig bild på plats två flyttar upp i stället för att tappas', () => {
    const rows = Array.from({ length: 10 }, (_, i) => ({
      'Produktnamn': `P${i}`,
      'Bild': i < 6 ? 'https://x.se/generic.jpg' : `https://x.se/p${i}.jpg`,
      'Fler bilder': i < 6 ? `https://x.se/real${i}.jpg` : '',
    }));
    expect(dropSharedPlaceholders(rows)[0]['Bild']).toBe('https://x.se/real0.jpg');
  });

  it('🔑 frekvensregeln kräver ett urval — 2 av 3 är en tillfällighet', () => {
    // Utan golvet raderade regeln båda bilderna för en liten butik som
    // återanvänder samma miljöbild. Fem rader som golv.
    const tiny = [
      { 'Produktnamn': 'A', 'Bild': 'https://x.se/same.jpg' },
      { 'Produktnamn': 'B', 'Bild': 'https://x.se/same.jpg' },
      { 'Produktnamn': 'C', 'Bild': 'https://x.se/c.jpg' },
    ];
    expect(dropSharedPlaceholders(tiny)[0]['Bild']).toBe('https://x.se/same.jpg');
  });
});

describe('WooCommerce-dörren (nopong.com, riktigt Store API-svar)', () => {
  // Kortet integrations-woo-unverified: dörren var byggd på dokumentationen och
  // hade ALDRIG setts svara från en riktig butik. Nu har den det, och varje
  // antagande nedan är mätt i stället för läst.
  it('känns igen som Woo och inte som något annat', () => {
    expect(looksLikeWooPayload(woo)).toBe(true);
    expect(looksLikeShopifyPayload(woo)).toBe(false);
    // 🔑 Och det omvända fallet, mätt i prod: landyachtz.com svarar 200 på
    // Store API:t med en kropp på TRE BYTES — bara en UTF-8 BOM, ingen JSON.
    // "200 OK" får aldrig betyda "lita på innehållet"; kaskaden ska falla
    // vidare till nästa dörr, vilket den gjorde (24 produkter via JSON-LD).
    expect(looksLikeWooPayload(null)).toBe(false);
    expect(looksLikeWooPayload([])).toBe(false);
    expect(looksLikeWooPayload([{ name: 'x' }])).toBe(false); // saknar prices/permalink
  });

  it('räknar om minor-unit-priser och bär butikens valuta', () => {
    const [r] = storeItemsToRecords(woo, 'woocommerce');
    // prices.price = "895" med currency_minor_unit 2 → 8.95, inte 895.
    expect(r['Pris']).toBe('8.95 AUD');
    expect(r['Produktnamn']).toBe('Spearmint Breeze Original 35g');
    expect(r['SKU']).toBe('AU-B-SB-NPO-35');
    expect(r['Lagerstatus']).toBe('in stock');
    expect(r['Kategori 1']).toBe('35g Tins');
    expect(r['Bild']).toMatch(/^https:\/\//);
    // Ordinarie pris = samma som priset här → ska INTE bli en egen kolumn,
    // annars visar katalogen ett meningslöst överstruket pris.
    expect(r['Ordinarie pris']).toBeUndefined();
  });

  it('landar i samma kolumner som Shopify och feeden', () => {
    const typed = typeTable(storeToTable(woo, 'woocommerce'));
    const headers = applyKnownTypes(typed.headers);
    expect(headers.find((h) => h.name === 'Pris')?.type).toBe('price');
    expect(headers.find((h) => h.name === 'Pris')?.currency).toBe('AUD');
    expect(headers.find((h) => h.name === 'Bild')?.type).toBe('image-library');
    expect(headers.find((h) => h.name === 'Produktlänk')?.type).toBe('text');
    expect(headers[nameColumnIndex(headers)].name).toBe('Produktnamn');
  });
});

describe('sitemap (nudiejeans.com, riktig)', () => {
  it('läser ett index och väljer produkt-sitemaparna', () => {
    const { isIndex, urls } = parseSitemap(centraIndex);
    expect(isIndex).toBe(true);
    expect(urls.length).toBeGreaterThan(5);
    const picked = pickProductSitemaps(urls, 3);
    expect(picked.length).toBeLessThanOrEqual(3);
    expect(picked.every((u) => /product/i.test(u))).toBe(true);
  });

  // hay.com 2026-12-10: "item" står inne i ordet "sitemap", så varje sitemap-*.xml
  // räknades som produktsitemap och kategorisidorna i sitemap-content vann.
  it('🔑 "sitemap" i filnamnet gör inte en sitemap till produktsitemap', () => {
    const urls = [
      'https://www.hay.com/sitemaps/sitemap-content.xml',
      'https://www.hay.com/sitemaps/sitemap-products.xml',
      'https://www.hay.com/sitemaps/sitemap-variants.xml',
    ];
    expect(pickProductSitemaps(urls, 3)).toEqual(['https://www.hay.com/sitemaps/sitemap-products.xml']);
  });

  it('🔑 släpper språkdubbletter — annars blir katalogen EN produkt i 24 valutor', () => {
    // Precis vad nudiejeans sitemap innehåller: samma produkt per marknad.
    const urls = [
      'https://x.se/product/ada-jacket',
      'https://x.se/en-AE/product/ada-jacket',
      'https://x.se/en-AR/product/ada-jacket',
      'https://x.se/product/bill-jeans',
      'https://x.se/de-DE/product/bill-jeans',
    ];
    expect(dedupeLocales(urls).sort()).toEqual([
      'https://x.se/product/ada-jacket',
      'https://x.se/product/bill-jeans',
    ]);
    const picked = pickProductUrls(urls, 24);
    expect(picked.urls).toHaveLength(2);
  });

  it('plockar produktsidor och håller taket', () => {
    const many = Array.from({ length: 60 }, (_, i) => `https://x.se/product/p${i}`);
    const picked = pickProductUrls([...many, 'https://x.se/about', 'https://x.se/blog/hej'], 24);
    expect(picked.urls).toHaveLength(24);
    expect(picked.total).toBe(60);
    expect(picked.urls.every((u) => u.includes('/product/'))).toBe(true);
  });

  it('utan produktmönster tas sidorna ändå — hellre några fel än inga', () => {
    const picked = pickProductUrls(['https://x.se/a', 'https://x.se/b'], 24);
    expect(picked.urls).toHaveLength(2);
  });
});

describe('robots.txt + startsideskörd (de två butiker som annars föll)', () => {
  it('läser butikens EGEN sitemap-utpekning', () => {
    // tekla.com har ingen /sitemap.xml men pekar ut sin egen sökväg. Att bara
    // gissa standardsökvägar missade butiker som gör precis rätt.
    const robots = 'User-agent: *\nDisallow: /admin\n\nSitemap: https://x.se/assets/sitemap.xml\nSitemap: https://x.se/sitemap-products.xml\n';
    expect(sitemapsFromRobots(robots)).toEqual([
      'https://x.se/assets/sitemap.xml',
      'https://x.se/sitemap-products.xml',
    ]);
    expect(sitemapsFromRobots('User-agent: *\nDisallow: /')).toEqual([]);
    // Relativa/trasiga rader ignoreras hellre än blir en hämtning som failar.
    expect(sitemapsFromRobots('Sitemap: /sitemap.xml')).toEqual([]);
  });

  it('skördar produktlänkar ur startsidan — men bara butikens egna', () => {
    const html = `
      <a href="/products/vas-svart">Vas</a>
      <a href="/products/vas-svart?variant=2">Vas igen</a>
      <a href="https://x.se/product/skal">Skål</a>
      <a href="https://instagram.com/products/nope">Instagram</a>
      <a href="/about">Om oss</a>
      <a href="mailto:hej@x.se">Mejl</a>`;
    const links = productLinksFromHtml(html, 'https://x.se');
    expect(links.sort()).toEqual(['https://x.se/product/skal', 'https://x.se/products/vas-svart']);
    // Querystring strippas → samma produkt två gånger blir en rad, inte två.
    expect(links).toHaveLength(2);
  });
});

describe('hela vägen: butik → katalog (samma söm som feeden)', () => {
  it('landar i samma kolumner som feeden, med samma typning', () => {
    const table = storeToTable(shopify.products, 'shopify', 'https://www.allbirds.com');
    const typed = typeTable(table);
    const headers = applyKnownTypes(typed.headers);
    const byName = (n) => headers.find((h) => h.name === n);

    // Regressionen från 2026-08-25 måste hålla för den HÄR källan också:
    // en produktsidas URL ser exakt ut som en bild-URL för värdedriven inferens.
    expect(byName('Produktlänk')?.type).toBe('text');
    expect(byName('Bild')?.type).toBe('image-library');
    expect(byName('Fler bilder')?.type).toBe('image-library');
    expect(byName('Pris')?.type).toBe('price');

    // Och namnkolumnen måste väljas IN i katalogen (buggen som gjorde varje
    // kort till "NB-201" — Shopify lägger också SKU först).
    expect(headers.filter(isKeyCatalogColumn).map((h) => h.name)).toContain('Produktnamn');
    expect(headers[nameColumnIndex(headers)].name).toBe('Produktnamn');
  });

  it('🔑 valutan HÄRLEDS UR VÄRDENA — annars är varje butik svensk', () => {
    // extractCurrency läser bara kolumnnamnet, och ingen källa namnger valutan:
    // både en Google-feed och en Shopify-butik heter bara "Pris". Följden var
    // att allbirds (USD) renderades som "140 kr". Gäller feed-vägen lika mycket.
    const usd = typeTable(storeToTable(shopify.products, 'shopify', 'https://x.se', { currency: 'USD' }));
    expect(usd.headers.find((h) => h.name === 'Pris')?.currency).toBe('USD');

    // Nordiska valutor visas som "kr" (befintlig konvention).
    const sek = typeTable(storeToTable(shopify.products, 'shopify', 'https://x.se', { currency: 'SEK' }));
    expect(sek.headers.find((h) => h.name === 'Pris')?.currency).toBe('kr');

    // Utan valuta i värdena står fallbacken kvar — ingen ny gissning.
    const none = typeTable(storeToTable(shopify.products, 'shopify', 'https://x.se'));
    expect(none.headers.find((h) => h.name === 'Pris')?.currency).toBe('kr');
  });

  it('bär genom dirigenten till en riktig plan', () => {
    const table = storeToTable(shopify.products, 'shopify', 'https://www.allbirds.com');
    const typed = typeTable(table);
    const plan = buildCatalogPlan({ headers: applyKnownTypes(typed.headers), rows: typed.rows, vibe: 'skandinaviskt, dämpat' });
    expect(plan.rows.length).toBe(shopify.products.length);
    expect(plan.template).toBeTruthy();
    expect(plan.groupBy.map((g) => g.name)).toContain('Kategori 1');
  });

  it('produkter utan namn tas bort — en namnlös rad är en lucka i katalogen', () => {
    const recs = storeItemsToRecords([{ title: '', variants: [{}], images: [] }, ...shopify.products], 'shopify', 'https://x.se');
    expect(recs.length).toBe(shopify.products.length);
  });
});

describe('stripHtml', () => {
  it('gör Shopify/Woo-HTML till läsbar katalogtext', () => {
    expect(stripHtml('<p>Hej<br>d&aring;</p><ul><li>A</li><li>B</li></ul>')).toBe('Hej då A B');
    expect(stripHtml(null)).toBe('');
    // Skiftläge: &Aring; är Å, inte å. Ett toLowerCase-uppslag gemenade tyst.
    expect(stripHtml('&Aring;ngstr&ouml;m &rsquo;24 &ndash; 100&deg;')).toBe('Ångström ’24 – 100°');
  });
});

// Mätt 2026-12-09 på tonnfurniture.com: Shopifys JSON-LD lägger priset i en LISTA
// under priceSpecification. Katalogen fick inga priser alls.
describe('JSON-LD: priceSpecification som lista', () => {
  it('ger pris och valuta ur ProductGroup → hasVariant → offers.priceSpecification[]', async () => {
    const { storeToTable: toTable } = await import('../../src/agent/sourceAdapters/storeProducts');
    const item = {
      '@type': 'ProductGroup', name: 'Regalende – Weiß 237 cm', url: 'https://de.tonnfurniture.com/products/regalende-weiss-237cm',
      hasVariant: [{
        '@type': 'Product', sku: 'HGV237', image: 'https://cdn.shopify.com/a.jpg',
        offers: { '@type': 'Offer', priceSpecification: [{ '@type': 'UnitPriceSpecification', price: 259, priceCurrency: 'EUR' }] },
      }],
    };
    const { headers, rows } = toTable([item], 'jsonld', 'https://tonnfurniture.com', {});
    const priceCol = headers.findIndex((h) => /pris/i.test(h.name || h));
    expect(priceCol).toBeGreaterThanOrEqual(0);
    const cells = rows[0].cells || rows[0];
    expect(String(cells[priceCol])).toMatch(/259/);
    expect(String(cells[priceCol])).toMatch(/EUR|€/);
  });
});
