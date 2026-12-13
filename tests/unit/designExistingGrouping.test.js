import { describe, it, expect, beforeEach } from 'vitest';
import useTableStore from '../../src/store/useTableStore';
import useCatalogPageStore from '../../src/store/useCatalogPageStore';
import { designExistingCatalog } from '../../src/agent/generateCatalog';

const headers = [
  { id: 'h1', name: 'Namn', type: 'text' },
  { id: 'h2', name: 'Kategori', type: 'category', categoryLevel: 1 },
  { id: 'h3', name: 'Pris', type: 'price' },
];
const rows = ['Mössor', 'Mössor', 'Mössor', 'Vantar', 'Vantar', 'Vantar', 'Halsdukar', 'Halsdukar', 'Halsdukar']
  .map((c, i) => ({ id: `r${i}`, h1: `Produkt ${i}`, h2: c, h3: '399' }));

describe('designExistingCatalog grupperar när kvittot säger det', () => {
  beforeEach(() => {
    useTableStore.setState({ headers, rows });
    useCatalogPageStore.getState().setDocumentStyle({ grouping: null });
  });
  it('katalogen får grupperingen planen fann', () => {
    const { plan } = designExistingCatalog({ vibe: 'luftig' });
    expect(plan.groupBy.length).toBeGreaterThan(0);
    expect(useCatalogPageStore.getState().documentStyles.grouping?.primary).toBeTruthy();
  });
  it('hennes egen gruppering skrivs aldrig över', () => {
    useCatalogPageStore.getState().setDocumentStyle({ grouping: { primary: 'egen' } });
    designExistingCatalog({ vibe: 'luftig' });
    expect(useCatalogPageStore.getState().documentStyles.grouping.primary).toBe('egen');
  });
});
