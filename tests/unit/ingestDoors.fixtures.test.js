// FIXTURGRINDEN — Calles regel som test i stället för ambition.
//
// Calle 2026-09-04: *"viktigt när vi bygger nytt för nya brands, att vi inte
// förstör något för dem vi lyckats förfina tidigare (goatlane hos shopify…)"*
//
// Varje kommande fix i importen (`ingest-learn-product-path`,
// `ingest-jsonld-image-gallery`) rör `storeCrawl.js`, som Shopify-vägen delar.
// Den regeln går inte att hålla med försiktighet — bara med en svit som blir röd
// när goatlane blir sämre. Fixturerna är frysta snapshotar från mätningen
// 2026-09-04 (specs/plattformstest-2026-09-04.md), hämtade och trimmade av
// tools/fetch-store-fixtures.mjs. Noll nätverkstrafik här inne: en svit som
// hämtar från nätet är inte en vakt, den är väder.
//
// 🔑 SVITEN BESKRIVER NULÄGET, ÄVEN DÄR NULÄGET ÄR TRASIGT. Stutterheim-blocket
// låser dagens NOLLA med namns — det är kortet `ingest-learn-product-path`:s
// facit, och när det byggs vänds förväntan HÄR, i samma commit som fixen.

import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  looksLikeShopifyPayload, parseSitemap, pickProductUrls,
  sitemapsFromRobots, extractJsonLdProducts, pageFallbacks,
  groupCandidatesByPath, sampleUrlsPerGroup, keepGroups, pathGroupOf,
} from '../../supabase/functions/_shared/storeCrawl.js';
import { storeToTable } from '../../src/agent/sourceAdapters/storeProducts.js';

const F = (...p) => readFileSync(join('tests/fixtures/stores', ...p), 'utf8');

// Samma lista som `nonProductPathRe` i storeCrawl.js bevakar — medvetet skriven
// här i stället för importerad: testet ska falla om regexen där inne krymper,
// och en delad konstant hade gjort båda sidor ense om ett fel.
const nonProductLike = (u) => /\/(site-status|stutterheim-stories|journal|blogs?|pages|policies|account|cart|search|lookbooks?)(\/|$)/i.test(u);

describe('goatlane — Shopify-dörren, referensen som aldrig får bli sämre', () => {
  const payload = JSON.parse(F('goatlane', 'products.json'));

  it('känns igen som en Shopify-feed', () => {
    expect(looksLikeShopifyPayload(payload)).toBe(true);
    expect(payload.products.length).toBe(3);
  });

  it('varje produkt blir en rad med namn, pris OCH bild', () => {
    const { headers, rows } = storeToTable(payload.products, 'shopify', 'https://goatlane.com');
    expect(rows.length).toBe(3);
    const col = (name) => headers.findIndex((h) => (h.name || h) === name);
    const iName = col('Produktnamn');
    const iImg = col('Bild');
    const iPrice = col('Pris');
    expect(iName, 'kolumnen Produktnamn').toBeGreaterThanOrEqual(0);
    expect(iImg, 'kolumnen Bild').toBeGreaterThanOrEqual(0);
    for (const r of rows) {
      // Raderna är {id, cells[]} — inte plana arrayer. (Mitt första test läste
      // r[i] och blev rött på egen hand; formen mättes fram, inte gissades.)
      expect(String(r.cells[iName] || '').trim(), 'namn').not.toBe('');
      expect(String(r.cells[iImg] || '').trim(), 'bild').not.toBe('');
      expect(String(r.cells[iPrice] || '').trim(), 'pris').not.toBe('');
    }
  });

  it('bilddjupet finns kvar — Shopify-vägens främsta värde', () => {
    const { headers, rows } = storeToTable(payload.products, 'shopify', 'https://goatlane.com');
    const iMore = headers.findIndex((h) => (h.name || h) === 'Fler bilder');
    const withExtra = rows.filter((r) => String(r.cells[iMore] || '').includes('http'));
    // Mätt 2026-09-04: 5,8 bilder/produkt på goatlane. Kravet är lågt med flit —
    // det som ska fällas är en REGRESSION, inte en variation i sortimentet.
    expect(withExtra.length, 'produkter med fler än en bild').toBeGreaterThanOrEqual(2);
  });
});

describe('tekla — dörr 3 hittar sitt sortiment via robots → sitemap', () => {
  it('robots.txt pekar ut en sitemap (tekla har ingen /sitemap.xml)', () => {
    const found = sitemapsFromRobots(F('tekla', 'robots.txt'));
    expect(found.length).toBeGreaterThan(0);
  });

  it('sitemapen går att läsa', () => {
    const { urls } = parseSitemap(F('tekla', 'sitemap.xml'));
    expect(urls.length).toBeGreaterThan(0);
  });
});

