import { describe, it, expect, vi } from 'vitest';
import { readSite, presetForSite, siteStyleTraits, darkness, normalizeSignals } from '../../src/lib/coverSignals';
import { STYLE_PRESETS } from '../../src/lib/onboardingStyle';
import { resolveVibe } from '../../src/agent/vibeRules';
import goatlane from '../fixtures/stores/goatlane/domStyles.json';
import tekla from '../fixtures/stores/tekla/domStyles.json';
import stutterheim from '../fixtures/stores/stutterheim/domStyles.json';

// Bryggan som gör URL-only till ett riktigt val (`signals-fill-empty-vibe`).
// Före den föll `resolveVibe('')` till `nordic-minimal` "som standard" för
// VARJE butik — vi mätte sajtens form i samma svar och slängde den. Testerna
// nedan pinnar de gränser valet faktiskt hänger på, och de två fall där ett
// självsäkert svar vore värre än dagens standard.

// En sajt som proben faktiskt SÅG: textmängden är det som öppnar `confident`.
const site = (o = {}) => ({
  headingFont: 'Inter', bodyFont: 'Inter', bgColor: '#ffffff', textColor: '#111111',
  accentColor: '#333333',
  ...o,
  signals: { textChars: 3000, inkShare: 0.3, radiusPx: 0, shadowBlurPx: 0, heroImageShare: 0.2, ...(o.signals || {}) },
});

describe('darkness', () => {
  it('är 0 för okänd bakgrund — aldrig ett svart uppslag på en gissning', () => {
    expect(darkness(undefined)).toBe(0);
    expect(darkness('rgba(0,0,0,0)')).toBe(0);
  });
  it('skiljer svart papper från vitt', () => {
    expect(darkness('#000000')).toBe(1);
    expect(darkness('#ffffff')).toBe(0);
    expect(darkness('#14261a')).toBeGreaterThan(0.9); // goatlanes mörkgröna
  });
});

// ── RIKTIGA BUTIKER (frysta 2026-09-07 ur prods capture-site) ─────────────
//
// 🔑 DE HÄR TRE FÄLLDE DET FÖRSTA TRÄDET. Det byggdes på `tier` och `density`,
// och gav tokyo på ALLA TRE — för varje butik möter besökaren en helskärms-
// hero, så bläckandelen är mättad (luft 0.18 / 0.05 / 0.00) och intensiteten
// hamnar i `intensityTier`s breda mellanband. Ett träd som mäter något varje
// butik har lika mycket av väljer ingenting. Testet står kvar som vakt: går de
// tre mot samma preset igen har diskrimineringen gått förlorad på nytt.
describe('presetForSite på riktiga butiker', () => {
  it('goatlane läser antikvan (Minion) och får apothecary — inte standardmallen', () => {
    // Kortets krav: goatlane ska INTE hamna på nordic-minimal, dit tom vibe
    // föll för varje butik före bryggan.
    expect(presetForSite(readSite(goatlane))).toBe('apothecary');
    expect(presetForSite(readSite(goatlane))).not.toBe('scandi');
  });

  it('stutterheim: svartvit sans + stor bild → tokyo', () => {
    expect(presetForSite(readSite(stutterheim))).toBe('tokyo');
  });

  it('tekla: sval kulör i sans → scandi', () => {
    expect(presetForSite(readSite(tekla))).toBe('scandi');
  });

  it('tre butiker → tre olika mallar (annars mäter vi inget)', () => {
    const picks = [goatlane, tekla, stutterheim].map((d) => presetForSite(readSite(d)));
    expect(new Set(picks).size).toBe(3);
  });

  it('alla tre är säkra avläsningar — annars säger testerna ovan ingenting', () => {
    for (const d of [goatlane, tekla, stutterheim]) expect(readSite(d).confident).toBe(true);
  });
});

