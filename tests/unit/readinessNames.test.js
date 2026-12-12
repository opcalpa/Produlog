import { describe, it, expect } from 'vitest';
import { readinessFromState } from '../../src/lib/readinessCore';
import { rowNames, namesPhrase } from '../../src/lib/tableHealth';
import { makeT } from '../../src/i18n/useI18n';

// help-names-the-product: katalogens mätare räknade ("1 products missing a
// photo") fast den visste vilka rader det gällde. Nu bär luckan rowIds, så
// texten kan säga "Astrid Tablecloth saknar foto".
const headers = [
  { name: 'Product name', type: 'text' },
  { name: 'Price', type: 'price' },
  { name: 'SKU', type: 'text' },
  { name: 'Image', type: 'image-library' },
];
const rows = [
  { id: 'a', cells: ['Astrid Tablecloth', '', 'AT-1', ''] },
  { id: 'b', cells: ['Hanna Apron', '199', '', 'x.jpg'] },
  { id: 'c', cells: ['', '99', 'NN-3', 'y.jpg'] },
  { id: 'h', hidden: true, cells: ['Hidden', '', '', ''] },
];

describe('readinessFromState namnger produkterna', () => {
  const { gaps } = readinessFromState({ headers, rows, brandName: 'X' });
  const byKey = Object.fromEntries(gaps.map((g) => [g.key, g]));

  it('bär rowIds för pris, foto och artikelnummer, utan dolda rader', () => {
    expect(byKey.prices.rowIds).toEqual(['a']);
    expect(byKey.photos.rowIds).toEqual(['a']);
    expect(byKey.sku.rowIds).toEqual(['b']);
    expect(byKey.prices.count).toBe(1);
  });

  it('ger raden med namn på båda språken', () => {
    const sv = makeT('sv');
    const who = namesPhrase(rowNames(headers, rows, byKey.photos.rowIds), { and: sv('gapAnd'), more: (n) => sv('gapMore', n) });
    expect(sv('gapMissingImage', who)).toBe('Astrid Tablecloth saknar foto');
    const en = makeT('en');
    const sku = namesPhrase(rowNames(headers, rows, byKey.sku.rowIds), { and: en('gapAnd'), more: (n) => en('gapMore', n) });
    expect(en('gapMissingSku', sku)).toBe('Hanna Apron: no article number');
  });

  it('en rad utan namn namnges med artikelnumret', () => {
    const { gaps: g2 } = readinessFromState({
      headers, rows: [{ id: 'c', cells: ['', '', 'NN-3', 'y.jpg'] }], brandName: 'X',
    });
    const prices = g2.find((g) => g.key === 'prices');
    expect(rowNames(headers, [{ id: 'c', cells: ['', '', 'NN-3', 'y.jpg'] }], prices.rowIds)).toEqual(['NN-3']);
  });
});
