// Static FAQ content for the in-app helper (HelperButton / FeedbackButton).
// Deliberately LLM-free, so the helper costs nothing per use.
//
// Since kort `kaisa-knowledge-from-registry` (2026-11-17) only the QUESTIONS
// live here. The answer, the chip label and where "Show me →" goes are read
// from the places register (tourTargets.js) — the same text Kaisa gets — so a
// renamed tab or a moved control is fixed in ONE place. (Before this file said
// "Open Tables" and "Design mode" a day after both were renamed.)

import { describeTarget } from './tourTargets';

const QUESTIONS = {
  en: [
    ['Import products from Excel, CSV or your shop', 'csv-menu'],
    ['Add or edit products', 'add-row'],
    ['Add product images', 'images'],
    ['Change the catalog template / look', 'section-template'],
    ['Change brand colors, logo or fonts', 'section-brand'],
    ['Choose which products are in this catalog', 'catalog-products'],
    ['Make a design for one customer (custom edition)', 'tab-catalog'],
    ['Export a PDF or shareable link', 'export'],
  ],
  sv: [
    ['Läsa in produkter från Excel, CSV eller din butik', 'csv-menu'],
    ['Lägga till eller ändra produkter', 'add-row'],
    ['Lägga till produktbilder', 'images'],
    ['Byta mall / utseende', 'section-template'],
    ['Ändra varumärkesfärger, logga eller typsnitt', 'section-brand'],
    ['Välja vilka produkter som är med i katalogen', 'catalog-products'],
    ['Göra en design för en kund (custom edition)', 'tab-catalog'],
    ['Exportera PDF eller delbar länk', 'export'],
  ],
};

export function getHelperFaq(lang) {
  const lg = QUESTIONS[lang] ? lang : 'en';
  return QUESTIONS[lg].map(([q, target]) => {
    const d = describeTarget(target, lg);
    return { q, a: d.text, show: target, chips: [{ label: d.label, target }] };
  });
}