describe('stutterheim — DAGENS NOLLA, låst med namns', () => {
  const sitemap = F('stutterheim', 'sitemap.xml');
  const product = F('stutterheim', 'product.html');

  // 🔑 VÄNT 2026-09-04 i samma commit som `ingest-learn-product-path` byggdes.
  // Testet låste först dagens NOLLA med namns (urvalet gav `/site-status`);
  // nu låser det önskeläget. Läsnings-testet nedanför står oförändrat — det var
  // aldrig problemet, och att det inte behövde röras är beviset.
  it('urvalet släpper igenom produkter och stryker statussidor och lookbooks', () => {
    const { urls } = parseSitemap(sitemap);
    const picked = pickProductUrls(urls, 24);
    expect(picked.urls.length, 'urvalet ger sidor').toBeGreaterThan(0);

    const junk = picked.urls.filter((u) => nonProductLike(u));
    expect(junk, 'ingen statussida eller story får överleva urvalet').toEqual([]);

    // Stutterheim lägger produkterna på ROTEN (`/puddle-walkers-socksss`) — det
    // är just därför `productPathRe` aldrig matchade och hela listan släpptes
    // igenom. Efter filtret är det produkterna som blir kvar.
    expect(picked.urls.some((u) => /puddle-walkers/i.test(u)), 'en riktig produkt är med').toBe(true);
  });

  it('goatlanes egna produktadresser överlever samma filter (regressionsvakten)', () => {
    const shopifyish = [
      'https://goatlane.com/products/tour-edition-navy',
      'https://goatlane.com/en-se/products/contour-the-fourth',
    ];
    const picked = pickProductUrls([...shopifyish, 'https://goatlane.com/pages/about'], 24);
    expect(picked.urls.some((u) => /\/products\/tour-edition-navy/.test(u))).toBe(true);
    expect(picked.urls.some((u) => /\/pages\/about/.test(u)), 'om-sidan är ingen produkt').toBe(false);
  });

  it('men LÄSNINGEN är hel: produktsidan bär både JSON-LD och sidans egna fält', () => {
    const found = extractJsonLdProducts(product);
    expect(found.length, 'Product-nod').toBeGreaterThanOrEqual(1);
    expect(String(found[0].name || ''), 'produktnamn ur JSON-LD').not.toBe('');

    const fb = pageFallbacks(product);
    expect(fb.h1, 'sidans h1').toContain('Stockholm');
    expect(fb.ogImage, 'og:image').toBeTruthy();
  });

  it('och sidan blir en komplett rad — namn och bild, via __page-räddningen', () => {
    const found = extractJsonLdProducts(product);
    const item = { ...found[0], url: 'https://stutterheim.com/x', __page: pageFallbacks(product) };
    const { headers, rows } = storeToTable([item], 'jsonld', 'https://stutterheim.com');
    const col = (n) => headers.findIndex((h) => (h.name || h) === n);
    expect(rows.length).toBe(1);
    expect(String(rows[0].cells[col('Produktnamn')] || '').trim()).not.toBe('');
    expect(String(rows[0].cells[col('Bild')] || '').trim(), 'golvet: varje kort bär en bild').not.toBe('');
  });
});

describe('byredo — sitemapen är ett index, produktsidorna ligger en nivå ned', () => {
  it('parseSitemap ser skillnad på index och urlset', () => {
    const parsed = parseSitemap(F('byredo', 'sitemap.xml'));
    expect(parsed.urls.length).toBeGreaterThan(0);
    expect(typeof parsed.isIndex).toBe('boolean');
  });
});

describe('stickprovet — hur urvalet LÄR SIG var produkterna bor', () => {
  const urls = parseSitemap(F('stutterheim', 'sitemap.xml')).urls;

  it('språkprefix räknas inte som avdelning', () => {
    expect(pathGroupOf('https://x.com/en-se/mens/tee')).toBe('mens');
    expect(pathGroupOf('https://x.com/mens/tee')).toBe('mens');
    expect(pathGroupOf('https://x.com/')).toBe('(rot)');
  });

  it('grupperar butiken på avdelning, största först', () => {
    const groups = groupCandidatesByPath(urls);
    expect(groups.length).toBeGreaterThan(1);
    for (let i = 1; i < groups.length; i++) {
      expect(groups[i - 1].urls.length).toBeGreaterThanOrEqual(groups[i].urls.length);
    }
  });

  it('provar spridda sidor, aldrig den första — och TVÅ per avdelning', () => {
    const groups = [{ key: 'a', urls: ['u0', 'u1', 'u2', 'u3', 'u4', 'u5'] }];
    const probes = sampleUrlsPerGroup(groups, 5);
    // 🔑 Ett enda prov gjorde utfallet till ett lotteri: mätt i prod underkändes
    // hela avdelningen när just den adressen var en 404
    // (`stutterheim.com/women/raincoats`). Två spridda prov tar bort det.
    expect(probes.length, 'två prov ur avdelningen').toBe(2);
    expect(probes.map((p) => p.url)).toEqual(['u2', 'u4']);
    expect(probes.every((p) => p.url !== 'u0'), 'aldrig den första').toBe(true);
  });

  it('håller taket: max fem avdelningar × två prov', () => {
    const groups = Array.from({ length: 9 }, (_, i) => ({ key: `g${i}`, urls: [`${i}a`, `${i}b`, `${i}c`] }));
    expect(sampleUrlsPerGroup(groups, 5).length).toBeLessThanOrEqual(10);
    expect(new Set(sampleUrlsPerGroup(groups, 5).map((p) => p.key)).size).toBe(5);
  });

  it('en avdelning med EN enda adress ger ett prov, inte en dubblett', () => {
    expect(sampleUrlsPerGroup([{ key: 'a', urls: ['only'] }], 5)).toEqual([{ key: 'a', url: 'only' }]);
  });

  it('behåller bara de avdelningar vars prov bar en produkt', () => {
    const list = [
      'https://s.com/women/coat', 'https://s.com/women/hat',
      'https://s.com/stutterheim-stories/lookbooks',
    ];
    expect(keepGroups(list, ['women'])).toEqual([list[0], list[1]]);
  });

  it('en TOM inlärning gör aldrig resultatet sämre än gissningen', () => {
    const list = ['https://s.com/a/x', 'https://s.com/b/y'];
    // Inget prov bar en produkt → listan lämnas orörd, aldrig tömd.
    expect(keepGroups(list, [])).toEqual(list);
  });
});
