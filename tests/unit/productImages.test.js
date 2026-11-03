import { describe, it, expect } from 'vitest';
import { groupImagesByProduct, productHero } from '../../src/lib/productImages.js';

const H = [{ name: 'Name', type: 'text' }, { name: 'SKU', type: 'text' }, { name: 'Bild', type: 'image-library' }];
const row = (id, name, sku, img = '') => ({ id, cells: [name, sku, img] });
const im = (id, sku, role, createdAt, extra = {}) => ({ id, src: `https://x/${id}.jpg`, createdAt, tags: { skus: sku ? [sku] : [], roles: role ? [role] : [] }, ...extra });
const lib = (images) => [{ id: 'p', name: 'Products', children: [], images }];

describe('groupImagesByProduct', () => {
  it('en rad per produkt, huvudbilden först, bilder utan SKU i en egen hög, papperskorgen borta', () => {
    const folders = lib([
      im('a1', 'A', 'main', 1), im('a2', 'A', 'detail', 2), im('a3', 'A', 'lifestyle', 3),
      im('b1', 'B', 'detail', 1), im('mood', '', '', 5), im('gone', 'A', 'detail', 9, { deletedAt: 10 }),
    ]);
    const g = groupImagesByProduct(H, [row('r1', 'Lina', 'A'), row('r2', 'Astrid', 'B'), row('r3', 'Hanna', 'C')], folders, {});
    expect(g.products.map((p) => [p.name, p.images.map((i) => i.id)])).toEqual([
      ['Lina', ['a1', 'a3', 'a2']], ['Astrid', ['b1']], ['Hanna', []],
    ]);
    expect(g.withoutImage).toBe(1);
    expect(g.unassigned.map((i) => i.id)).toEqual(['mood']);
  });

  it('ett uttryckligt val vinner över huvudbildsrollen', () => {
    const imgs = [im('a1', 'A', 'main', 1), im('a2', 'A', 'detail', 2)];
    expect(productHero(imgs, { 'sku|A|': 'a2' }, 'A').id).toBe('a2');
    expect(productHero(imgs, { 'sku|A|main': 'a2' }, 'A').id).toBe('a2');
    expect(productHero(imgs, {}, 'A').id).toBe('a1');
  });

  it('en nyare miljöbild blir inte huvudbild när en huvudbild finns', () => {
    expect(productHero([im('m', 'A', 'main', 1), im('l', 'A', 'lifestyle', 9)], {}, 'A').id).toBe('m');
  });

  it('adresser som bara finns i tabellcellen visas, utan dubbletter mot biblioteket', () => {
    const folders = lib([im('a1', 'A', 'main', 1)]);
    const g = groupImagesByProduct(H, [row('r1', 'Lina', 'A', 'https://x/a1.jpg,https://x/extra.jpg')], folders, {});
    expect(g.products[0].images.map((i) => i.src)).toEqual(['https://x/a1.jpg', 'https://x/extra.jpg']);
    expect(g.products[0].images[1].fromCell).toBe(true);
  });

  it('dolda och tomma rader visas inte; utan SKU-kolumn finns raderna men inget kopplas', () => {
    const noSku = [{ name: 'Name', type: 'text' }, { name: 'Bild', type: 'image-library' }];
    const g = groupImagesByProduct(noSku, [{ id: 1, cells: ['Lina', ''] }, { id: 2, cells: ['', ''] }, { id: 3, hidden: true, cells: ['X', ''] }], lib([im('a1', 'A', 'main', 1)]), {});
    expect(g.skuColumnIndex).toBe(-1);
    expect(g.products.map((p) => p.name)).toEqual(['Lina']);
    expect(g.products[0].images).toEqual([]);
  });
});
