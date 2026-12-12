import { describe, it, expect, vi } from 'vitest';
import { ensureFolder } from '../../src/lib/imageFolders';

// Kortet `lib-no-template-seed`: ett nytt bibliotek har inga påhittade mappar.
// Det som behöver en mapp skapar den på namn när den behövs.

async function freshStore() {
  vi.resetModules();
  const { default: store } = await import('../../src/store/useImageStore');
  return store;
}

describe('ett nytt bildbibliotek börjar tomt', () => {
  it('har inga mallmappar innan något sparats', async () => {
    const store = await freshStore();
    expect(store.getState().folders).toEqual([]);
  });

  it('"Catalog Assets" skapas på namn i ett tomt bibliotek', async () => {
    const store = await freshStore();
    const s = store.getState();
    const id = ensureFolder(s.folders, s.addFolder, 'Catalog Assets', { types: ['catalog'], setFolderTypes: s.setFolderTypes });
    const folders = store.getState().folders;
    expect(folders).toHaveLength(1);
    expect(folders[0]).toMatchObject({ id, name: 'Catalog Assets', types: ['catalog'] });
    // Andra anropet återanvänder samma mapp.
    const again = ensureFolder(store.getState().folders, s.addFolder, 'catalog assets', { types: ['catalog'], setFolderTypes: s.setFolderTypes });
    expect(again).toBe(id);
  });

  it('sajtens bilder hittar sin plats i ett tomt bibliotek', async () => {
    const store = await freshStore();
    const n = store.getState().importSiteImages([{ src: 'https://example.com/a.jpg' }]);
    expect(n).toBe(1);
    const root = store.getState().folders;
    expect(root.map((f) => f.name)).toEqual(['Catalog Assets']);
    expect(root[0].children[0].images).toHaveLength(1);
  });
});
