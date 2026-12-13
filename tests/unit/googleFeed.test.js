import { describe, it, expect } from 'vitest';
import {
  decodeEntities, parseFeedXml, splitProductType, labelRecord,
  parseGoogleFeed, feedToTable, feedToTypedTable,
} from '../../src/agent/sourceAdapters/googleFeed.js';
import { columnsFromRecords, tableFromRecords } from '../../src/agent/sourceAdapters/productTable.js';
import { typeTable } from '../../src/agent/buildCatalogPlan.js';

// Feedar är maskingenererade men inte likadana: RSS eller Atom, med eller utan
// namnrymd, CDATA i beskrivningar, entiteter i titlar, upprepade bildfält, och
// halva Merchant-specen som brus. Varje fall här kommer från en form som
// faktiskt förekommer i fält, inte från specen läst uppifrån.

const RSS = `<?xml version="1.0"?>
<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0">
  <channel>
    <title>Nordbrenn</title>
    <item>
      <g:id>NB-201</g:id>
      <title>Brenn Pendant 40</title>
      <description><![CDATA[Mässing & rökt glas.]]></description>
      <g:price>2490.00 SEK</g:price>
      <link>https://nordbrenn.se/produkter/nb-201</link>
      <g:image_link>https://cdn.example.com/nb-201.jpg</g:image_link>
      <g:additional_image_link>https://cdn.example.com/nb-201-b.jpg</g:additional_image_link>
      <g:additional_image_link>https://cdn.example.com/nb-201-c.jpg</g:additional_image_link>
      <g:brand>Nordbrenn</g:brand>
      <g:product_type>Hem &gt; Belysning &gt; Pendlar</g:product_type>
      <g:condition>new</g:condition>
      <g:custom_label_0>vinter</g:custom_label_0>
    </item>
    <item>
      <g:id>NB-202</g:id>
      <title>Fjord Floor Lamp</title>
      <g:price>3290.00 SEK</g:price>
      <g:image_link>https://cdn.example.com/nb-202.jpg</g:image_link>
      <g:product_type>Hem &gt; Belysning &gt; Golvlampor</g:product_type>
      <g:color>Svart</g:color>
    </item>
  </channel>
</rss>`;

describe('decodeEntities', () => {
  it('decodes the named entities feeds actually use', () => {
    expect(decodeEntities('Mässing &amp; glas')).toBe('Mässing & glas');
    expect(decodeEntities('&lt;b&gt;')).toBe('<b>');
    expect(decodeEntities('&quot;Aha&quot;')).toBe('"Aha"');
  });

  it('decodes numeric and hex references', () => {
    expect(decodeEntities('&#229;&#228;&#246;')).toBe('åäö');
    expect(decodeEntities('&#xE5;')).toBe('å');
  });

  it('leaves an unknown entity alone rather than eating it', () => {
    // Exemplet var `&euro;` fram till 2026-08-25. Den är KÄND nu: butiksdata
    // (Shopify/Woo body_html) är HTML och full av namngivna entiteter som
    // annars renderades rått i katalogen. Avsikten — att en okänd entitet inte
    // ska ätas upp — är oförändrad, bara exemplet är utbytt mot ett som
    // fortfarande är okänt.
    expect(decodeEntities('100&notanentity;')).toBe('100&notanentity;');
    expect(decodeEntities('&euro;100')).toBe('€100');
  });

  it('respekterar skiftläge i entitetsnamn', () => {
    // &Aring; är Å, &aring; är å. Ett rent toLowerCase-uppslag gemenade tyst.
    expect(decodeEntities('&Aring;ngstr&ouml;m')).toBe('Ångström');
  });
});

describe('parseFeedXml', () => {
  it('finds every item and strips the namespace from field names', () => {
    const recs = parseFeedXml(RSS);
    expect(recs).toHaveLength(2);
    expect(recs[0].id).toBe('NB-201');
    expect(recs[0].image_link).toBe('https://cdn.example.com/nb-201.jpg');
  });

  it('keeps CDATA content literal instead of double-decoding it', () => {
    // A description wrapped in CDATA is already literal; running the entity
    // decoder over it would turn "&amp;" inside real copy into "&".
    const recs = parseFeedXml(RSS);
    expect(recs[0].description).toBe('Mässing & rökt glas.');
  });

  it('decodes entities OUTSIDE cdata', () => {
    expect(parseFeedXml(RSS)[0].product_type).toBe('Hem > Belysning > Pendlar');
  });

  it('joins repeated fields with a comma — the multi-value form Produlog uses', () => {
    expect(parseFeedXml(RSS)[0].additional_image_link)
      .toBe('https://cdn.example.com/nb-201-b.jpg, https://cdn.example.com/nb-201-c.jpg');
  });

  it('reads Atom <entry> as well as RSS <item>', () => {
    const atom = `<feed xmlns:g="http://base.google.com/ns/1.0">
      <entry><g:id>A-1</g:id><title>Ett</title></entry>
      <entry><g:id>A-2</g:id><title>Två</title></entry>
    </feed>`;
    const recs = parseFeedXml(atom);
    expect(recs.map((r) => r.id)).toEqual(['A-1', 'A-2']);
  });

  it('ignores self-closing tags instead of inventing empty values', () => {
    const xml = '<item><g:id>X</g:id><g:sale_price/></item>';
    const rec = parseFeedXml(xml)[0];
    expect(rec.id).toBe('X');
    expect('sale_price' in rec).toBe(false);
  });

  it('skips empty fields', () => {
    const rec = parseFeedXml('<item><g:id>X</g:id><g:color>   </g:color></item>')[0];
    expect('color' in rec).toBe(false);
  });

  it('returns nothing for a document with no items rather than throwing', () => {
    expect(parseFeedXml('<rss><channel><title>Tom</title></channel></rss>')).toEqual([]);
    expect(parseFeedXml('')).toEqual([]);
  });
});

