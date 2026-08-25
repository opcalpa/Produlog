import { describe, it, expect } from 'vitest';
import {
  accentChroma, headingCategory, normalizeSignals,
  character, intensity, intensityTier, familyScores, matchCompositions, readSite,
} from '../../src/lib/coverSignals';

// Omslagsvalet är det första en handlare ser av sin egen katalog, och det görs
// av tre tal. Testerna nedan pinnar de tal handoffen faktiskt specificerar —
// och lika viktigt: de tre ställen där en rimlig formel ger FEL svar
// (Sans-typsnitt som lästes som antikva, skrikig accent i en 6 %-ton, och en
// grind som utesluter allt och lämnar användaren utan omslag).

const site = (over = {}) => ({
  headingFont: 'Inter',
  accentColor: '#808080',
  bgColor: '#ffffff',
  signals: {
    radiusPx: 0, shadowBlurPx: 0, inkShare: 0.5,
    heroImageShare: 0, hasOgImage: false, textChars: 0,
  },
  ...over,
});

describe('headingCategory', () => {
  it('läser antikvor som antikvor', () => {
    expect(headingCategory('Fraunces')).toBe('serif');
    expect(headingCategory('Georgia')).toBe('serif');
    expect(headingCategory('PT Serif')).toBe('serif');
  });

  it('låter inte "Sans" i namnet läsas som antikva', () => {
    // "Open Sans" innehåller "sans" men matchar också /serif/ i "…"? Nej — men
    // "Source Sans Serif" och "PT Sans" gör det, och den fällan är hela skälet
    // till att sans vinner när båda orden finns.
    expect(headingCategory('Open Sans')).toBe('sans');
    expect(headingCategory('Source Sans Serif')).toBe('sans');
    expect(headingCategory('Inter')).toBe('sans');
  });

  it('känner igen monospace och tål tomt', () => {
    expect(headingCategory('JetBrains Mono')).toBe('mono');
    expect(headingCategory('')).toBe('sans');
    expect(headingCategory(undefined)).toBe('sans');
  });
});

describe('accentChroma', () => {
  it('ger 0 för grått och högt för mättat', () => {
    expect(accentChroma('#808080')).toBeLessThan(0.02);
    expect(accentChroma('#ff0000')).toBeGreaterThan(0.7);
  });

  it('skiljer på gult och blått som HSL kallar lika mättade', () => {
    // Poängen med OKLCH: ögat läser inte #ffff00 och #0000ff som lika starka.
    expect(accentChroma('#ffff00')).not.toBeCloseTo(accentChroma('#0000ff'), 1);
  });

  it('tål skräp i stället för att kasta', () => {
    expect(accentChroma(null)).toBe(0);
    expect(accentChroma('rgb(1,2,3)')).toBe(0);
  });
});

describe('normalizeSignals', () => {
  it('faller tillbaka på neutrala värden när proben är gammal', () => {
    // capture-site utan `signals` (svar från före 2026-08-26) får aldrig kasta.
    const s = normalizeSignals({ headingFont: 'Inter', accentColor: '#c46a1b' });
    expect(s.whitespace).toBe(0.5);
    expect(s.imageSignal).toBe(0);
    expect(s.accentChroma).toBeGreaterThan(0);
  });

  it('vänder bläckandel till luft', () => {
    expect(normalizeSignals(site({ signals: { inkShare: 0.2 } })).whitespace).toBeCloseTo(0.8, 5);
  });

  it('låter og:image ensam väga lätt', () => {
    const onlyOg = normalizeSignals(site({ signals: { hasOgImage: true, heroImageShare: 0 } }));
    const realHero = normalizeSignals(site({ signals: { hasOgImage: true, heroImageShare: 0.5 } }));
    expect(onlyOg.imageSignal).toBeCloseTo(0.25, 5);
    expect(realHero.imageSignal).toBe(1);
  });
});

describe('character', () => {
  it('är 0 för en helt skarp, rak sajt', () => {
    expect(character(normalizeSignals(site()))).toBe(0);
  });

  it('är 1 när radie, antikva och mjuk skugga alla är i topp', () => {
    const s = normalizeSignals(site({
      headingFont: 'Fraunces',
      signals: { radiusPx: 40, shadowBlurPx: 60, inkShare: 0.5 },
    }));
    expect(character(s)).toBe(1);
  });

  it('mättar radien vid 24 px — en pill-knapp gör inte sajten mjukare än rundad', () => {
    const at24 = character(normalizeSignals(site({ signals: { radiusPx: 24 } })));
    const at999 = character(normalizeSignals(site({ signals: { radiusPx: 999 } })));
    expect(at24).toBe(at999);
    expect(at24).toBeCloseTo(0.5, 5);
  });
});

