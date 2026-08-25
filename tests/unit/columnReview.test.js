import { describe, it, expect } from 'vitest';
// Allt som testas här är RENT. Kolumndoktorns komponent importeras med flit
// INTE: den drar in i18n som läser `navigator`, en global som bara finns i
// nyare Node — testet gick lokalt och föll i CI. En regel värd att vakta ska
// gå att pröva utan att montera React.
import { inferColumnTypes, CURRENCY_CHOICES, DETECTABLE_CURRENCIES, currencyOptions } from '../../src/utils/inferColumnTypes';
import { applyKnownTypes, applyKnownTypesToSuggestions } from '../../src/agent/sourceAdapters/googleFeed';

// Kolumndoktorn är den sista rutan innan produktdata blir en katalog. Två fel
// hittade där 2026-08-25, båda på riktig butiksdata (nopong.com, AU/Woo):
// valutan den VISADE stämde inte med den den HITTAT, och två kolumner delade
// rollen "huvudbild". Ingetdera kraschar — de bara ljuger tyst.

const table = (headers, rows) => ({
  headers: headers.map((name, i) => ({ id: `c${i}`, name })),
  rows: rows.map((cells, i) => ({ id: `r${i}`, cells })),
});

describe('valutaväljaren täcker det detekteringen kan hitta', () => {
  it('varje detekterbar kod har en post i väljaren', () => {
    const offered = CURRENCY_CHOICES.map(([v]) => v);
    for (const code of DETECTABLE_CURRENCIES) {
      expect(offered, `valutan ${code} kan detekteras men går inte att välja`).toContain(code);
    }
  });

  it('AUD ur riktiga Woo-priser hamnar i väljaren, inte som "kr"', () => {
    const { headers, rows } = table(['Pris'], [['8.95 AUD'], ['79.20 AUD'], ['12.00 AUD']]);
    const [price] = inferColumnTypes(headers, rows);
    expect(price.type).toBe('price');
    expect(price.currency).toBe('AUD');
    expect(currencyOptions(price.currency).map(([v]) => v)).toContain('AUD');
  });

  it('en okänd valuta läggs till i stället för att visas som första posten', () => {
    const opts = currencyOptions('ZAR');
    expect(opts.map(([v]) => v)).toContain('ZAR');
    // Utan den här grenen visar <select value="ZAR"> tyst "kr (SEK/NOK/DKK)".
    expect(opts.length).toBe(CURRENCY_CHOICES.length + 1);
  });

  it('en känd valuta duplicerar inte listan', () => {
    expect(currencyOptions('USD')).toHaveLength(CURRENCY_CHOICES.length);
    expect(currencyOptions(undefined)).toHaveLength(CURRENCY_CHOICES.length);
  });
});

describe('källans egen kunskap sätter ROLLEN, inte bara typen', () => {
  const IMG = 'https://butik.se/a.jpg';
  const { headers, rows } = table(
    ['Bild', 'Fler bilder', 'Produktlänk'],
    [[IMG, `${IMG}, ${IMG}`, 'https://butik.se/produkt/a']],
  );

  it('"Fler bilder" är fler VINKLAR — aldrig en andra huvudbild', () => {
    const typed = applyKnownTypes(inferColumnTypes(headers, rows).map((s, i) => ({ ...headers[i], ...s })));
    const byName = Object.fromEntries(typed.map((h) => [h.name, h]));
    expect(byName['Bild'].imageRole).toBe('main');
    expect(byName['Fler bilder'].type).toBe('image-library');
    expect(byName['Fler bilder'].imageRole).toBe('angle');
    // Två huvudbildskolumner på samma produkt = katalogen kan välja olika bild
    // i olika lägen. Det är den tvetydigheten som är buggen.
    expect(typed.filter((h) => h.imageRole === 'main')).toHaveLength(1);
  });

  it('samma sak på kolumndoktorns förslagsform', () => {
    const sugg = applyKnownTypesToSuggestions(headers, inferColumnTypes(headers, rows));
    expect(sugg[0].imageRole).toBe('main');
    expect(sugg[1].imageRole).toBe('angle');
    // En produktsidas URL ser exakt ut som en bild-URL — specen slår värdena.
    expect(sugg[2].type).toBe('text');
    expect(sugg[2].imageRole).toBeUndefined();
  });

  it('rör inte kolumner specen inte definierar', () => {
    const t2 = table(['Miljöbild'], [[IMG]]);
    const sugg = applyKnownTypesToSuggestions(t2.headers, inferColumnTypes(t2.headers, t2.rows));
    expect(sugg[0].imageRole).toBe('lifestyle');
  });
});
