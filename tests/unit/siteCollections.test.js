import { describe, it, expect, beforeEach } from 'vitest';
import { pickShopCollection, leadSentences } from '../../src/lib/siteCollections';
import { collectionNavCounts, collectionDescriptionText, shopCollections } from '../../functions/api/site-story.js';
import { adoptSiteStoryAndContact, rememberSiteImages } from '../../src/lib/afterImport';
import useProfileStore from '../../src/store/useProfileStore';
import useCatalogPageStore from '../../src/store/useCatalogPageStore';
import useUiPrefsStore from '../../src/store/useUiPrefsStore';

// Kort `collection-page-from-shop-collection` (Calle 2026-09-11: "Collection
// Page funkade inte förresten på Goatlane.com"). Fallen är goatlanes, mätta
// samma dag: 50 kollektioner, alfabetiska, hälften interna; startsidan länkar
// The Contour Collection 11 gånger.

const CONTOUR_TEXT = 'Inspired by the natural contours of the golf course, this collection blends fluidity, control, and purpose. Designed to adapt to every step from tee to green, it pays tribute to the game’s beauty and challenges. With sleek lines and refined design, it transitions from the course to the clubhouse.';
const col = (handle, navCount, productsCount, description = '', extra = {}) => ({
  handle, title: handle.replace(/-/g, ' '), navCount, productsCount, description, image: '', ...extra,
});
const GOATLANE = [
  col('bestsellers', 5, 132, 'Timeless design. Modern performance. From golf sneakers to refined apparel and elevated essentials.'),
  col('the-contour-collection', 11, 21, CONTOUR_TEXT, { title: 'Contour Collection' }),
  col('golf-sneakers', 7, 36, 'Modern golf starts from the ground up. Clean design. Premium materials, and handmade in Portugal, Europe.'),
  col('all-accessories', 3, 39, ''),
  col('siblings-rope-hat', 0, 3, ''),
  col('henrik-stensons-favorites', 0, 7, 'After more than two decades at the highest level of golf, Henrik knows the importance of comfort.'),
];

describe('pickShopCollection', () => {
  it('väljer den kollektion startsidan lyfter mest — goatlanes Contour', () => {
    const pick = pickShopCollection(GOATLANE);
    expect(pick.handle).toBe('the-contour-collection');
    expect(pick.title).toBe('Contour Collection');
  });

  it('beskrivningen kortas till en ingress på två meningar, med handlarens ord', () => {
    const pick = pickShopCollection(GOATLANE);
    expect(pick.description).toBe('Inspired by the natural contours of the golf course, this collection blends fluidity, control, and purpose. Designed to adapt to every step from tee to green, it pays tribute to the game’s beauty and challenges.');
  });

  it('butiksövergripande listor och kampanjer är inga kollektioner', () => {
    const generic = ['all', 'all-products', 'new-arrivals', 'bestsellers', 'best-sellers', 'archive-sale-50-off', 'sale', 'black-week', 'gift-cards', 'frontpage', 'women-all']
      .map((h) => col(h, 20, 20, CONTOUR_TEXT));
    expect(pickShopCollection(generic)).toBeNull();
  });

  it('en kollektion startsidan aldrig länkar har inget bevis — Henrik Stensons favoriter väljs inte', () => {
    expect(pickShopCollection([GOATLANE[5]])).toBeNull();
  });

  it('utan beskrivning, eller med för få/många produkter, väljs den inte', () => {
    expect(pickShopCollection([col('breeze-collection', 5, 20, 'Kort.')])).toBeNull();
    expect(pickShopCollection([col('capsule', 5, 2, CONTOUR_TEXT)])).toBeNull();
    expect(pickShopCollection([col('everything', 5, 200, CONTOUR_TEXT)])).toBeNull();
    // Okänt antal är frånvaro av data, inte ett bevis mot kollektionen.
    expect(pickShopCollection([col('capsule', 5, null, CONTOUR_TEXT)])?.handle).toBe('capsule');
  });

  it('tom eller trasig indata → null', () => {
    expect(pickShopCollection([])).toBeNull();
    expect(pickShopCollection(undefined)).toBeNull();
  });
});

describe('leadSentences', () => {
  it('ett mellanslag mellan meningarna, och en text utan punkt blir kvar', () => {
    expect(leadSentences('One. Two. Three.')).toBe('One. Two.');
    expect(leadSentences('Ingen punkt här')).toBe('Ingen punkt här');
  });
});

