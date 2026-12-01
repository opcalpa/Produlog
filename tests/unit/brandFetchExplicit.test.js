import { describe, it, expect, beforeEach } from 'vitest';
import useProfileStore from '../../src/store/useProfileStore';
import { adoptSiteLogo, adoptSiteColours } from '../../src/lib/afterImport';
import { SEED, USER } from '../../src/lib/brandSources';

// Kort brand-fetch-look-vs-identity (dom 2026-12-01): Varumärke → "Hämta mina
// färger, typsnitt och logga" går importens väg med `explicit: true`. Hon bad om
// det, så en tidigare avläsning får bytas. Två gränser får aldrig glida: det hon
// själv valt skrivs aldrig över, och ett demos egen logga står kvar.

const SPEC = { bgColor: '#ffffff', textColor: '#1f1f1f', accentColor: '#33383c' };

beforeEach(() => {
  useProfileStore.setState({ brandLogo: '', brandColors: [], brandFieldSources: {}, brandSources: [] });
});

describe('uttrycklig hämtning: loggan', () => {
  it('byter en logga som en tidigare avläsning satt', () => {
    adoptSiteLogo('data:image/png;base64,FORST', 'https://forsta.se');
    expect(adoptSiteLogo('data:image/png;base64,ANDRA', 'https://andra.se', { explicit: true })).toBe('written');
    expect(useProfileStore.getState().brandLogo).toBe('data:image/png;base64,ANDRA');
  });

  it('låter ett demos egen logga stå kvar', () => {
    useProfileStore.setState({ brandLogo: '/demo-assets/maja/logo.svg', brandFieldSources: { logo: SEED } });
    expect(adoptSiteLogo('data:image/png;base64,AAAA', 'https://goatlane.com', { explicit: true })).toBe('seed-kept');
    expect(useProfileStore.getState().brandLogo).toBe('/demo-assets/maja/logo.svg');
  });

  it('skriver aldrig över en logga hon själv valt', () => {
    useProfileStore.setState({ brandLogo: 'hennes.svg', brandFieldSources: { logo: USER } });
    expect(adoptSiteLogo('data:image/png;base64,AAAA', 'https://goatlane.com', { explicit: true })).toBe('owned-by-user');
    expect(useProfileStore.getState().brandLogo).toBe('hennes.svg');
  });
});

describe('uttrycklig hämtning: färgerna', () => {
  it('byter ett demos färger (seed), som importen annars lämnar', () => {
    useProfileStore.setState({
      brandColors: [{ name: 'Ink', hex: '#0e0e0e' }],
      brandFieldSources: { paper: SEED, text: SEED, accent: SEED },
    });
    expect(adoptSiteColours(SPEC, 'https://goatlane.com')).toBe('owned-by-user');
    expect(adoptSiteColours(SPEC, 'https://goatlane.com', { explicit: true })).toBe('written');
    expect(useProfileStore.getState().brandColors.map((c) => c.hex)).toEqual(['#ffffff', '#1f1f1f', '#33383c']);
  });

  it('skriver aldrig över färger hon själv valt', () => {
    useProfileStore.setState({ brandColors: [{ name: 'Hennes', hex: '#123456' }], brandFieldSources: { accent: USER } });
    expect(adoptSiteColours(SPEC, 'https://goatlane.com', { explicit: true })).toBe('owned-by-user');
    expect(useProfileStore.getState().brandColors[0].hex).toBe('#123456');
  });
});
