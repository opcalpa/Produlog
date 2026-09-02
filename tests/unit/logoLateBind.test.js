import { describe, it, expect, beforeEach } from 'vitest';
import useProfileStore from '../../src/store/useProfileStore';
import { adoptSiteLogo } from '../../src/lib/afterImport';

// logo-race-wizard (mätt 2026-09-02).
//
// Avläsningen HITTADE loggan — prod-`/api/capture-site` mot goatlane.com ger
// en 136 kB PNG — men wizarden läste `siteIdentity` i klick-ögonblicket och
// aldrig igen. Avläsningen tar 10–40 s, så en snabb användare klickade förbi
// den och blev av med sin logga för alltid; omslaget föll då tillbaka på
// varumärkesnamnet i font-text, vilket såg ut som att hämtningen misslyckats.
//
// Testet vaktar den gardade dörren som gör tidpunkten irrelevant — och de två
// gränser som INTE får glida: hennes egen logga skrivs aldrig över, och en
// andra avläsning blir en no-op i stället för en dubbelskrivning.

beforeEach(() => {
  useProfileStore.setState({ brandLogo: '', brandFieldSources: {} });
});

describe('loggans sen-bindning', () => {
  it('skriver loggan när avläsningen landar — även långt efter klicket', () => {
    expect(adoptSiteLogo('data:image/png;base64,AAAA', 'https://goatlane.com')).toBe(true);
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
    expect(adoptSiteLogo('data:image/png;base64,AAAA', 'https://goatlane.com')).toBe(false);
    expect(useProfileStore.getState().brandLogo).toBe('hennes-egen.svg');
  });

  it('en andra avläsning är en no-op, inte en dubbelskrivning', () => {
    // Exakt det fall sen-bindningen skapar: loggan åkte redan med
    // brandProfile vid generate, och `.then()` kommer efter och vill skriva.
    expect(adoptSiteLogo('a.png', 'https://x.com')).toBe(true);
    expect(adoptSiteLogo('b.png', 'https://x.com')).toBe(false);
    expect(useProfileStore.getState().brandLogo).toBe('a.png');
  });

  it('tom eller blank logga är inget svar att skriva', () => {
    expect(adoptSiteLogo('', 'https://x.com')).toBe(false);
    expect(adoptSiteLogo('   ', 'https://x.com')).toBe(false);
    expect(adoptSiteLogo(undefined, 'https://x.com')).toBe(false);
    expect(useProfileStore.getState().brandLogo).toBe('');
  });
});
