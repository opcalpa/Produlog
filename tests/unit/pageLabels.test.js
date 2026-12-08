import { describe, it, expect } from 'vitest';
import { specialPageLabel, isDefaultPageLabel } from '../../src/lib/pageLabels';
import { translations } from '../../src/i18n/translations';

const tSv = (k) => translations.sv[k] ?? k;

describe('sidornas namn på användarens språk (editor-i18n-slice-4 punkt 3)', () => {
  it('ett förvalt engelskt namn i datat visas på svenska', () => {
    expect(specialPageLabel({ type: 'front', label: 'Front Page' }, tSv)).toBe('Framsida');
    expect(specialPageLabel({ type: 'back', label: 'Back Page' }, tSv)).toBe('Baksida');
    expect(specialPageLabel({ type: 'season', label: 'Collection' }, tSv)).toBe('Kollektion');
  });
  it('ett namn hon skrivit själv står kvar', () => {
    expect(specialPageLabel({ type: 'free', label: 'Våra tyger' }, tSv)).toBe('Våra tyger');
    expect(isDefaultPageLabel('Våra tyger')).toBe(false);
  });
});
