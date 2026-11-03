import { describe, it, expect, beforeEach, vi } from 'vitest';

vi.mock('../../src/lib/idbStorage.js', () => ({ read: async () => null, write: async () => true, remove: async () => {} }));
vi.mock('../../src/lib/cloudStorage.js', () => ({ saveStore: () => {}, loadStore: async () => null }));

const { default: useImageStore } = await import('../../src/store/useImageStore.js');
const { roleForNewImage } = await import('../../src/lib/productImageAdd.js');

const im = (id, roles, skus = ['A']) => ({ id, name: `${id}.jpg`, src: `https://x/${id}.jpg`, tags: { skus, roles } });

beforeEach(() => {
  useImageStore.setState({
    folders: [{ id: 'p', name: 'Products', children: [], images: [im('m', ['main']), im('d', ['detail']), im('l', ['lifestyle', 'main']), im('o', ['main'], ['B'])] }],
    imageSelections: {},
  });
});

describe('setProductMainImage', () => {
  it('flyttar rollen: vald bild får main, förra huvudbilder blir detail eller behåller sina andra roller', () => {
    useImageStore.getState().setProductMainImage('A', 'd');
    const byId = Object.fromEntries(useImageStore.getState().folders[0].images.map((i) => [i.id, i.tags.roles]));
    expect(byId).toEqual({ m: ['detail'], d: ['main', 'detail'], l: ['lifestyle'], o: ['main'] });
  });

  it('skriver valet för både tabellens och katalogens nyckel', () => {
    useImageStore.getState().setProductMainImage('A', 'd');
    const sel = useImageStore.getState().imageSelections;
    expect(sel['sku|A|']).toBe('d');
    expect(sel['sku|A|main']).toBe('d');
  });
});

describe('roleForNewImage', () => {
  it('första bilden på en produkt utan bild blir huvudbild', () => {
    expect(roleForNewImage('x.jpg', false, true)).toBe('main');
  });
  it('aldrig en andra huvudbild; okänt filnamn blir detalj', () => {
    expect(roleForNewImage('x.jpg', true, true)).toBe('detail');
    expect(roleForNewImage('x.jpg', false, false)).toBe('detail');
  });
});
