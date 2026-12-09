import { describe, it, expect } from 'vitest';
import { classifyUrl, classifyDrop, classifyFile, urlFromText } from '../../src/lib/classifyDrop';
import { ingestReceipt } from '../../src/lib/brandIngest';
import { translations as T } from '../../src/i18n/translations.js';

// classifyDrop är kontraktet mellan "något släpptes/klistrades in" och
// runIngestIntent. Tokens är stabila strängar två UI-ytor slår upp i sina
// egna META-tabeller — en token utan post där renderas som råtexten
// "ingestProducts" i en knapp. Testen låser tokens OCH att båda tabellerna
// (via i18n-nycklarna) kan namnge dem.

const tokens = (cls) => cls.intents.map((i) => i.token);
const primary = (cls) => cls.intents.find((i) => i.primary)?.token;

describe('classifyUrl — en butiks-URL kan vara BÅDA', () => {
  it('ger tre val med "båda" primärt', () => {
    const cls = classifyUrl('https://www.allbirds.com');
    expect(cls.kind).toBe('url');
    expect(tokens(cls)).toEqual(['ingestBoth', 'ingestProducts', 'captureUrl']);
    // Både-valet ÄR säljargumentet: en färdig mockup av din butik i en gest.
    // Samma ordning som katalog-PDF:en redan leder med.
    expect(primary(cls)).toBe('ingestBoth');
    expect(cls.intents.filter((i) => i.primary)).toHaveLength(1);
  });

  it('etiketten är värdnamnet användaren känner igen', () => {
    expect(classifyUrl('https://www.allbirds.com/collections/mens?x=1').label).toBe('allbirds.com');
    expect(classifyUrl('inte-en-url').label).toBe('inte-en-url');
  });

  it('frågan är URL-specifik, inte PDF:ens', () => {
    expect(classifyUrl('https://allbirds.com').question).toBe('ingestQUrl');
  });
});

describe('classifyDrop — en inklistrad adress landar i url-grenen', () => {
  it('text som är en URL klassas som url med alla tre valen', () => {
    const cls = classifyDrop({ files: [], text: '  https://allbirds.com  ' });
    expect(cls.kind).toBe('url');
    expect(tokens(cls)).toContain('ingestProducts');
  });

  it('en riktig fil vinner över en samtidigt släppt länk', () => {
    const file = { name: 'produkter.csv', type: 'text/csv' };
    const cls = classifyDrop({ files: [file], text: 'https://allbirds.com' });
    expect(cls.kind).toBe('data');
  });

  it('urlFromText befordrar en naken domän men inte en förkortning', () => {
    expect(urlFromText('allbirds.com')).toBe('https://allbirds.com');
    expect(urlFromText('maja-linen.pages.dev')).toBe('https://maja-linen.pages.dev');
    expect(urlFromText('t.ex')).toBeNull();
    expect(urlFromText('jag testade allbirds.com')).toBeNull();
  });
});

describe('varje token kan namnges av UI:t', () => {
  // Fallbacken i båda META-tabellerna renderar tokenen själv som knapptext.
  // "ingestProducts" i en knapp är inte ett fel som kraschar — det är ett fel
  // som SHIPPAR. Därför låses paritet här i stället.
  const META_KEYS = {
    ingestBoth: 'intentBoth',
    replaceTable: 'intentReplaceTable',
    addColumns: 'intentAddColumns',
    applyDesign: 'intentApplyDesign',
    addToLibrary: 'intentAddToLibrary',
    captureUrl: 'intentCaptureUrl',
    ingestProducts: 'intentProducts',
  };

  const all = [
    classifyUrl('https://allbirds.com'),
    classifyFile({ name: 'a.csv', type: 'text/csv' }),
    classifyFile({ name: 'a.pdf', type: 'application/pdf' }),
    classifyFile({ name: 'a.png', type: 'image/png' }),
  ];

  it('har en översättningsnyckel för label och desc, på båda språken', () => {
    for (const cls of all) {
      for (const token of tokens(cls)) {
        const key = META_KEYS[token];
        expect(key, `token ${token} saknas i META`).toBeTruthy();
        for (const lang of ['en', 'sv']) {
          expect(T[lang][key], `${lang}.${key}`).toBeTruthy();
          expect(T[lang][`${key}Desc`], `${lang}.${key}Desc`).toBeTruthy();
        }
      }
      for (const lang of ['en', 'sv']) expect(T[lang][cls.question], `${lang}.${cls.question}`).toBeTruthy();
    }
  });

  it('kvittona för butiks-importen finns på båda språken', () => {
    for (const lang of ['en', 'sv']) {
      for (const key of ['ingestDoneProducts', 'ingestDoneProductsPartial', 'ingestDoneBothPartial']) {
        expect(T[lang][key], `${lang}.${key}`).toBeTruthy();
      }
      // Delvis-kvittot måste kunna säga BÅDE hur många vi tog och hur många
      // butiken har — annars går "de första 24 av 421" inte att formulera.
      expect(T[lang].ingestDoneProductsPartial).toContain('{1}');
    }
  });
});

