import { readFileSync } from 'node:fs';
import { describe, it, expect } from 'vitest';
import { feedToTypedTable } from '../../src/agent/sourceAdapters/googleFeed';
import { typeTable, buildCatalogPlan } from '../../src/agent/buildCatalogPlan';
import { nameColumnIndex, fallbackNameIndex, isKeyCatalogColumn } from '../../src/utils/cardColumns';

// Exempelfeeden är den delbara demolänkens hela innehåll — går den sönder är
// det ENDA symptomet en tom katalog hos den Calle just skickat länken till.
//
// 🔑 Testet läser den RIKTIGA filen från public/, inte en fixtur. Lärdomen från
// 2026-08-25 var att en handskriven fixtur bara bekräftar mina egna antaganden:
// feedens `Produktlänk` typades som bild och 35 gröna test missade det, för att
// mina testfeedar saknade <link>. Ett test mot den levererade artefakten kan
// inte gå isär med det som faktiskt serveras.

const xml = readFileSync(new URL('../../public/sample-feed.xml', import.meta.url), 'utf8');
const parsed = feedToTypedTable(xml, { typeTable });
const col = (name) => parsed.headers.find((h) => h.name === name);
const valueOf = (row, name) => row.cells[parsed.headers.findIndex((h) => h.name === name)];

describe('public/sample-feed.xml', () => {
  it('tolkas som XML med alla åtta produkter', () => {
    expect(parsed.format).toBe('xml');
    expect(parsed.rows).toHaveLength(8);
  });

  it('ger de kolumner en katalog behöver för att inte se tom ut', () => {
    for (const name of ['SKU', 'Produktnamn', 'Pris', 'Bild']) {
      expect(col(name), `saknar kolumnen ${name}`).toBeTruthy();
    }
    // Varje produkt måste ha namn OCH bild — en rad utan bild renderas som en
    // lucka, och en lucka i demon är värre än ingen demo.
    for (const row of parsed.rows) {
      expect(valueOf(row, 'Produktnamn')).toBeTruthy();
      expect(valueOf(row, 'Bild')).toMatch(/^\/demo-assets\//);
    }
  });

  it('typar Produktlänk som text och Bild som bildbibliotek (regressionen 2026-08-25)', () => {
    // Feeden HAR <link> med flit: produktsidans URL ser exakt ut som en bild-URL
    // för den värdedrivna inferensen, och utan applyKnownTypes hade varje
    // produktsida renderats som en trasig bild.
    expect(col('Produktlänk')?.type).toBe('text');
    expect(col('Bild')?.type).toBe('image-library');
  });

  it('gör handlarens product_type till riktiga kategorinivåer', () => {
    expect(col('Kategori 1')).toBeTruthy();
    expect(col('Kategori 2')).toBeTruthy();
    const level1 = new Set(parsed.rows.map((r) => valueOf(r, 'Kategori 1')));
    expect(level1).toEqual(new Set(['Inomhus', 'Utomhus']));
  });

  it('väljer IN namnkolumnen i katalogen — buggen som gjorde varje kort till "NB-201"', () => {
    // Det HÄR är regeln felet satt i. Renderaren gjorde rätt givet vad den fick;
    // den fick bara aldrig namnkolumnen, eftersom CatalogPage:s auto-val läste
    // ur en egen namnlista utan `produktnamn`. Testet är skrivet så att det
    // FALLER om den listan kommer tillbaka: tas `produktnamn` ur NAME_PATTERNS
    // eller kringgås kanon, blir Produktnamn obemärkt igen.
    const key = parsed.headers.filter(isKeyCatalogColumn).map((h) => h.name);
    expect(key).toContain('Produktnamn');
    expect(key).toContain('SKU');
    expect(key).toContain('Pris');
    // Beskrivning/Material/Färg hör inte till förstabesökets få kolumner —
    // annars blir kortet en datadump i stället för en katalogsida.
    expect(key).not.toContain('Beskrivning');
    expect(key).not.toContain('Produktlänk');
  });

  it('titulerar produkter med sitt NAMN, aldrig med sitt SKU', () => {
    // Feedens kolumnordning börjar på SKU (Merchant-specen sätter `id` först),
    // så varje renderare som tar "första textkolumnen" titulerar korten
    // "NB-201". PreviewEditorial gjorde exakt det fram till 2026-08-25 medan
    // PreviewCards och PreviewGrid använde den kanoniska plockningen — tre
    // syskon, två svar. Testet vaktar primitiven alla tre nu läser ur.
    expect(parsed.headers[0].name).toBe('SKU'); // premissen testet bygger på
    const i = nameColumnIndex(parsed.headers);
    expect(parsed.headers[i].name).toBe('Produktnamn');
    expect(valueOf(parsed.rows[0], 'Produktnamn')).toBe('Brenn Pendant 40');

    // Och fallbacken, som slår till när ingen kolumn heter något namnlikt:
    // den får aldrig landa på SKU-kolumnen när ett alternativ finns.
    const textCols = parsed.headers.map((h, idx) => (h.type === 'text' ? idx : null)).filter((x) => x !== null);
    expect(parsed.headers[fallbackNameIndex(textCols, parsed.headers)].name).not.toBe('SKU');
  });

  it('bär hela vägen genom dirigenten till en plan som grupperar', () => {
    // Det är det här gästen faktiskt ser. Att kolumnerna är rätt hjälper inte
    // om planen ändå inte hittar dem.
    const plan = buildCatalogPlan({ headers: parsed.headers, rows: parsed.rows, vibe: 'skandinaviskt, dämpat' });
    expect(plan.rows).toHaveLength(8);
    expect(plan.groupBy.map((g) => g.name)).toContain('Kategori 1');
    expect(plan.template).toBeTruthy();
  });
});
