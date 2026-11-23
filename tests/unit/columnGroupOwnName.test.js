import { describe, it, expect } from 'vitest';
import { buildColumnGroups, effectiveColumnColor } from '../../src/utils/langVariants';

// Kort `column-group-tab-own-name`: gruppen har ett eget namn och en egen färg
// på föräldern, skilda från kolumnens. Utan dem heter och färgas gruppen som
// sin första kolumn, precis som före kortet.
const base = (extra = {}) => [
  { id: 'a', name: 'Price SEK', ...extra },
  { id: 'b', name: 'Price EUR', groupOf: 'a' },
  { id: 'c', name: 'Name' },
];

describe('kolumngruppens eget namn och färg', () => {
  it('utan eget namn heter gruppen som första kolumnen', () => {
    const [g] = buildColumnGroups(base());
    expect(g.name).toBe('Price SEK');
    expect(g.color).toBe(null);
  });

  it('eget namn och egen färg vinner, kolumnen behåller sitt namn', () => {
    const headers = base({ groupName: 'Prices', groupColor: '#9ec9a8', color: '#dba3a3' });
    const [g] = buildColumnGroups(headers);
    expect(g.name).toBe('Prices');
    expect(g.color).toBe('#9ec9a8');
    expect(headers[0].name).toBe('Price SEK');
  });

  it('medlemmar tonas av gruppens färg, en egen kolumnfärg vinner ändå', () => {
    const headers = base({ groupColor: '#9ec9a8' });
    expect(effectiveColumnColor(headers, headers[1])).toBe('#9ec9a8');
    expect(effectiveColumnColor(headers, headers[0])).toBe('#9ec9a8');
    expect(effectiveColumnColor(headers, { ...headers[1], color: '#8fb4d9' })).toBe('#8fb4d9');
    expect(effectiveColumnColor(headers, headers[2])).toBe(null);
  });
});