describe('ingestReceipt — kvittot får aldrig överdriva', () => {
  // 🔑 Buggen den här sviten finns för: "Importerade 24 produkter och matchade
  // designen" skrevs så fort rader fanns, även när stil-benet föll. Mätt i
  // /demo/catalog 2026-08-25 — undo-knappen saknades, för det fanns inget att
  // ångra, men kvittot påstod motsatsen.
  it('"Lägg till" säger nya OCH uppdaterade, aldrig "importerade" allt', () => {
    for (const kind of ['replaceTable', 'ingestProducts']) {
      const r = ingestReceipt({ kind, rows: 24, columns: 5, mode: 'append', appended: 3, updated: 9 });
      expect(r).toEqual({ key: 'ingestDoneMerged', args: [3, 9] });
    }
    for (const lang of ['en', 'sv']) expect(T[lang].ingestDoneMerged).toBeTruthy();
    // Med tillämpad design är det design-kvittot som gäller.
    expect(ingestReceipt({ kind: 'ingestBoth', rows: 24, mode: 'append', appended: 3, updated: 9, designApplied: true }).key).toBe('ingestDoneBoth');
  });

  it('båda-intent utan tillämpad design nämner INTE stilen', () => {
    const r = ingestReceipt({ kind: 'ingestBoth', rows: 24, total: 50, host: 'allbirds.com', designApplied: false });
    expect(r.key).toBe('ingestDoneProductsPartial');
    for (const lang of ['en', 'sv']) expect(T[lang][r.key]).not.toMatch(/look|stil|design/i);
  });

  it('båda-intent med tillämpad design nämner båda delarna', () => {
    const r = ingestReceipt({ kind: 'ingestBoth', rows: 24, total: 50, designApplied: true });
    expect(r.key).toBe('ingestDoneBothPartial');
    expect(r.args).toEqual([24, 50]);
  });

  it('en PDF utan värdnamn faller tillbaka på rader · kolumner', () => {
    // Utan den här grenen hade kvittot lytt "Imported 24 products from undefined."
    const r = ingestReceipt({ kind: 'ingestBoth', rows: 24, columns: 7, designApplied: false });
    expect(r).toEqual({ key: 'ingestDoneReplace', args: [24, 7] });
  });

  it('hela sortimentet hämtat → inget "de första N av M"', () => {
    const r = ingestReceipt({ kind: 'ingestProducts', rows: 12, total: 12, host: 'nopong.com' });
    expect(r).toEqual({ key: 'ingestDoneProducts', args: [12, 'nopong.com'] });
  });

  it('bara stilen kom in → bara stilen kvitteras', () => {
    expect(ingestReceipt({ kind: 'ingestBoth', rows: 0, designApplied: true }).key).toBe('ingestDoneDesign');
  });

  it('varje nyckel den kan returnera finns på båda språken', () => {
    const cases = [
      { kind: 'replaceTable', rows: 1, columns: 1 },
      { kind: 'addColumns', added: 2, matched: 3 },
      { kind: 'addColumns' },
      { kind: 'applyDesign' }, { kind: 'captureUrl' },
      { kind: 'addToLibrary', count: 3 },
      { kind: 'ingestProducts', rows: 5, total: 9, host: 'x.se' },
      { kind: 'ingestProducts', rows: 5, total: 5, host: 'x.se' },
      { kind: 'ingestBoth', rows: 5, total: 9, designApplied: true },
      { kind: 'ingestBoth', rows: 5, total: 5, designApplied: true },
      { kind: 'ingestBoth', rows: 0, designApplied: true },
    ];
    for (const c of cases) {
      const { key } = ingestReceipt(c);
      for (const lang of ['en', 'sv']) expect(T[lang][key], `${lang}.${key} (${c.kind})`).toBeTruthy();
    }
  });
});

describe('ingestBoth via URL — de två benen har olika grindar', () => {
  // 🔑 Buggen, mätt i PROD 2026-08-25: stilmatchningen är inloggningsgrindad,
  // produkthämtningen har en gästlana. Att låta stilens LOGIN_REQUIRED stoppa
  // hela resultatet gav en gäst en UTBYTT tabell (omslaget sa Allbirds, 14
  // sidor) och ett kvitto som sa "Logga in" — en tyst dataändring med ett
  // kvitto som påstod att inget hände. Värre än ett fel.
  it('produkterna kvitteras även när stilen kräver konto', () => {
    const r = ingestReceipt({ kind: 'ingestBoth', rows: 24, total: 50, host: 'allbirds.com', designApplied: false });
    expect(r.key).toBe('ingestDoneProductsPartial');
    expect(r.args).toEqual([24, 50, 'allbirds.com']);
  });

  // Copy-ändring 2026-08-26: gästen har inget konto att "logga in" på — grinden
  // ÄR en registrering, och knappen den sitter bredvid säger "Skapa konto".
  // Testet vaktar därför att hinten pekar mot samma dörr som knappen, inte att
  // den råkar innehålla ordet "logga in".
  it('hint-strängen finns på båda språken och pekar mot registrering', () => {
    expect(T.en.ingestStyleNeedsLogin).toMatch(/account/i);
    expect(T.sv.ingestStyleNeedsLogin).toMatch(/konto/i);
    expect(T.en.ingestLogin).toMatch(/account/i);
    expect(T.sv.ingestLogin).toMatch(/konto/i);
  });
});
