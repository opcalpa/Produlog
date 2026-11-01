import { describe, it, expect } from 'vitest';
import { liveImagesOf, collectFolderImages, resolveHeroImage } from '../../src/lib/imageResolve';

// En slängd bild ligger kvar i mappträdet med `deletedAt` tills papperskorgen
// töms. Mätt 2026-11-01: fem komponenter gick själva genom trädet utan att
// filtrera, så en slängd bild med samma SKU och nyare createdAt vann
// hjältebilden i katalogen. Kort `lib-trash-leaks-into-catalog`.

const img = (id, createdAt, extra = {}) => ({
  id, src: `data:${id}`, createdAt, tags: { skus: ['SKU-1'], roles: ['main'], categories: [] }, ...extra,
});

const tree = () => [
  {
    id: 'f1', name: 'Produkter', images: [img('levande', 1)],
    children: [{ id: 'f2', name: 'Nya', images: [img('slangd', 2, { deletedAt: 3 })], children: [] }],
  },
];

describe('papperskorgen läcker inte ut ur biblioteket', () => {
  it('liveImagesOf hoppar över slängda bilder i alla nivåer', () => {
    const ids = liveImagesOf(tree()).map((i) => i.id);
    expect(ids).toEqual(['levande']);
  });

  it('liveImagesOf ger mappens väg och id till väljarna', () => {
    const [first] = liveImagesOf(tree());
    expect(first._folderId).toBe('f1');
    expect(first._folderPath).toBe('Produkter');
  });

  it('collectFolderImages (bildkolumnens källa) hoppar också över dem', () => {
    expect(collectFolderImages(tree(), '__all__').map((i) => i.id)).toEqual(['levande']);
    expect(collectFolderImages(tree(), 'f2')).toEqual([]);
  });

  it('en slängd bild med nyare createdAt vinner inte hjältebilden', () => {
    const { image } = resolveHeroImage(tree(), { matchValue: 'SKU-1', folderId: '__all__', roleFilter: 'main' });
    expect(image.id).toBe('levande');
  });
});