describe('splitProductType — handlarens egen sortering blir riktiga kategorier', () => {
  it('splits the > hierarchy into numbered levels', () => {
    expect(splitProductType('Hem > Belysning > Pendlar')).toEqual({
      'Kategori 1': 'Hem', 'Kategori 2': 'Belysning', 'Kategori 3': 'Pendlar',
    });
  });

  it('handles a single level and stray whitespace', () => {
    expect(splitProductType('  Belysning ')).toEqual({ 'Kategori 1': 'Belysning' });
  });

  it('drops empty segments from a trailing separator', () => {
    expect(splitProductType('Hem > > Pendlar >')).toEqual({
      'Kategori 1': 'Hem', 'Kategori 2': 'Pendlar',
    });
  });

  it('is empty for no value', () => {
    expect(splitProductType('')).toEqual({});
    expect(splitProductType(undefined)).toEqual({});
  });
});

describe('labelRecord', () => {
  it('gives machine field names human column names', () => {
    const rec = labelRecord({ id: 'X', title: 'Vas', price: '99 SEK', image_link: 'u' });
    expect(rec).toEqual({ SKU: 'X', Produktnamn: 'Vas', Pris: '99 SEK', Bild: 'u' });
  });

  it('drops the noise fields that would otherwise need manual cleanup', () => {
    const rec = labelRecord({
      id: 'X', condition: 'new', google_product_category: '594',
      custom_label_0: 'vinter', identifier_exists: 'yes', shipping: 'SE::4.90 SEK',
    });
    expect(Object.keys(rec)).toEqual(['SKU']);
  });

  it('keeps an unknown field rather than silently losing merchant data', () => {
    const rec = labelRecord({ id: 'X', energy_efficiency_class: 'A++' });
    expect(rec.energy_efficiency_class).toBe('A++');
  });
});

describe('parseGoogleFeed — format detection', () => {
  it('reads an XML feed', () => {
    const { format, records } = parseGoogleFeed(RSS);
    expect(format).toBe('xml');
    expect(records[0].Produktnamn).toBe('Brenn Pendant 40');
    expect(records[0]['Kategori 2']).toBe('Belysning');
  });

  it('reads a TSV feed — the other half of the Merchant spec', () => {
    const tsv = ['id\ttitle\tprice\timage_link\tproduct_type',
      'NB-201\tBrenn Pendant 40\t2490.00 SEK\thttps://x/1.jpg\tHem > Belysning',
      'NB-202\tFjord Floor Lamp\t3290.00 SEK\thttps://x/2.jpg\tHem > Belysning'].join('\n');
    const { format, records } = parseGoogleFeed(tsv);
    expect(format).toBe('delimited');
    expect(records).toHaveLength(2);
    expect(records[0].SKU).toBe('NB-201');
    expect(records[0]['Kategori 2']).toBe('Belysning');
  });

  it('detects the format from the CONTENT, not a content-type header', () => {
    // Feed URLs are routinely served as text/plain whatever they contain.
    expect(parseGoogleFeed('<item><g:id>1</g:id></item>').format).toBe('xml');
  });

  it('survives an empty or junk body', () => {
    expect(parseGoogleFeed('').records).toEqual([]);
    expect(parseGoogleFeed('   ').records).toEqual([]);
  });
});

describe('columnsFromRecords', () => {
  it('finds a column that only appears in a LATER record', () => {
    const cols = columnsFromRecords([{ a: '1' }, { a: '2', b: 'x' }]);
    expect(cols).toContain('b');
  });

  it('drops a column that is empty in every row', () => {
    // An imported catalog full of empty columns reads as broken.
    const cols = columnsFromRecords([{ a: '1', b: '' }, { a: '2', b: '  ' }]);
    expect(cols).toEqual(['a']);
  });

  it('honours the preferred order and keeps the rest stable', () => {
    const cols = columnsFromRecords(
      [{ Färg: 'Svart', Pris: '9', SKU: 'X', Produktnamn: 'Vas' }],
      { preferredOrder: ['SKU', 'Produktnamn', 'Pris'] },
    );
    expect(cols).toEqual(['SKU', 'Produktnamn', 'Pris', 'Färg']);
  });
});

