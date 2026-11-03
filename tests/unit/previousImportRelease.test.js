// Förra butikens identitet på nästa butiks katalog (Calle 2026-11-03: "asket.com
// hade fortfarande morjas.com logo och front page bild"). Varje identitetsfält
// var gardat med "bara om tomt", så den första butiken vann över alla senare.
import { describe, it, expect, beforeEach } from 'vitest';
import useCatalogPageStore from '../../src/store/useCatalogPageStore';
import useProfileStore from '../../src/store/useProfileStore';
import { staleImportValues, hostKey } from '../../src/lib/brandSources';
import {
  adoptSiteLogo, adoptSiteCoverImage, seedCoverImage, releasePreviousImport, coverFromOtherShop,
} from '../../src/lib/afterImport';

const MORJAS_LOGO = 'data:image/png;base64,MORJAS';
const ASKET_LOGO = 'data:image/png;base64,ASKET';

function reset() {
  useProfileStore.setState({ brandLogo: '', brandStory: '', brandSources: [], brandFieldSources: {} });
  const cps = useCatalogPageStore.getState();
  const front = cps.specialPages.page_front;
  useCatalogPageStore.setState({
    specialPages: { ...cps.specialPages, page_front: { ...front, heroImage: '', heroImageAuto: '', heroImageAutoFrom: '' } },
  });
}
const front = () => useCatalogPageStore.getState().specialPages.page_front;

describe('hostKey', () => {
  it('samma butik oavsett www, schema och sökväg', () => {
    expect(hostKey('https://www.Asket.com/se/shop')).toBe('asket.com');
    expect(hostKey('asket.com')).toBe('asket.com');
    expect(hostKey('')).toBe('');
  });
});

describe('förra butikens logga', () => {
  beforeEach(reset);

  it('nästa butiks logga ersätter en orörd logga från en annan butik', () => {
    expect(adoptSiteLogo(MORJAS_LOGO, 'https://morjas.com')).toBe('written');
    expect(adoptSiteLogo(ASKET_LOGO, 'https://asket.com')).toBe('written');
    expect(useProfileStore.getState().brandLogo).toBe(ASKET_LOGO);
  });

  it('en logga hon bytt själv står kvar', () => {
    adoptSiteLogo(MORJAS_LOGO, 'https://morjas.com');
    useProfileStore.getState().setBrandLogo('data:image/png;base64,HER-OWN');
    expect(adoptSiteLogo(ASKET_LOGO, 'https://asket.com')).toBe('already-set');
    expect(useProfileStore.getState().brandLogo).toBe('data:image/png;base64,HER-OWN');
  });

  it('samma butik igen släpper ingenting', () => {
    adoptSiteLogo(MORJAS_LOGO, 'https://morjas.com');
    expect(staleImportValues(useProfileStore.getState(), 'https://www.morjas.com/')).toEqual([]);
    expect(releasePreviousImport('https://morjas.com')).toEqual([]);
    expect(useProfileStore.getState().brandLogo).toBe(MORJAS_LOGO);
  });

  it('en ny butik utan egen logga får inte stå med den förra', () => {
    adoptSiteLogo(MORJAS_LOGO, 'https://morjas.com');
    expect(releasePreviousImport('https://asket.com')).toContain('brandLogo');
    expect(useProfileStore.getState().brandLogo).toBe('');
  });

  it('ett kalkylark (ingen adress) släpper ingenting — det är ofta resten av samma butik', () => {
    adoptSiteLogo(MORJAS_LOGO, 'https://morjas.com');
    expect(releasePreviousImport('')).toEqual([]);
    expect(useProfileStore.getState().brandLogo).toBe(MORJAS_LOGO);
  });
});

describe('förra butikens omslagsbild', () => {
  beforeEach(reset);
  const site = (src) => [{ src, w: 1600, h: 1000, kind: 'hero' }];

  it('nästa butiks miljöbild ersätter förra butikens', () => {
    adoptSiteCoverImage(site('https://morjas.com/hero.jpg'), [], [], 'https://morjas.com');
    expect(front().heroImage).toBe('https://morjas.com/hero.jpg');
    adoptSiteCoverImage(site('https://asket.com/hero.jpg'), [], [], 'https://asket.com');
    expect(front().heroImage).toBe('https://asket.com/hero.jpg');
  });

  it('en bild hon valt själv står kvar', () => {
    seedCoverImage([], [], site('https://morjas.com/hero.jpg'), 'https://morjas.com');
    useCatalogPageStore.getState().setPageColors('page_front', { heroImage: 'https://her.example/own.jpg' });
    expect(coverFromOtherShop(front(), 'https://asket.com')).toBe(false);
    adoptSiteCoverImage(site('https://asket.com/hero.jpg'), [], [], 'https://asket.com');
    expect(front().heroImage).toBe('https://her.example/own.jpg');
  });

  it('släpps när en ny butik landar utan egna bilder', () => {
    seedCoverImage([], [], site('https://morjas.com/hero.jpg'), 'https://morjas.com');
    expect(releasePreviousImport('https://asket.com')).toContain('cover');
    expect(front().heroImage).toBe('');
  });
});
