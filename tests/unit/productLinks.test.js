import { describe, it, expect } from 'vitest';
import {
  productLinkColumnIndex, productHref, rowIdFromElementId,
  shouldLinkProducts, buildProductLinkMap, clickTarget,
} from '../../src/lib/productLinks';

const headers = [{ name: 'Produktnamn' }, { name: 'Pris' }, { name: 'Produktlänk' }];

describe('productLinks — katalogen leder till butiken (share-product-links-to-shop)', () => {
  it('hittar kolumnen som importen skriver, på svenska och engelska', () => {
    expect(productLinkColumnIndex(headers)).toBe(2);
    expect(productLinkColumnIndex([{ name: 'Product URL' }])).toBe(0);
    expect(productLinkColumnIndex([{ name: 'Namn' }])).toBe(-1);
  });

  it('släpper bara http(s), aldrig javascript: eller tomt', () => {
    expect(productHref('https://goatlane.com/products/a')).toBe('https://goatlane.com/products/a');
    expect(productHref('javascript:alert(1)')).toBe(null);
    expect(productHref('data:text/html,x')).toBe(null);
    expect(productHref('')).toBe(null);
    expect(productHref(null)).toBe(null);
  });

  it('läser radens id ur alla renderares element-id', () => {
    expect(rowIdFromElementId('row-abc123::card')).toBe('abc123');
    expect(rowIdFromElementId('row-r_7::name')).toBe('r_7');
    expect(rowIdFromElementId('cat-cat::Ringar')).toBe(null);
  });

  it('på som standard, av i grossistläget, ägarens val vinner', () => {
    expect(shouldLinkProducts({})).toBe(true);
    expect(shouldLinkProducts({ priceMode: 'wholesale' })).toBe(false);
    expect(shouldLinkProducts({ priceMode: 'wholesale', shareLinkProducts: true })).toBe(true);
    expect(shouldLinkProducts({ shareLinkProducts: false })).toBe(false);
  });

  it('bygger kartan bara för produktrader med giltig adress', () => {
    const rows = [
      { id: 'a', cells: ['Celeste', '9900', 'https://vanbruun.com/p/celeste'] },
      { id: 'b', cells: ['Celine', '9600', ''] },
      { id: 'g', _groupHeader: true, cells: [] },
    ];
    const map = buildProductLinkMap(headers, rows);
    expect([...map.entries()]).toEqual([['a', 'https://vanbruun.com/p/celeste']]);
  });

  it('statistiken sparar host + sökväg, aldrig frågesträngen', () => {
    expect(clickTarget('https://www.goatlane.com/products/a?utm=x&email=y')).toBe('goatlane.com/products/a');
  });
});