describe('tableFromRecords — parseCSV:s exakta form', () => {
  it('produces headers and rows shaped like the CSV path', () => {
    const { headers, rows } = tableFromRecords([{ SKU: 'X', Pris: '9' }]);
    expect(headers.every((h) => h.id && h.name && h.type === 'text')).toBe(true);
    expect(rows[0]).toHaveProperty('cells');
    expect(rows[0].cells).toEqual(['X', '9']);
  });

  it('pads a record that is missing a column instead of shifting cells', () => {
    // A shifted row is the worst failure mode here: the price would land in
    // the name column and nothing would look obviously wrong.
    const { headers, rows } = tableFromRecords([{ a: '1', b: '2' }, { b: '3' }]);
    expect(headers.map((h) => h.name)).toEqual(['a', 'b']);
    expect(rows[1].cells).toEqual(['', '3']);
  });

  it('gives every header and row a unique id', () => {
    const { headers, rows } = tableFromRecords([{ a: '1' }, { a: '2' }]);
    const ids = [...headers.map((h) => h.id), ...rows.map((r) => r.id)];
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('is empty-safe', () => {
    expect(tableFromRecords([])).toEqual({ headers: [], rows: [] });
    expect(tableFromRecords(null)).toEqual({ headers: [], rows: [] });
  });
});

describe('hela vägen: feed → typad tabell', () => {
  // The point of the whole adapter. If the typing does not land, the import
  // produces a table of strings: no images, no prices, no grouping — which
  // looks like the feature working while delivering nothing.
  const typed = typeTable(feedToTable(RSS));
  const byName = (n) => typed.headers.find((h) => h.name === n);

  it('types the image column as image-library so the pictures actually render', () => {
    expect(byName('Bild').type).toBe('image-library');
  });

  it('types the price column as price', () => {
    expect(byName('Pris').type).toBe('price');
  });

  it('types the merchant hierarchy as real category levels', () => {
    expect(byName('Kategori 1').type).toBe('category');
    expect(byName('Kategori 1').categoryLevel).toBe(1);
    expect(byName('Kategori 3').categoryLevel).toBe(3);
  });

  it('puts identity first so the table reads like a product list', () => {
    expect(typed.headers.slice(0, 2).map((h) => h.name)).toEqual(['SKU', 'Produktnamn']);
  });

  it('carries every product through', () => {
    expect(typed.rows).toHaveLength(2);
  });

  it('leaves no noise columns for the user to clean up', () => {
    const names = typed.headers.map((h) => h.name);
    expect(names).not.toContain('condition');
    expect(names).not.toContain('custom_label_0');
  });
});

describe('applyKnownTypes — specen slår gissningen', () => {
  // Regressionen som riktig data avslöjade: bilddetekteringen är värdedriven,
  // och en produktsidas URL ser exakt ut som en bild-URL. Utan den här
  // korrigeringen renderas varje produktsida som en trasig bild.
  const typed = feedToTypedTable(RSS, { typeTable });
  const byName = (n) => typed.headers.find((h) => h.name === n);

  it('produktlänken är INTE en bildkolumn', () => {
    expect(byName('Produktlänk').type).toBe('text');
    expect(byName('Produktlänk').imageRole).toBeUndefined();
  });

  it('bilden är fortfarande en bildkolumn', () => {
    expect(byName('Bild').type).toBe('image-library');
    expect(byName('Bild').imageRole).toBe('main');
  });

  it('lämnar kolumner specen inte definierar åt inferensen', () => {
    expect(byName('Pris').type).toBe('price');
    expect(byName('Kategori 1').type).toBe('category');
  });
});

describe('humanizeTag — maskintaggar i kategorier blir ord (Cowork-fynd aug, Gymshark)', () => {
  it('snake_case blir ord, bindestreck lämnas', async () => {
    const { humanizeTag } = await import('../../src/agent/sourceAdapters/googleFeed');
    expect(humanizeTag('mens_shorts')).toBe('Mens shorts');
    expect(humanizeTag('t-shirts')).toBe('t-shirts');
  });
  it('handlarens egen text lämnas orörd', async () => {
    const { humanizeTag } = await import('../../src/agent/sourceAdapters/googleFeed');
    expect(humanizeTag('T-Shirts')).toBe('T-Shirts');
    expect(humanizeTag('Hem & Kök')).toBe('Hem & Kök');
    expect(humanizeTag('Pendlar')).toBe('Pendlar');
  });
  it('splitProductType använder det på varje nivå', () => {
    expect(splitProductType('Men > Shorts > mens_running_shorts')['Kategori 3']).toBe('Mens running shorts');
  });
});
