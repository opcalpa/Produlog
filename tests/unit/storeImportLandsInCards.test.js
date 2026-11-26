import { describe, it, expect } from 'vitest';
import { buildCatalogPlan } from '../../src/agent/buildCatalogPlan';

// Mätt 2026-11-26 inför LinkedIn: L:a Bruket och Our Legacy lästes som
// "Tokyo Precision", vars layout är tabell. Kundvyn blev en prislista med
// frimärksstora bilder, oläslig i mobilen. En butiksimport landar i kort.
const csv = [
  'Name,Price,Category,Image',
  'Hand Care Ritual,410,Trio,https://x.example/1.jpg',
  'Body Reset Ritual,410,Trio,https://x.example/2.jpg',
  'Room Diffuser,770,Diffuser,https://x.example/3.jpg',
].join('\n');

describe('butiksimporten landar i kort', () => {
  it('en tabellmall blir kort när katalogen kommer ur en butik', () => {
    const plan = buildCatalogPlan({ csv, vibe: 'precise modern minimal, technical japanese', brandProfile: { siteUrl: 'https://labruket.com' } });
    expect(plan.template.id).toBe('tokyo-precision');
    expect(plan.documentStyles.layout).toBe('cards');
  });

  it('samma mall utan butik (CSV, in-app-dirigenten) behåller tabellen', () => {
    const plan = buildCatalogPlan({ csv, vibe: 'precise modern minimal, technical japanese' });
    expect(plan.documentStyles.layout).toBe('table');
  });
});
