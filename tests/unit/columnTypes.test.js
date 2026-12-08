import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { COLUMN_TYPES, columnTypeIdOf, columnTypeOf, FORM_NEW_COLUMN_TYPES } from '../../src/lib/columnTypes';
import { translations } from '../../src/i18n/translations';

// Kort tbl-column-types-one-list: en lista över kolumnsorter, läst av alla ytor.
describe('kolumnsorterna', () => {
  it('varje sort har namn på båda språken', () => {
    for (const c of COLUMN_TYPES) {
      expect(translations.en[c.label], c.id).toBeTruthy();
      expect(translations.sv[c.label], c.id).toBeTruthy();
    }
  });

  it('rollen vinner över datatypen, och okända typer blir text', () => {
    expect(columnTypeIdOf({ type: 'text', role: 'category-2' })).toBe('category');
    expect(columnTypeIdOf({ type: 'text', role: 'collection-1' })).toBe('collection');
    expect(columnTypeIdOf({ type: 'text', role: 'accessory-of' })).toBe('accessory');
    expect(columnTypeIdOf({ type: 'image' })).toBe('image-library');
    expect(columnTypeIdOf({ type: 'colors' })).toBe('colors');
    expect(columnTypeIdOf({ type: 'whatever' })).toBe('text');
    expect(columnTypeOf({ type: 'price' }).glyph).toBe('#');
  });

  it('formulärvyns sorter finns i listan', () => {
    for (const id of FORM_NEW_COLUMN_TYPES) expect(COLUMN_TYPES.some((c) => c.id === id)).toBe(true);
  });

  it('kolumnmenyn, rubriken, radpanelen och formulärvyn har ingen egen lista', () => {
    const read = (f) => readFileSync(new URL(`../../src/components/table/${f}`, import.meta.url), 'utf8');
    expect(read('ColumnHeaderMenu.jsx')).toMatch(/COLUMN_TYPES\.map/);
    expect(read('TableHeader.jsx')).toMatch(/columnTypeOf\(/);
    expect(read('inspectors/DataRowInspector.jsx')).toMatch(/columnTypeOf\(h\)\.label/);
    expect(read('ProductFormView.jsx')).not.toMatch(/TYPE_LABEL\s*=/);
    // Plusmenyn erbjuder varje sort i listan.
    const plus = read('DataTable.jsx');
    // Pris ligger under Siffra som "Belopp".
    for (const c of COLUMN_TYPES.filter((x) => x.id !== 'price')) expect(plus, c.id).toContain(`t('${c.label}')`);
    expect(plus).toContain("addColumnOfType('price'");
  });
});