describe('intensity', () => {
  it('bottnar på 0.06 för en grå, luftig sajt', () => {
    expect(intensity(normalizeSignals(site({ signals: { inkShare: 0 } })))).toBeCloseTo(0.06, 5);
  });

  it('erbjuder ALDRIG poster till en tyst brand (Tekla-testet)', () => {
    // Låg chroma + låg täthet = material, oavsett vad formeln annars ger.
    const quiet = normalizeSignals(site({ accentColor: '#8b8378', signals: { inkShare: 0.15, textChars: 400 } }));
    expect(intensityTier(quiet)).toBe('material');
  });

  it('en INNEHÅLLSRIK men lågmäld sajt är inte högljudd — riktiga tekla.com', () => {
    // Exakt mätvärdena från prod 2026-08-26. Handoffens egen grind
    // (`chroma > 0.6 || density > 0.6`) gav POSTER här, alltså precis det
    // utfall handoffen förbjuder på raden under. Täthet är inte ljudnivå.
    const tekla = normalizeSignals(site({
      headingFont: 'Open Sans',
      accentColor: '#0063a3',
      signals: { radiusPx: 0, shadowBlurPx: 12, inkShare: 0.95, heroImageShare: 0.389, hasOgImage: true, textChars: 5520 },
    }));
    expect(tekla.density).toBeGreaterThan(0.6);   // grinden hade öppnat …
    expect(tekla.accentChroma).toBeLessThan(0.6); // … men färgen är inte skrikig
    expect(intensityTier(tekla)).not.toBe('poster');
  });

  it('släpper fram poster för en skrikig, tät sajt', () => {
    const loud = normalizeSignals(site({ accentColor: '#ff2d00', signals: { inkShare: 0.9, textChars: 9000 } }));
    expect(loud.accentChroma).toBeGreaterThan(0.6);
    expect(intensityTier(loud)).toBe('poster');
  });
});

describe('matchCompositions', () => {
  it('väljer foto-familjen när sajten är bildledd', () => {
    const s = normalizeSignals(site({ signals: { heroImageShare: 0.8, hasOgImage: true, inkShare: 0.7 } }));
    expect(familyScores(s).photo).toBeGreaterThan(familyScores(s).type);
    expect(matchCompositions(s)[0].family).toBe('photo');
  });

  it('utesluter monument när luften inte räcker', () => {
    const dense = normalizeSignals(site({ signals: { inkShare: 0.8 } }));
    expect(matchCompositions(dense, 11).map((c) => c.id)).not.toContain('monument');
  });

  it('utesluter field och wash för en skrikig accent men behåller bar', () => {
    // 6 %-toner av en skrikig färg går leriga; ett solitt band gör det inte.
    const loud = normalizeSignals(site({ accentColor: '#ff2d00' }));
    const ids = matchCompositions(loud, 11).map((c) => c.id);
    expect(ids).not.toContain('field');
    expect(ids).not.toContain('wash');
    expect(ids).toContain('bar');
  });

  it('lämnar aldrig användaren utan omslag', () => {
    // Alla grindar faller samtidigt: tät sajt, ingen bild, skrikig accent.
    const worst = normalizeSignals(site({ accentColor: '#ff2d00', signals: { inkShare: 0.95, textChars: 12000 } }));
    expect(matchCompositions(worst).length).toBeGreaterThan(0);
  });
});

describe('förtroende för avläsningen', () => {
  it('räknar inte webbläsarens ostylade länkblå som varumärkets accent', () => {
    // aesop.com mötte oss med en botvägg 2026-08-26. DOM:ens enda "accent" var
    // #0000ee, som har den högsta chroman i hela mätserien — ett omslag hade
    // valts på en färg sajten aldrig valt.
    const walled = normalizeSignals(site({ accentColor: '#0000ee' }));
    expect(walled.accentChroma).toBe(0);
    expect(normalizeSignals(site({ accentColor: '#ffffff' })).accentChroma).toBe(0);
  });

  it('föreslår ingenting när vi inte såg sajten', () => {
    const walled = readSite(site({
      accentColor: '#0000ee',
      signals: { inkShare: 0.13, heroImageShare: 0.001, textChars: 261 },
    }));
    expect(walled.confident).toBe(false);
    expect(walled.ranked).toEqual([]);
  });

  it('en riktig sida räknas som sedd', () => {
    expect(readSite(site({ signals: { textChars: 5520, heroImageShare: 0.39 } })).confident).toBe(true);
    // Bildtung landningssida med nästan ingen text duger också.
    expect(readSite(site({ signals: { textChars: 80, heroImageShare: 0.6 } })).confident).toBe(true);
  });
});

describe('readSite', () => {
  it('ger hela avläsningen i ett objekt', () => {
    const out = readSite(site({
      headingFont: 'Fraunces', accentColor: '#c46a1b', bgColor: '#f5f2ec',
      signals: { radiusPx: 8, inkShare: 0.3, textChars: 2400 },
    }));
    expect(out).toHaveProperty('signals');
    expect(out).toHaveProperty('character');
    expect(out).toHaveProperty('tier');
    expect(out.ranked.length).toBe(3);
    expect(out.signals.warmPaper).toBeGreaterThan(0.5); // varmt papper
  });
});
