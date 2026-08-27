import { describe, it, expect } from 'vitest';
import {
  nameStyle, priceStyle, metaStyle, descStyle, eyebrowStyle, fieldLabelStyle,
  cardTextSizePx, scopedCardStyles, cardBoxStyle,
} from '../../src/components/catalog/roleTypography';
import { cardTextMeta, cardBoxOverride, CARD_META_KEYS } from '../../src/lib/catalogOverrides';

// Kortets fem texter ska kunna växa TILLSAMMANS (kort
// `product-card-typography-scale`). Två nycklar: `cardTextScale` (multiplikator,
// hierarkin överlever) och `cardTextUniform` (ett tillstånd, alla på samma tal).
//
// Det farligaste med den här ändringen är inte att skalan räknar fel — det är
// att den ändrar något när den INTE ska. Därför står nollregressionen först.

const BASE = {
  fontFamily: 'Inter', fontSize: 12,
  nameFontSize: 16, priceFontSize: 14, metaFontSize: 10, descFontSize: 11, eyebrowFontSize: 8,
};

describe('nollregression — utan nycklar ändras ingenting', () => {
  it('alla fem roller ger exakt samma px-strängar som utan skala', () => {
    expect(nameStyle(BASE).fontSize).toBe('16px');
    expect(priceStyle(BASE).fontSize).toBe('14px');
    expect(metaStyle(BASE).fontSize).toBe('10px');
    expect(descStyle(BASE).fontSize).toBe('11px');
    expect(eyebrowStyle(BASE).fontSize).toBe('8px');
  });

  it('kaskadens fallbacks är orörda (name → header → body)', () => {
    expect(nameStyle({ fontSize: 12, headerFontSize: 15 }).fontSize).toBe('15px');
    expect(nameStyle({ fontSize: 12 }).fontSize).toBe('12px');
    // descs 0.85-fallback ska fortfarande gälla när descFontSize saknas
    expect(descStyle({ fontSize: 12 }).fontSize).toBe('10px');
    expect(eyebrowStyle({}).fontSize).toBe('8px');
  });

  it('cardBoxStyle ger tomt utan nycklar — mallens kort rörs inte', () => {
    expect(cardBoxStyle({})).toEqual({});
    expect(cardBoxStyle(BASE)).toEqual({});
  });

  it('scopedCardStyles returnerar SAMMA referens utan kort-skala', () => {
    expect(scopedCardStyles(BASE, null)).toBe(BASE);
    expect(scopedCardStyles(BASE, {})).toBe(BASE);
    expect(scopedCardStyles(BASE, { cardTextScale: null })).toBe(BASE);
  });
});

describe('cardTextScale — multiplikatorn', () => {
  it('skalar alla fem roller proportionellt, så hierarkin står kvar', () => {
    const ds = { ...BASE, cardTextScale: 1.5 };
    expect(nameStyle(ds).fontSize).toBe('24px');
    expect(priceStyle(ds).fontSize).toBe('21px');
    expect(metaStyle(ds).fontSize).toBe('15px');
    expect(descStyle(ds).fontSize).toBe('17px'); // 11 × 1.5 = 16.5 → 17
    expect(eyebrowStyle(ds).fontSize).toBe('12px');
  });

  it('klampas till 0.5–2 så en tappad nolla inte spränger sidan', () => {
    expect(cardTextSizePx({ cardTextScale: 99 }, 10)).toBe('20px');
    expect(cardTextSizePx({ cardTextScale: 0.01 }, 10)).toBe('5px');
    expect(cardTextSizePx({ cardTextScale: 'trasig' }, 10)).toBe('10px');
  });
});

