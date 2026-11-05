import { describe, it, expect, beforeEach } from 'vitest';
import { isOtherShop, brandNameForImport, stashPendingImport, takePendingImport } from '../../src/lib/applyStoreImport';

// Kort `tbl-member-url-import-asks-target`: en medlems butiksimport ersatte
// Goatlanes rader utan fråga (2026-11-05). Valet "Ett nytt varumärke" kräver
// en omladdning, så importen parkeras i sessionStorage och körs efteråt —
// bara i RÄTT varumärke, och bara en gång.

function memoryStorage() {
  const m = new Map();
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => m.set(k, String(v)),
    removeItem: (k) => m.delete(k),
  };
}

describe('isOtherShop', () => {
  it('olika butiker = annan butik', () => {
    expect(isOtherShop('bjorkandberries.com', 'https://goatlane.com')).toBe(true);
  });
  it('samma butik med eller utan www/schema = samma', () => {
    expect(isOtherShop('www.goatlane.com', 'goatlane.com/')).toBe(false);
    expect(isOtherShop('https://goatlane.com/collections/all', 'http://www.goatlane.com')).toBe(false);
  });
  it('okänd sajt på varumärket = inte annan (ingen gissning)', () => {
    expect(isOtherShop('goatlane.com', '')).toBe(false);
    expect(isOtherShop('', 'goatlane.com')).toBe(false);
  });
});

describe('brandNameForImport', () => {
  it('butikens eget namn först, sedan värdnamnet', () => {
    expect(brandNameForImport({ shopName: 'Björk & Berries', host: 'bjorkandberries.com' })).toBe('Björk & Berries');
    expect(brandNameForImport({ shopName: '', host: 'www.klintaco.se', rows: [] }, [])).toBe('klintaco.se');
  });
});

describe('parkerad import över en omladdning', () => {
  beforeEach(() => { globalThis.sessionStorage = memoryStorage(); });

  it('körs bara i varumärket den skapades för, och bara en gång', () => {
    const pending = { origin: 'https://bjorkandberries.com', rows: [{ cells: ['x'] }] };
    expect(stashPendingImport({ teamId: 'new-1', finalHeaders: [{ name: 'Namn' }], pending })).toBe(true);
    expect(takePendingImport('goatlane')).toBeNull();
    const got = takePendingImport('new-1');
    expect(got?.pending?.origin).toBe('https://bjorkandberries.com');
    expect(takePendingImport('new-1')).toBeNull();
  });

  it('en övergiven import (äldre än tio minuter) körs aldrig', () => {
    sessionStorage.setItem('pl-pending-store-import', JSON.stringify({ teamId: 't', finalHeaders: [], pending: {}, at: Date.now() - 11 * 60 * 1000 }));
    expect(takePendingImport('t')).toBeNull();
    expect(sessionStorage.getItem('pl-pending-store-import')).toBeNull();
  });
});
