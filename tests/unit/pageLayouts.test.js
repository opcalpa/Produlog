import { describe, it, expect } from 'vitest';
import { PAGE_LAYOUTS, layoutOf, layoutKeyOf } from '../../src/lib/pageLayouts.js';

// Upplägg per sidtyp (kort `page-type-dispositions`). Calle: "ändra
// malldisposition för alla enskilda sidtyper … utan att hela katalog-templaten
// behöver ändras."
//
// Kaskaden ÄR funktionen: sidan vinner över mallen, mallen över regeln. Går den
// sönder blir symptomet inte ett fel utan något värre — en användare som väljer
// ett upplägg och ser mallens.

describe('upplägg per sidtyp', () => {
  it('sidans eget val vinner över mallens default', () => {
    expect(layoutOf('toc', { tocLayout: 'register' }, { tocLayout: '' })).toBe('register');
  });

  it('mallen sätter sidtypens default när sidan inte valt något', () => {
    // Det här var HELA poängen med registret: förut läste renderarna bara
    // sidans nyckel, så en mall kunde inte ha en egen form på sina specialsidor.
    expect(layoutOf('brand', {}, { brandLayout: 'portrait' })).toBe('portrait');
  });

  it('faller tillbaka på renderarens egen regel när ingen valt något', () => {
    // Regeln skickas IN, inte lagras i registret: Brand Story väljer image-top
    // bara när det finns en bild, och den kunskapen hör hemma hos sidan.
    expect(layoutOf('brand', {}, {}, 'text-only')).toBe('text-only');
  });

  it('ett tomt val betyder "följ mallen", inte "inget upplägg"', () => {
    expect(layoutOf('back', { backLayout: '' }, { backLayout: 'quiet' })).toBe('quiet');
  });

  it('en okänd sidtyp ger tillbaka regeln i stället för att kasta', () => {
    expect(layoutOf('nonsens', { x: 1 }, { y: 2 }, 'fallback')).toBe('fallback');
    expect(layoutKeyOf('nonsens')).toBeNull();
  });

  it('varje sidtyp har en EGEN nyckel — baksidan delade coverLayout med framsidan', () => {
    const keys = Object.values(PAGE_LAYOUTS).map((c) => c.key);
    expect(new Set(keys).size).toBe(keys.length);
    // Konkret regressionsvakt för just den kopplingen: att välja omslagets
    // arketyp fick baksidan att byta form med.
    expect(layoutOf('back', { coverLayout: 'panel' }, {})).toBe('');
  });

  it('alla fem sidtyper har minst två arketyper — annars är väljaren en lögn', () => {
    for (const [type, cfg] of Object.entries(PAGE_LAYOUTS)) {
      expect(cfg.options.length, `${type} måste ha något att välja mellan`).toBeGreaterThan(1);
      expect(cfg.titleKey, `${type} saknar rubrik`).toBeTruthy();
      for (const o of cfg.options) expect(typeof o.label, `${type}/${o.v} saknar i18n-nyckel`).toBe('string');
    }
  });

  it('arketyp-värden är unika inom sin sidtyp', () => {
    for (const [type, cfg] of Object.entries(PAGE_LAYOUTS)) {
      const vs = cfg.options.map((o) => o.v);
      expect(new Set(vs).size, `${type} har dubbletter`).toBe(vs.length);
    }
  });
});
