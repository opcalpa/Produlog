import { test, expect } from './fixtures';

// Kort `chapters-thin-pack-rules`, R1 (Calle 2026-11-05, Björk-PDF:en): "väldigt
// många kategorier har bara 1 produkt … 1 hel egen sida per kategori känns inte
// optimalt", med villkoret "olika layout-options gör att bilderna tar olika
// storlek". Bevisas i den RIKTIGA pagineringen (mätt DOM), inte i en formel:
//   1. tunna kapitel med bildband → växeln på → färre sidor, UTAN omladdning
//      (mätt i prod: växeln slog om rubrikerna men sidorna stod kvar tills reload)
//   2. samma kapitel med 2 kort per rad: ett kapitel med 5 produkter blir tre
//      rader och får tillbaka sitt band (R1′: band först vid tre rader).

const PAGES = () => [...document.querySelectorAll('[data-page]')]
  .filter((p) => p.querySelector('[data-role="productCard"]')).length;
// Bandets ruta (overlay: minst 80 px även utan kategoribild) mot den tunna
// rubrikens ~44–55 px. Rubrikens BEHÅLLARE mäts, inte titeltexten.
const BANDS = () => [...document.querySelectorAll('[data-page] [data-style-target="group"]')]
  .filter((h) => h.offsetHeight >= 75).length;

test('tunna kapitel delar sida när växeln slås på, och layouten avgör vad som är tunt', async ({ page }) => {
  await page.goto('/__preview/catalog?seed=nordbrenn&template=luxury-noir');
  await page.waitForFunction(() => window.__produlog_ready === true, null, { timeout: 60_000 });

  // Ett kapitel per produkt, utom de fem sista som delar kapitel H. Kategorin skrivs i
  // tabellens första kategorikolumn, precis som en import hade gjort.
  const chapters = await page.evaluate(async () => {
    const { useTableStore, useCatalogPageStore } = window.__produlogDev;
    const t = useTableStore.getState();
    const ci = t.headers.findIndex((h) => h.role === 'category-1' || h.type === 'category');
    const src = t.rows.filter((r) => !r._groupHeader);
    // De fem sista produkterna blir kapitel H, alla andra ett kapitel var.
    const names = src.map((_, i) => (i >= src.length - 5 ? 'H' : String.fromCharCode(65 + i)));
    const rows = src.map((r, i) => {
      const cells = [...r.cells];
      cells[ci] = `Kapitel ${names[i]}`;
      return { ...r, id: `thin-${i}`, cells };
    });
    useTableStore.setState({ rows });
    // Kapitelbilder, som en butiksimport ger: bandet blir då ~200 px (Björk:
    // 204), och det är den höjden som kostar sidor. Lokal bild: inget nät.
    const { categoryMetaKey } = await import('/src/lib/categoryMetaKeys.js');
    const img = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
    for (const n of new Set(names)) useTableStore.getState().updateCategoryImage(categoryMetaKey(t.headers[ci], `Kapitel ${n}`), img);
    useCatalogPageStore.getState().setDocumentStyle({
      // Höga bilder (2:3) är förutsättningen: luxury-noir har kvadratiska sedan 2026-12-11.
      layout: 'grid', cardsPerRow: 4, productImageRatio: '2:3', categoryHeaderStyle: 'overlay',
      grouping: { primary: { name: t.headers[ci].name }, showPrimaryImage: true },
      chapterStyles: undefined, thinChapterHeader: 'band', featuredMode: 'none',
    });
    return new Set(names).size;
  });
  expect(chapters, 'fixturen ska ge minst fyra kapitel').toBeGreaterThanOrEqual(4);
  await expect.poll(() => page.evaluate(BANDS), { timeout: 30_000 }).toBe(chapters);
  const before = await page.evaluate(PAGES);

  // Växeln PÅ, ingen omladdning.
  await page.evaluate(() => window.__produlogDev.useCatalogPageStore.getState().setDocumentStyle({ thinChapterHeader: 'inline' }));
  // Med 4 per rad är alla kapitel tunna (H har 5 = två rader) → inga band kvar.
  await expect.poll(() => page.evaluate(BANDS), { timeout: 30_000 }).toBe(0);
  await expect.poll(() => page.evaluate(PAGES), { timeout: 30_000 }).toBeLessThan(before);
  // En tunn rubrik är bara text: ingen kapitelbild i miniatyr (den bäddade in
  // en hel PNG på 2,9 MB för en 32 px-ikon i Björks PDF).
  const thumbs = await page.evaluate(() => document.querySelectorAll('[data-page] [data-style-target="group"] img').length);
  expect(thumbs).toBe(0);
  // Ett tunt kapitel som börjar en sida bär ingen hårlinje: den läste som en
  // sidhuvudslinje direkt under sidhuvudet.
  const topLines = await page.evaluate(() => [...document.querySelectorAll('[data-page]')]
    .map((p) => p.querySelector('[data-style-target="group"]'))
    .filter((h) => h && h.parentElement.firstElementChild === h)
    .filter((h) => getComputedStyle(h).borderTopStyle !== 'none').length);
  expect(topLines).toBe(0);

  // 2 per rad: H (5 produkter) blir tre rader → bandet tillbaka, bara där.
  await page.evaluate(() => window.__produlogDev.useCatalogPageStore.getState().setDocumentStyle({ cardsPerRow: 2 }));
  await expect.poll(() => page.evaluate(BANDS), { timeout: 30_000 }).toBe(1);
});