describe('presetForSite', () => {
  it('säger null när avläsningen inte är säker — botväggen ska inte välja mall', () => {
    // Samma grind som omslagsvalet: en samtyckesruta läser som maximal luft.
    const wall = readSite(site({ signals: { textChars: 120, heroImageShare: 0 } }));
    expect(wall.confident).toBe(false);
    expect(presetForSite(wall)).toBe(null);
    expect(presetForSite(null)).toBe(null);
  });

  it('mörkt papper vinner över allt annat', () => {
    const dark = readSite(site({ bgColor: '#0d0d0d', accentColor: '#d6ff3f', signals: { inkShare: 0.6 } }));
    expect(presetForSite(dark)).toBe('noir');
  });

  it('stark färg + intensitet → editorial', () => {
    const loud = readSite(site({ accentColor: '#e2231a', signals: { inkShare: 0.7, textChars: 6000 } }));
    expect(presetForSite(loud)).toBe('editorial');
  });

  it('antikva + dämpad färg → apothecary; antikva + stark färg → editorial', () => {
    const calm = readSite(site({ headingFont: 'Canela', accentColor: '#6b7f6e', signals: { inkShare: 0.2, textChars: 1200 } }));
    expect(presetForSite(calm)).toBe('apothecary');
    const loudSerif = readSite(site({ headingFont: 'Playfair Display', accentColor: '#c8102e' }));
    expect(presetForSite(loudSerif)).toBe('editorial');
  });

  it('varmt papper → warm', () => {
    const warm = readSite(site({ bgColor: '#f6ece0', accentColor: '#8a6a4a', signals: { inkShare: 0.25 } }));
    expect(presetForSite(warm)).toBe('warm');
  });

  it('mono-rubrik → tokyo', () => {
    const tech = readSite(site({ headingFont: 'JetBrains Mono', signals: { inkShare: 0.25 } }));
    expect(presetForSite(tech)).toBe('tokyo');
  });

  it('sval kulör i sans → scandi (dagens standardmall, nu vald för att sajten säger det)', () => {
    // #4a5a6a hade varit fel prov: en skiffergrå ton är nästan omålad (chroma
    // < 0.15) och hör till precisions-grenen. Kulören måste synas för att rösta.
    const nordic = readSite(site({ bgColor: '#ffffff', accentColor: '#2f6fb5', signals: { inkShare: 0.25 } }));
    expect(presetForSite(nordic)).toBe('scandi');
  });

  it('nästan omålad sans → tokyo, inte scandi', () => {
    const mono = readSite(site({ accentColor: '#1a1a1a' }));
    expect(presetForSite(mono)).toBe('tokyo');
  });

  it('varje id den kan returnera finns i STYLE_PRESETS', () => {
    // Filen är ren data utan importer och returnerar en sträng — kopplingen
    // till presetlistan vaktas här i stället.
    const ids = new Set(STYLE_PRESETS.map((p) => p.id));
    const cases = [
      site({ bgColor: '#0d0d0d' }),
      site({ accentColor: '#e2231a', signals: { inkShare: 0.7, textChars: 6000 } }),
      site({ headingFont: 'Canela', accentColor: '#6b7f6e', signals: { inkShare: 0.2, textChars: 1200 } }),
      site({ bgColor: '#f6ece0', accentColor: '#8a6a4a' }),
      site({ headingFont: 'JetBrains Mono' }),
      site(),
    ];
    for (const c of cases) {
      const id = presetForSite(readSite(c));
      expect(id, JSON.stringify(c.bgColor)).not.toBe(null);
      expect(ids.has(id)).toBe(true);
    }
  });
});

describe('siteStyleTraits', () => {
  it('ger högst tre drag, på svenska som resten av besluts-skälen', () => {
    const sig = normalizeSignals(site({ headingFont: 'Canela', bgColor: '#0d0d0d', accentColor: '#e2231a', signals: { inkShare: 0.8, textChars: 6000 } }));
    const traits = siteStyleTraits(sig);
    expect(traits.length).toBeLessThanOrEqual(3);
    expect(traits[0]).toBe('mörkt papper');
    expect(siteStyleTraits(null)).toEqual([]);
  });
});

// Sajtvägen skickar presetens EGEN vibe-text in i motorn (så `resolveVibe`
// väljer mallen och skriver skälet) och presetets id till `applyStylePreset`
// (så paletten följer med) — exakt de två värdena ett klick på stilkortet
// skickar. Pariteten hänger därför på att texten och kortet pekar på SAMMA
// mall: gör de inte det väljer motorn mall A, presetet skriver över med B, och
// beslutsraden i granskningsrälsen påstår något katalogen inte gör.
describe('preset ↔ motor-paritet', () => {
  it('varje presets vibe-text löser till presetets egen mall', () => {
    for (const p of STYLE_PRESETS) {
      expect(resolveVibe(p.vibe).templateId, p.id).toBe(p.templateId);
    }
  });
});

// Signalerna mäts på servern och vägs i coverSignals — men fram till
// 2026-09-07 byggdes `spec` fält för fält i `captureSiteDesign`, och `signals`
// stod inte med. Hela bryggan hade då fallit tyst till "osäker avläsning" och
// varje butik fått standardmallen ändå: exakt den defektklass som loggan,
// brand story-sidan och kontaktuppgifterna redan kostat oss (vi hämtar det,
// det når aldrig fram). Vakten hör hemma här, i klientens läsväg.
describe('captureSiteDesign bär signalerna hela vägen till spec', () => {
  it('DOM-grenen (den generate-vägen kör, skipVlm) tar med signals', async () => {
    const { captureSiteDesign } = await import('../../src/lib/brandIngest');
    vi.stubGlobal('fetch', async () => ({
      ok: true, status: 200,
      json: async () => ({ screenshotBase64: null, domStyles: goatlane }),
    }));
    const { spec } = await captureSiteDesign('https://goatlane.com', { skipVlm: true });
    expect(spec.signals).toMatchObject(goatlane.signals);
    // Råa typsnittsnamn rider med — den renderbara `headingFont` har passerat
    // grinden som kastar familjer vi inte kan rita, och goatlanes antikva är
    // en sådan. Utan råvärdet läser bryggan sajten som sans.
    expect(spec.headingFont).toBe('Inter');
    expect(spec.signals.headingFontRaw).toBe('minion-3-subhead');
    // Och den läses av samma väg som wizarden använder.
    expect(presetForSite(readSite(spec))).toBe('apothecary');
    vi.unstubAllGlobals();
  });
});