describe('site-story: kollektionsavläsningen', () => {
  it('räknar startsidans länkar, även med fulla adresser och språkprefix', () => {
    const html = '<a href="/collections/the-contour-collection">x</a><a href="https://goatlane.com/collections/the-contour-collection?view=a">y</a><a href="/en-us/collections/golf-sneakers">z</a><a href="/collections/golf-sneakers/products/tour">p</a>';
    const counts = collectionNavCounts(html);
    expect(counts.get('the-contour-collection')).toBe(2);
    expect(counts.get('golf-sneakers')).toBe(2);
  });

  it('beskrivningens egen rubrik bort, och meningar som skrivits ihop får sitt mellanslag', () => {
    const contour = '<h5 data-start="68">\n<meta charset="utf-8">\n<span>The Contour &amp; Monogram Collection </span>\n</h5>\n<p><span>Inspired by the natural contours.</span></p>';
    expect(collectionDescriptionText(contour)).toBe('Inspired by the natural contours.');
    expect(collectionDescriptionText('<p>Performance meets heritage.Engineered for the modern golfer.</p>')).toBe('Performance meets heritage. Engineered for the modern golfer.');
  });

  it('shopCollections parar kollektionerna med navräkningen och sorterar på den', () => {
    const json = { collections: [
      { handle: 'golf-sneakers', title: 'Golf Sneakers', description: '<p>Shoes.</p>', products_count: 36, image: null },
      { handle: 'the-contour-collection', title: 'Contour Collection', description: '<p>Contours.</p>', products_count: 21, image: { src: 'https://cdn.shopify.com/contour.jpg' } },
    ] };
    const out = shopCollections(json, '<a href="/collections/the-contour-collection">a</a>');
    expect(out[0]).toMatchObject({ handle: 'the-contour-collection', navCount: 1, productsCount: 21, image: 'https://cdn.shopify.com/contour.jpg' });
    expect(out[1].navCount).toBe(0);
    expect(shopCollections({ nope: 1 }, '')).toEqual([]);
  });
});

describe('adoptSiteStoryAndContact — Collection-sidan', () => {
  const DATA = { collections: GOATLANE };

  beforeEach(() => {
    const cps = useCatalogPageStore.getState();
    const pages = {};
    for (const [id, page] of Object.entries(cps.specialPages)) pages[id] = { ...page, enabled: false, heroImage: undefined };
    useCatalogPageStore.setState({ specialPages: pages });
    useProfileStore.setState({ seasonTitle: '', seasonSubtitle: '', seasonDescription: '', seasonImage: '', brandFieldSources: {}, brandSources: [] });
    useUiPrefsStore.getState().setPref('siteImageCandidates', null);
  });

  it('skriver kollektionen och tänder sidan vid en färsk import', () => {
    const out = adoptSiteStoryAndContact(DATA, 'https://goatlane.com', { fresh: true });
    const p = useProfileStore.getState();
    expect(out.collection).toBe('the-contour-collection');
    expect(p.seasonTitle).toBe('Contour Collection');
    expect(p.seasonDescription).toMatch(/^Inspired by the natural contours/);
    // Ingen säsong gissas.
    expect(p.seasonSubtitle).toBe('');
    expect(out.pages).toContain('page_season');
    expect(useCatalogPageStore.getState().specialPages.page_season.enabled).toBe(true);
  });

  it('en andra import tänder inte sidan', () => {
    const out = adoptSiteStoryAndContact(DATA, 'https://goatlane.com', { fresh: false });
    expect(out.pages).not.toContain('page_season');
  });

  it('rör ALDRIG hennes egen kollektionssida — varken titel, text eller bild', () => {
    useProfileStore.setState({ seasonTitle: 'After dark.' });
    const out = adoptSiteStoryAndContact(DATA, 'https://goatlane.com', { fresh: true });
    const p = useProfileStore.getState();
    expect(out.collection).toBe('');
    expect(p.seasonTitle).toBe('After dark.');
    expect(p.seasonDescription).toBe('');
    expect(out.pages).not.toContain('page_season');
  });

  it('bilden är en av sajtens miljöbilder, aldrig den omslaget redan bär', () => {
    useCatalogPageStore.getState().setPageColors('page_front', { heroImage: 'https://goatlane.com/hero.jpg' });
    useUiPrefsStore.getState().setPref('siteImageCandidates', { host: 'goatlane.com', images: [
      { src: 'https://goatlane.com/hero.jpg' }, { src: 'https://goatlane.com/lookbook-5.jpg' },
    ] });
    adoptSiteStoryAndContact(DATA, 'https://goatlane.com', { fresh: true });
    expect(useProfileStore.getState().seasonImage).toBe('https://goatlane.com/lookbook-5.jpg');
  });

  it('🔑 bilderna landar EFTER texten: rememberSiteImages fyller i på vår egen titel', () => {
    adoptSiteStoryAndContact(DATA, 'https://goatlane.com', { fresh: true });
    expect(useProfileStore.getState().seasonImage).toBe('');
    rememberSiteImages([{ src: 'https://goatlane.com/lookbook-2.jpg', w: 1912, h: 2604 }], 'https://goatlane.com');
    expect(useProfileStore.getState().seasonImage).toBe('https://goatlane.com/lookbook-2.jpg');
  });

  it('rememberSiteImages lägger aldrig en bild på en kollektionssida hon skrev själv', () => {
    useProfileStore.setState({ seasonTitle: 'After dark.', brandFieldSources: { collection: 'user' } });
    rememberSiteImages([{ src: 'https://goatlane.com/lookbook-2.jpg' }], 'https://goatlane.com');
    expect(useProfileStore.getState().seasonImage).toBe('');
  });
});
