import { describe, it, expect, beforeEach } from 'vitest';
import useProfileStore from '../../src/store/useProfileStore';
import { adoptSiteLogo } from '../../src/lib/afterImport';
import { SEED, USER } from '../../src/lib/brandSources';

// logo-race-wizard (mätt 2026-09-02) + ur-cover-logo-missing-goatlane (rot mätt
// 2026-09-03).
//
// Avläsningen HITTADE loggan — prod-`/api/capture-site` mot goatlane.com ger
// en 136 kB PNG — men wizarden läste `siteIdentity` i klick-ögonblicket och
// aldrig igen. Avläsningen tar 10–40 s, så en snabb användare klickade förbi
// den och blev av med sin logga för alltid; omslaget föll då tillbaka på
// varumärkesnamnet i font-text, vilket såg ut som att hämtningen misslyckats.
//
// Testet vaktar den gardade dörren som gör tidpunkten irrelevant — och de tre
// gränser som INTE får glida: hennes egen logga skrivs aldrig över, en andra
// avläsning blir en no-op i stället för en dubbelskrivning, och VÅR EGEN
// demo-seed får aldrig räknas som hennes val.

beforeEach(() => {
  useProfileStore.setState({ brandLogo: '', brandFieldSources: {}, brandSources: [] });
});

describe('loggans sen-bindning', () => {
  it('skriver loggan när avläsningen landar — även långt efter klicket', () => {
    expect(adoptSiteLogo('data:image/png;base64,AAAA', 'https://goatlane.com')).toBe('written');
    expect(useProfileStore.getState().brandLogo).toBe('data:image/png;base64,AAAA');
  });

  it('för källboken, så panelen kan visa VARIFRÅN loggan kom', () => {
    adoptSiteLogo('data:image/png;base64,AAAA', 'https://goatlane.com');
    const { brandFieldSources, brandSources } = useProfileStore.getState();
    // `brandFieldSources.logo` är ett ID in i `brandSources` — källan bor på
    // ETT ställe och fälten pekar dit, så samma import inte lagras två gånger.
    const id = brandFieldSources?.logo;
    expect(id).toBeTruthy();
    const source = brandSources.find((s) => s.id === id);
    expect(source).toBeTruthy();
    expect(source.kind).toBe('url');
    expect(source.ref).toContain('goatlane.com');
  });

  it('skriver ALDRIG över en logga som redan är satt — hennes val vinner', () => {
    useProfileStore.setState({ brandLogo: 'hennes-egen.svg' });
    expect(adoptSiteLogo('data:image/png;base64,AAAA', 'https://goatlane.com')).toBe('already-set');
    expect(useProfileStore.getState().brandLogo).toBe('hennes-egen.svg');
  });

  it('och aldrig över ett fält hon uttryckligen tagit ägarskap över', () => {
    useProfileStore.setState({ brandLogo: '', brandFieldSources: { logo: USER } });
    expect(adoptSiteLogo('data:image/png;base64,AAAA', 'https://goatlane.com')).toBe('owned-by-user');
    expect(useProfileStore.getState().brandLogo).toBe('');
  });

  it('en andra avläsning är en no-op, inte en dubbelskrivning', () => {
    // Exakt det fall sen-bindningen skapar: loggan åkte redan med
    // brandProfile vid generate, och `.then()` kommer efter och vill skriva.
    expect(adoptSiteLogo('a.png', 'https://x.com')).toBe('written');
    expect(adoptSiteLogo('b.png', 'https://x.com')).toBe('already-set');
    expect(useProfileStore.getState().brandLogo).toBe('a.png');
  });

  it('tom eller blank logga är inget svar att skriva', () => {
    expect(adoptSiteLogo('', 'https://x.com')).toBe('empty');
    expect(adoptSiteLogo('   ', 'https://x.com')).toBe('empty');
    expect(adoptSiteLogo(undefined, 'https://x.com')).toBe('empty');
    expect(useProfileStore.getState().brandLogo).toBe('');
  });
});

// 🔑 ROTEN, mätt i Calles konsol 2026-09-03: `brandLogo` bar 26 tecken —
// `/demo-assets/maja/logo.svg` på tecknet — medan den avlästa var 136 638.
// Vakten "redan satt" fyrade alltså på VÅR EGEN demo-seed, och `källa:
// undefined` bevisade att användaren aldrig valt den.
describe('demo-seedens logga är vår, inte hennes', () => {
  it('den avlästa loggan VINNER över en seed-logga som ligger kvar', () => {
    // Fallet på disk hos användare som redan sitter fast: värdet är seedat men
    // källboken är tom (seeden märkte ingenting när profilen skrevs).
    useProfileStore.setState({ brandLogo: '/demo-assets/maja/logo.svg', brandFieldSources: {} });
    expect(adoptSiteLogo('data:image/png;base64,GOAT', 'https://goatlane.com')).toBe('written');
    expect(useProfileStore.getState().brandLogo).toBe('data:image/png;base64,GOAT');
  });

  it('samma sak när seeden märkt sitt fält i källboken', () => {
    useProfileStore.setState({ brandLogo: '/demo-assets/nordbrenn/logo.svg', brandFieldSources: { logo: SEED } });
    expect(adoptSiteLogo('data:image/png;base64,GOAT', 'https://goatlane.com')).toBe('written');
    expect(useProfileStore.getState().brandLogo).toBe('data:image/png;base64,GOAT');
  });

  it('men hennes egen uppladdning FÖRLORAR — även utan post i källboken', () => {
    // Skyddet för loggor som laddades upp INNAN källboken fanns: fältet är
    // herrelöst (`undefined`), men värdet är inte vårt, alltså är det hennes.
    useProfileStore.setState({ brandLogo: 'data:image/png;base64,HENNES', brandFieldSources: {} });
    expect(adoptSiteLogo('data:image/png;base64,GOAT', 'https://goatlane.com')).toBe('already-set');
    expect(useProfileStore.getState().brandLogo).toBe('data:image/png;base64,HENNES');
  });

  it('och en seed-logga hon uttryckligen behållit är hennes', () => {
    useProfileStore.setState({ brandLogo: '/demo-assets/maja/logo.svg', brandFieldSources: { logo: USER } });
    expect(adoptSiteLogo('data:image/png;base64,GOAT', 'https://goatlane.com')).toBe('owned-by-user');
    expect(useProfileStore.getState().brandLogo).toBe('/demo-assets/maja/logo.svg');
  });
});

// Den andra halvan av kortet: en skrivning som inte når disken får inte se ut
// som en lyckad. Kvittoraden i onboardingen läser den här returen.
describe('kvotfel tigs inte ihjäl', () => {
  it('rapporterar storage-failed när localStorage vägrar', () => {
    const real = localStorage.setItem;
    localStorage.setItem = () => { const e = new Error('QuotaExceededError'); e.name = 'QuotaExceededError'; throw e; };
    try {
      expect(adoptSiteLogo('data:image/png;base64,GOAT', 'https://goatlane.com')).toBe('storage-failed');
      // Värdet ligger kvar i minnet — katalogen visar loggan i det här passet,
      // men användaren har fått veta att den inte överlever en omladdning.
      expect(useProfileStore.getState().brandLogo).toBe('data:image/png;base64,GOAT');
    } finally {
      localStorage.setItem = real;
    }
  });
});
