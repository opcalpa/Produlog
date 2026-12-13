import { describe, it, expect } from 'vitest';
import { makeT } from '../../src/i18n/useI18n';
import { decisionText } from '../../src/agent/decisionText';
import { buildCatalogPlan } from '../../src/agent/buildCatalogPlan';

describe('decisionText — kvittot följer appens språk', () => {
  const plan = buildCatalogPlan({
    headers: [{ id: 'a', name: 'Name', type: 'text' }, { id: 'b', name: 'Price', type: 'price' }],
    rows: [{ id: 'r1', a: 'Cup', b: '10' }],
    vibe: 'airy editorial',
  });
  it('engelska: inga svenska ord i etiketter och värden', () => {
    const t = makeT('en');
    const all = plan.decisions.map((d) => decisionText(d, t, 'en')).map((x) => `${x.label} ${x.value}`).join(' | ');
    expect(all).not.toMatch(/Gruppering|Ingen|platt|Bildroller|kolumner|Omslag|Typografiskt|Justeringar|luftig|redaktionell/);
    expect(all).toMatch(/Grouping None \(flat list\)/);
  });
  it('svenska: samma texter som förut', () => {
    const t = makeT('sv');
    const g = decisionText(plan.decisions.find((d) => d.key === 'group'), t, 'sv');
    expect(g).toEqual({ label: 'Gruppering', value: 'Ingen (platt lista)' });
  });
});
