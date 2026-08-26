import { describe, it, expect } from 'vitest';
import { applyDesignSpec } from '../../src/lib/brandIngest';
import useProfileStore from '../../src/store/useProfileStore';

// Tolkningspanelen (`ingest-interpretation-panel`) renderar `read` — inget mer.
// Testet vaktar ÄRLIGHETEN i den: ett typsnitt sajten bar men vi inte kan ladda
// ska synas som "kunde inte användas", och en logga vi INTE rörde (rutan var
// tagen) får aldrig visas som om den landat. Utan detta blir panelen samma sorts
// kvitto-lögn som PLG-grinden räknar upp fyra av.

describe('applyDesignSpec → read (tolkningen som panelen visar)', () => {
  it('returnerar de avlästa värdena', () => {
    const { read } = applyDesignSpec({
      bgColor: '#f4f1ea', textColor: '#1b2a41', headingColor: '#1b2a41', accentColor: '#c46a1b',
      headingFont: 'Archivo', bodyFont: 'Karla',
    });
    expect(read.paper).toBe('#f4f1ea');
    expect(read.accent).toBe('#c46a1b');
    expect(read.headingFont).toBe('Archivo');
    expect(read.bodyFont).toBe('Karla');
    expect(read.dropped.headingFont).toBe(false);
  });

  it('flaggar ett typsnitt som lästes av men inte går att ladda', () => {
    // byredoSans är en riktig, proprietär webfont — den finns på sajten men kan
    // inte renderas här, och ett tyst fall tillbaka hade blivit Times.
    const { read } = applyDesignSpec({ bgColor: '#fff', headingFont: 'byredoSans' });
    expect(read.headingFont).toBeNull();
    expect(read.dropped.headingFont).toBe(true);
  });

  it('säger att loggan behölls när rutan redan var tagen', () => {
    useProfileStore.getState().setBrandLogo('data:image/svg+xml;base64,MINE');
    const { read } = applyDesignSpec({ bgColor: '#fff', logo: 'data:image/svg+xml;base64,THEIRS' });
    expect(read.logoApplied).toBe(false);
    expect(read.dropped.logo).toBe(true);
  });

  it('rör inte ett fält användaren själv rättat, och säger att det behölls', () => {
    useProfileStore.getState().setBrandColors([{ name: 'Accent', hex: '#ff0066' }]);
    useProfileStore.getState().claimBrandField('accent');
    const { read } = applyDesignSpec(
      { bgColor: '#f4f1ea', accentColor: '#0000ee' },
      { kind: 'url', ref: 'tekla.com' },
    );
    expect(read.accent).toBeNull();
    expect(read.kept).toContain('accent');
    expect(read.paper).toBe('#f4f1ea');
    // Paletten fick inte heller smyga in den blockerade accenten.
    const palette = useProfileStore.getState().brandColors;
    expect(palette.map((c) => c.hex)).not.toContain('#0000ee');
    // …OCH hennes egen accent ska finnas kvar. setBrandColors ersätter hela
    // paletten, så ett skyddat fält som inte bärs vidare försvinner helt —
    // mätt i browsern innan det fixades.
    expect(palette.find((c) => c.name === 'Accent')?.hex).toBe('#ff0066');
  });

  it('skriver in källan i boken för de fält den gav', () => {
    const store = useProfileStore.getState();
    store.brandSources.length = 0;
    applyDesignSpec({ bgColor: '#fff', textColor: '#111' }, { kind: 'url', ref: 'nordbrenn.com' });
    const { brandSources, brandFieldSources } = useProfileStore.getState();
    const last = brandSources[brandSources.length - 1];
    expect(last.kind).toBe('url');
    expect(last.ref).toBe('nordbrenn.com');
    expect(last.gave).toContain('paper');
    expect(brandFieldSources.paper).toBe(last.id);
  });

  it('markerar loggan som tillagd när rutan var tom', () => {
    useProfileStore.getState().setBrandLogo('');
    const { read } = applyDesignSpec({ bgColor: '#fff', logo: 'data:image/svg+xml;base64,THEIRS' });
    expect(read.logoApplied).toBe(true);
    expect(read.dropped.logo).toBe(false);
  });
});
