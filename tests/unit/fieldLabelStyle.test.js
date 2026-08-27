import { describe, it, expect } from 'vitest';
import { fieldLabelStyle, nameStyle, metaStyle } from '../../src/components/catalog/roleTypography';

// Calle 2026-08-27: "om jag klickar på 'Name:' så kan jag ändra size, men det
// är bara på själva name värdet som ändras då, inte själva header värdet Name
// i sig?!" — mätt och sant: etiketten läste bara dokumentets header*-nycklar.

const ds = {
  fontFamily: 'Inter', fontSize: 11, cellColor: '#333',
  headerFontFamily: 'Georgia', headerFontSize: 18, headerBold: true, headerColor: '#111',
  nameFontFamily: 'Inter', nameFontSize: 13, nameFontWeight: '600', nameColor: '#222',
  metaFontSize: 10, metaColor: '#555',
};

describe('fieldLabelStyle', () => {
  it('utan läge är det EXAKT som förut — dokumentets rubrikstil', () => {
    const s = fieldLabelStyle(ds, 'name');
    expect(s).toEqual({ fontFamily: 'Georgia', fontSize: '18px', fontWeight: 'bold', color: '#111' });
    // Det var det här Calle såg: 18 px rubrik bredvid ett 13 px värde.
    expect(s.fontSize).not.toBe(nameStyle(ds).fontSize);
  });

  it('🔑 "Som värdet": etiketten tar värdets typsnitt, storlek, vikt och färg', () => {
    const d = { ...ds, fieldLabelMode: 'match' };
    const n = nameStyle(d);
    expect(fieldLabelStyle(d, 'name')).toEqual({ fontFamily: n.fontFamily, fontSize: n.fontSize, fontWeight: n.fontWeight, color: n.color });
    const m = metaStyle(d);
    expect(fieldLabelStyle(d, 'meta').fontSize).toBe(m.fontSize);
    // …och per ROLL: namnets etikett följer namnet, SKU:ns etikett följer metan.
    expect(fieldLabelStyle(d, 'name').fontSize).not.toBe(fieldLabelStyle(d, 'meta').fontSize);
  });

  it('"Egen": storlek/vikt/färg är egna, familjen ärvs från värdet', () => {
    const d = { ...ds, fieldLabelMode: 'custom', fieldLabelFontSize: 9, fieldLabelBold: false, fieldLabelColor: '#999' };
    expect(fieldLabelStyle(d, 'meta')).toEqual({ fontFamily: 'Inter', fontSize: '9px', fontWeight: '400', color: '#999' });
    // Utan egna värden faller varje del tillbaka på värdet — aldrig på ingenting.
    const e = { ...ds, fieldLabelMode: 'custom' };
    expect(fieldLabelStyle(e, 'meta').fontSize).toBe(metaStyle(e).fontSize);
    expect(fieldLabelStyle(e, 'meta').fontWeight).toBe('700');
  });

  it('ett okänt läge beter sig som förut, inte som ett fel', () => {
    expect(fieldLabelStyle({ ...ds, fieldLabelMode: 'nonsens' }, 'name').fontSize).toBe('18px');
    expect(fieldLabelStyle(undefined, 'name')).toBeTruthy();
  });

  it('skiftläget ligger utanför lägena — gäller i alla tre', () => {
    for (const mode of ['header', 'match', 'custom']) {
      expect(fieldLabelStyle({ ...ds, fieldLabelMode: mode, fieldLabelTransform: 'uppercase' }, 'name').textTransform).toBe('uppercase');
      // 'none' och saknat = som skrivet, ingen CSS alls.
      expect(fieldLabelStyle({ ...ds, fieldLabelMode: mode, fieldLabelTransform: 'none' }, 'name').textTransform).toBeUndefined();
      expect(fieldLabelStyle({ ...ds, fieldLabelMode: mode }, 'name').textTransform).toBeUndefined();
    }
  });
});
