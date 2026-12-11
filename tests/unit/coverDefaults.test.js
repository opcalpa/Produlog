import { describe, it, expect, beforeEach } from 'vitest';
import useCatalogPageStore from '../../src/store/useCatalogPageStore';
import useProfileStore from '../../src/store/useProfileStore';
import { seedCoverText } from '../../src/lib/afterImport';
import { DEFAULT_COVER_EYEBROW, defaultCoverTitle } from '../../src/lib/coverDefaults';
import { defaultSpecialPages } from '../../src/data/catalogDefaults';

// Calle 2026-09-08: omslaget ska möta henne med FÄRDIG text, inte en grå
// uppmaning — "en känsla, inspiration för vad man kan göra". Texten är därför
// ett riktigt värde i sidan, inte en fallback i renderaren: titelns
// fallback-kedja gjorde en gång fältet omöjligt att TÖMMA och krävde en egen
// växel för att repareras (cover-title-toggle). En andra sådan kedja hade
// återinfört exakt den fällan.
describe('omslagets färdiga text', () => {
  beforeEach(() => {
    useCatalogPageStore.setState({ specialPages: defaultSpecialPages() });
    useProfileStore.setState({ brandName: '' });
  });

  it('en ny katalog föds med eyebrown redan skriven', () => {
    expect(defaultSpecialPages().page_front.frontEyebrow).toBe(DEFAULT_COVER_EYEBROW);
  });

  it('titeln är varumärkets namn vid import, utan engelsk tillsats', () => {
    const patch = seedCoverText('GOATLANE');
    expect(patch.frontTitle).toBe('GOATLANE');
    expect(useCatalogPageStore.getState().specialPages.page_front.frontTitle).toBe('GOATLANE');
  });

  it('utan namn står titeln för sig själv — aldrig ordet "Brandname"', () => {
    expect(defaultCoverTitle('')).toBe('The Collection');
    expect(defaultCoverTitle('  ')).toBe('The Collection');
    // En platshållartext som läcker ut i en delad PDF är värre än en tom rad.
    expect(defaultCoverTitle('')).not.toMatch(/brandname/i);
  });

  it('faller tillbaka på profilens namn när anroparen inte skickar något', () => {
    useProfileStore.setState({ brandName: 'Maja Linen Studio' });
    expect(seedCoverText().frontTitle).toBe('Maja Linen Studio');
  });

  it('HENNES text rörs aldrig — varken rubriken eller eyebrown', () => {
    useCatalogPageStore.getState().setPageColors('page_front', {
      frontTitle: 'Höst hos oss', frontEyebrow: 'Nr 4',
    });
    expect(seedCoverText('GOATLANE')).toBe(null);
    const front = useCatalogPageStore.getState().specialPages.page_front;
    expect(front.frontTitle).toBe('Höst hos oss');
    expect(front.frontEyebrow).toBe('Nr 4');
  });

  it('fyller bara det tomma fältet när ett av två är skrivet', () => {
    useCatalogPageStore.getState().setPageColors('page_front', { frontTitle: 'Höst hos oss', frontEyebrow: '' });
    const patch = seedCoverText('GOATLANE');
    expect(patch).toEqual({ frontEyebrow: DEFAULT_COVER_EYEBROW });
    expect(useCatalogPageStore.getState().specialPages.page_front.frontTitle).toBe('Höst hos oss');
  });

  it('butikens egen slogan ersätter vårt förval ovanför titeln, aldrig hennes egen rad', () => {
    useProfileStore.setState({ brandName: 'GOATLANE', tagline: 'For the Golf Course and Beyond' });
    expect(seedCoverText().frontEyebrow).toBe('For the Golf Course and Beyond');
    useCatalogPageStore.setState({ specialPages: defaultSpecialPages() });
    useCatalogPageStore.getState().setPageColors('page_front', { frontEyebrow: 'Höst 2026' });
    expect(seedCoverText()?.frontEyebrow).toBeUndefined();
    useProfileStore.setState({ tagline: 'x'.repeat(61) });
    useCatalogPageStore.setState({ specialPages: defaultSpecialPages() });
    expect(seedCoverText()?.frontEyebrow).toBeUndefined();
    useProfileStore.setState({ tagline: '' });
  });
});
