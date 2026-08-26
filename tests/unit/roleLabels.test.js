import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it, expect } from 'vitest';
import { ROLE_KEY, ROLE_LABEL, roleLabel, humanizeRole } from '../../src/components/catalog/inspector/helpers';
import { ROLE } from '../../src/lib/catalogOverrides';
import { translations } from '../../src/i18n/translations';

// Kortet `cowork-technical-labels-leak` (Coworks fynd 7): hover-brickan skrev
// "PRODUCTNAME" och Inspektorns rubrik "col-h1::title". Kartan fanns — den
// anropades bara inte. Den här vakten finns för att kartan ska sluta hamna
// efter när någon lägger till en roll.

const SRC = new URL('../../src/', import.meta.url).pathname;

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (/\.(jsx?|css)$/.test(name)) out.push(p);
  }
  return out;
}
const files = walk(SRC);

/** Varje strängvärde som sätts som data-role någonstans i src/. */
function rolesInSource() {
  const found = new Set();
  for (const f of files) {
    const text = readFileSync(f, 'utf8');
    // data-role="literal"  /  data-role='literal'
    for (const m of text.matchAll(/data-role=["']([A-Za-z][A-Za-z0-9]*)["']/g)) found.add(m[1]);
    // Lokala ROLE-kartor: `const ROLE = { key: 'productName', … }`.
    // 🔑 Bara INUTI blocket. Ett första försök matchade `key: 'value'` i hela
    // filen och drog in display:'block' och position:'absolute' som "roller".
    const block = /const ROLE = \{([\s\S]*?)\}/.exec(text);
    if (block) {
      for (const m of block[1].matchAll(/:\s*'([a-z][A-Za-z0-9]*)'/g)) found.add(m[1]);
    }
  }
  for (const v of Object.values(ROLE)) found.add(v);
  return found;
}

describe('rollernas etiketter läcker aldrig maskinnamn', () => {
  it('roleLabel ger en mänsklig etikett, aldrig camelCase', () => {
    for (const role of Object.keys(ROLE_KEY)) {
      const label = roleLabel(null, role);
      expect(label, role).toBeTruthy();
      // Ingen etikett får se ut som en variabel.
      expect(label, role).not.toMatch(/[a-z][A-Z]/);
      expect(label, role).not.toMatch(/::|^col-|^row-/);
    }
  });

  it('🔑 varje roll som sätts i koden har en etikett', () => {
    const missing = [...rolesInSource()].filter((r) => !ROLE_KEY[r] && !ROLE_LABEL[r]);
    expect(missing, `roller utan etikett i inspector/helpers.js: ${missing.join(', ')}`).toEqual([]);
  });

  it('varje ROLE_KEY finns i BÅDA språken — annars blir brickan tom', () => {
    for (const lang of ['en', 'sv']) {
      expect(translations[lang], lang).toBeTruthy();
      const missing = [...new Set(Object.values(ROLE_KEY))].filter((k) => !translations[lang][k]);
      expect(missing, `${lang} saknar: ${missing.join(', ')}`).toEqual([]);
    }
  });

  it('en okänd roll blir läsbar i stället för rå', () => {
    // Fallbacken förr: `role` rakt av → "someNewThing" i UI:t.
    expect(humanizeRole('someNewThing')).toBe('Some new thing');
    expect(humanizeRole('product_name')).toBe('Product name');
    expect(humanizeRole('')).toBe('Element');
    expect(roleLabel(null, 'someNewThing')).toBe('Some new thing');
  });
});
