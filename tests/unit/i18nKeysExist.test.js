import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { translations } from '../../src/i18n/translations';

// editor-i18n-slice-4 (UX-rond 2026-12-07): en nyckel som saknas visas rå i UI:t
// ("setUpInProfile"), för att t() ger nyckeln själv och reservtexten efter || aldrig körs.
const walk = (d) => readdirSync(d).flatMap((f) => {
  const p = `${d}/${f}`;
  return statSync(p).isDirectory() ? walk(p) : /\.(jsx?|tsx?)$/.test(f) ? [p] : [];
});

describe('översättningsnycklar', () => {
  it('varje t(\'nyckel\') i koden finns på båda språken', () => {
    const missing = [];
    for (const f of walk('src')) {
      for (const m of readFileSync(f, 'utf8').matchAll(/\bt\(\s*'([A-Za-z0-9_]+)'/g)) {
        const k = m[1];
        if (!(k in translations.en) || !(k in translations.sv)) missing.push(`${k} (${f})`);
      }
    }
    expect([...new Set(missing)]).toEqual([]);
  });
});