describe('cardTextUniform — tillståndet', () => {
  it('ger alla roller samma tal', () => {
    const ds = { ...BASE, cardTextUniform: 13 };
    expect(nameStyle(ds).fontSize).toBe('13px');
    expect(priceStyle(ds).fontSize).toBe('13px');
    expect(metaStyle(ds).fontSize).toBe('13px');
    expect(descStyle(ds).fontSize).toBe('13px');
    expect(eyebrowStyle(ds).fontSize).toBe('13px');
  });

  it('är ett TILLSTÅND — slår man av det kommer skillnaderna tillbaka', () => {
    const on = { ...BASE, cardTextUniform: 13 };
    const off = { ...BASE, cardTextUniform: null };
    expect(nameStyle(on).fontSize).toBe('13px');
    expect(nameStyle(off).fontSize).toBe('16px');
    expect(metaStyle(off).fontSize).toBe('10px');
  });

  it('kombineras med skalan', () => {
    expect(nameStyle({ ...BASE, cardTextUniform: 10, cardTextScale: 1.2 }).fontSize).toBe('12px');
  });
});

describe('två lager — Alla kort × Bara detta kort', () => {
  it('multiplicerar dokumentets skala med kortets egen', () => {
    const ds = { ...BASE, cardTextScale: 1.15 };
    const eff = scopedCardStyles(ds, { cardTextScale: 1.2 });
    // 16 × 1.15 × 1.2 = 22.08 → 22
    expect(nameStyle(eff).fontSize).toBe('22px');
  });

  it('kortets uniform vinner över dokumentets', () => {
    const eff = scopedCardStyles({ ...BASE, cardTextUniform: 20 }, { cardTextUniform: 9 });
    expect(nameStyle(eff).fontSize).toBe('9px');
  });

  it('lämnar dokumentets nycklar orörda (ingen mutation)', () => {
    const ds = { ...BASE, cardTextScale: 1.15 };
    scopedCardStyles(ds, { cardTextScale: 1.2 });
    expect(ds.cardTextScale).toBe(1.15);
  });
});

describe('etiketten följer sin regel', () => {
  it('"Som värdet" skalas med, eftersom den ÄR värdets storlek', () => {
    const ds = { ...BASE, fieldLabelMode: 'match', cardTextScale: 1.5 };
    expect(fieldLabelStyle(ds, 'name').fontSize).toBe('24px');
  });

  it('"Rubrik" (default) skalas INTE — det är dokumentets rubrikstil, inte korttext', () => {
    const ds = { ...BASE, headerFontSize: 9, cardTextScale: 1.5 };
    expect(fieldLabelStyle(ds, 'name').fontSize).toBe('9px');
  });

  it('"Egen" med eget px är slutgiltig; utan eget px följer den värdet', () => {
    const fixed = { ...BASE, fieldLabelMode: 'custom', fieldLabelFontSize: 20, cardTextScale: 1.5 };
    expect(fieldLabelStyle(fixed, 'name').fontSize).toBe('20px');
    const loose = { ...BASE, fieldLabelMode: 'custom', cardTextScale: 1.5 };
    expect(fieldLabelStyle(loose, 'name').fontSize).toBe('24px');
  });
});

describe('meta-nycklarna når aldrig en CSS-spread', () => {
  it('cardTextMeta plockar ut dem ur kortets override', () => {
    const o = { 'row-7::card': { role: 'productCard', overrides: { backgroundColor: '#fff', cardTextScale: 1.2 } } };
    expect(cardTextMeta(o, 'row-7::card')).toEqual({ cardTextScale: 1.2, cardTextUniform: undefined });
    expect(cardTextMeta(o, 'row-8::card')).toBeUndefined();
  });

  it('cardBoxOverride strippar dem men behåller resten', () => {
    const o = { 'row-7::card': { role: 'productCard', overrides: { backgroundColor: '#fff', cardTextScale: 1.2 } } };
    const box = cardBoxOverride(o, 'row-7::card');
    expect(box).toEqual({ backgroundColor: '#fff' });
    CARD_META_KEYS.forEach((k) => expect(box).not.toHaveProperty(k));
  });

  it('returnerar SAMMA referens när det inte finns något att strippa', () => {
    const inner = { backgroundColor: '#fff' };
    const o = { 'row-7::card': { role: 'productCard', overrides: inner } };
    expect(cardBoxOverride(o, 'row-7::card')).toBe(inner);
  });
});
