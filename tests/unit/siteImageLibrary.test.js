import { describe, it, expect, beforeEach } from 'vitest';
import useImageStore from '../../src/store/useImageStore';
import useUiPrefsStore from '../../src/store/useUiPrefsStore';
import { rememberSiteImages } from '../../src/lib/afterImport';

// Kortet `mood-image-chooser`. Två halvor, båda mätta på goatlane.com:
//  1. kandidaterna får inte försvinna mellan importen och rutan;
//  2. ett kryss ska landa i BIBLIOTEKET — den befintliga vägen — så bilden
//     blir valbar på omslag, kapitelbild och miljöbildszon utan ny renderare.

const A = 'https://goatlane.com/cdn/shop/files/Frame-36.jpg?v=1712';
const A_VARIANT = 'https://goatlane.com/cdn/shop/files/Frame-36_2669x1454_crop_center.jpg';
const B = 'https://goatlane.com/cdn/shop/files/lookbook-outdoor.jpg';

beforeEach(() => {
  useImageStore.setState({ folders: [] });
  useUiPrefsStore.getState().setPref('siteImageCandidates', null);
});

function allImages() {
  const walk = (fs) => fs.flatMap((f) => [...f.images.map((i) => ({ ...i, folder: f.name })), ...walk(f.children || [])]);
  return walk(useImageStore.getState().folders);
}

describe('kandidaterna läggs undan i stället för att slängas', () => {
  it('sparar de unika kandidaterna med värdnamnet', () => {
    const n = rememberSiteImages(
      [{ src: A, alt: 'Frame', w: 2669, h: 1454 }, { src: A_VARIANT }, { src: B }],
      'https://www.goatlane.com',
    );
    expect(n).toBe(2); // dubbletten föll bort
    const saved = useUiPrefsStore.getState().siteImageCandidates;
    expect(saved.host).toBe('goatlane.com');
    expect(saved.images.map((i) => i.src)).toEqual([A, B]);
  });

  it('en tom skörd skriver ingenting — raden ska aldrig visas för noll bilder', () => {
    expect(rememberSiteImages([], 'https://goatlane.com')).toBe(0);
    expect(useUiPrefsStore.getState().siteImageCandidates).toBe(null);
  });

  it('slänger allt som inte är en riktig http-adress', () => {
    expect(rememberSiteImages([{ src: 'data:image/png;base64,AAA' }, { src: '/local.jpg' }], 'x.com')).toBe(0);
  });

  it('en ny sajt ERSÄTTER den gamla listan — frågan gäller senast inlästa butik', () => {
    rememberSiteImages([{ src: A }], 'goatlane.com');
    rememberSiteImages([{ src: B }], 'annanbutik.se');
    const saved = useUiPrefsStore.getState().siteImageCandidates;
    expect(saved.host).toBe('annanbutik.se');
    expect(saved.images).toHaveLength(1);
  });
});

describe('ett kryss landar i biblioteket', () => {
  it('lägger bilderna i en undermapp till Catalog Assets, taggade mood', () => {
    const created = useImageStore.getState().importSiteImages(
      [{ src: A, alt: 'Frame 36' }, { src: B, alt: '' }],
      { folderName: 'Från din sajt' },
    );
    expect(created).toBe(2);

    const parent = useImageStore.getState().folders.find((f) => f.name === 'Catalog Assets');
    expect(parent).toBeTruthy();
    // 🔑 `types: ['catalog']` är det som får dem att synas i bildpanelen —
    // panelen samlar mappar på typ och plockar bilderna ur hela trädet under.
    expect(parent.types).toContain('catalog');
    const child = parent.children.find((f) => f.name === 'Från din sajt');
    expect(child).toBeTruthy();
    expect(child.images).toHaveLength(2);

    const imgs = allImages();
    expect(imgs.every((i) => i.linked === true)).toBe(true);
    expect(imgs.every((i) => (i.tags.tags || []).includes('mood'))).toBe(true);
    expect(imgs.every((i) => (i.tags.roles || []).includes('lifestyle'))).toBe(true);
    // Namnet: alt-texten när den finns, annars filnamnet.
    expect(imgs.map((i) => i.name).sort()).toEqual(['Frame 36', 'lookbook-outdoor.jpg']);
  });

  it('ett andra klick på samma bild skapar ingen dubblett', () => {
    useImageStore.getState().importSiteImages([{ src: A }], {});
    expect(useImageStore.getState().importSiteImages([{ src: A }, { src: B }], {})).toBe(1);
    expect(allImages()).toHaveLength(2);
  });

  it('bara de ikryssade följer med — de avbockade lämnas', () => {
    useImageStore.getState().importSiteImages([{ src: B }], {});
    expect(allImages().map((i) => i.src)).toEqual([B]);
  });

  it('en tom lista rör ingenting — ingen tom mapp lämnas efter sig', () => {
    expect(useImageStore.getState().importSiteImages([], {})).toBe(0);
    expect(useImageStore.getState().folders).toHaveLength(0);
  });
});
