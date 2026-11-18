// Sidan Förslag (kort custom-last-step-two-outcomes, fjärde domen, Calle 2026-11-18): "Produlog ska
// hålla handen genom en så smidig snabb process till färdigt material som möjligt."
//
// En egen specialsida, inte en produktsida. Allt som går att veta fylls i av sig självt (kunden,
// kundens märke, produkten, priset, varumärkets logga och kontakt, datum). Det bara säljaren vet
// (hälsningen, minsta order, leverans) står som EXEMPEL hon skriver över. Exempeltext syns i
// editorn, märkt, och följer ALDRIG med i länk eller PDF: en rad utan riktig text hoppas över där.
//
// Rena funktioner (testade). ProposalContent ritar det som kommer ut.

import { nameIndexOf, skuIndexOf } from './edition';
import { customHeaderId, customLineDocument, proposalStyles } from './customLine';
import { isPriceHeader } from '../../utils/cardColumns';

export const PROPOSAL_PAGE_ID = 'page_proposal';
export const PROPOSAL_MAX_ITEMS = 6;

const TEXT = {
  sv: {
    to: (c) => `Till ${c}`,
    titleOne: (p, c) => `${p} × ${c}`,
    titleMany: (c) => `Custom för ${c}`,
    message: (p) => `Hej [namn]! Här är ${p} med ert märke, som vi pratade om. Säg till om ni vill ändra något.`,
    messageMany: 'Hej [namn]! Här är skisserna med ert märke, som vi pratade om. Säg till vilka ni vill gå vidare med.',
    price: 'Pris', moq: 'Minsta order', delivery: 'Leverans',
    moqExample: 't.ex. 24 st', deliveryExample: 't.ex. 6 veckor',
    reply: 'Svara',
  },
  en: {
    to: (c) => `To ${c}`,
    titleOne: (p, c) => `${p} × ${c}`,
    titleMany: (c) => `Custom for ${c}`,
    message: (p) => `Hi [name]! Here is the ${p} with your mark, as we discussed. Let me know if you would like to change anything.`,
    messageMany: 'Hi [name]! Here are the sketches with your mark, as we discussed. Let me know which ones you would like to go ahead with.',
    price: 'Price', moq: 'Minimum order', delivery: 'Delivery',
    moqExample: 'e.g. 24 pcs', deliveryExample: 'e.g. 6 weeks',
    reply: 'Reply',
  },
};

export const proposalText = (lang) => TEXT[lang] || TEXT.en;

/** The page a new proposal starts with. Every text field empty = the filled-in default or the example. */
export function proposalPage(customer = '') {
  return {
    id: PROPOSAL_PAGE_ID, type: 'proposal', enabled: true, elements: [],
    customer: String(customer || '').trim(),
    to: '', title: '', message: '', moq: '', delivery: '',
  };
}

const clean = (v) => String(v ?? '').trim();

function imageCell(headers, row) {
  for (let i = 0; i < headers.length; i++) {
    const h = headers[i];
    if (h?.type !== 'image' && h?.type !== 'image-library') continue;
    const first = clean(String(row?.cells?.[i] ?? '').split(/[\s,]+/)[0]);
    if (/^(https?:|data:|\/)/.test(first)) return first;
  }
  return '';
}

/** The customer's mark: the first logo of the saved customer with this name, or null. */
export function customerMark(customers = [], name = '') {
  const want = clean(name).toLowerCase();
  if (!want) return null;
  const c = (customers || []).find((x) => clean(x?.name).toLowerCase() === want);
  const first = c && Object.values(c.logos || {})[0];
  return first?.dataUrl || null;
}

/** The product's own name: an edition is named "<product> · <customer>", the page wants "<product>". */
function productOf(name, customer) {
  const n = clean(name);
  const c = clean(customer);
  if (c && n.toLowerCase().endsWith(` · ${c.toLowerCase()}`)) return n.slice(0, n.length - c.length - 3).trim();
  return n;
}

/**
 * What the page shows. `bare` = the customer's copy (link, PDF, presentation): example text is left
 * out entirely. Each text field is { text, example } where `example` says the text is ours to be
 * written over, never the seller's.
 */
export function proposalModel({ page = {}, rows = [], headers = [], customers = [], profile = {}, lang = 'sv', bare = false, date = new Date() } = {}) {
  const T = proposalText(lang);
  const customer = clean(page.customer) || (() => {
    const id = customHeaderId(headers);
    const i = headers.findIndex((h) => h?.id === id);
    return i >= 0 ? clean(rows.find((r) => clean(r?.cells?.[i]))?.cells?.[i]) : '';
  })();
  const nameIdx = nameIndexOf(headers);
  const skuIdx = skuIndexOf(headers);
  const priceIdx = headers.findIndex((h) => isPriceHeader(h));
  const items = (rows || []).filter((r) => r && !r._groupHeader).slice(0, PROPOSAL_MAX_ITEMS).map((r) => ({
    id: r.id,
    name: productOf(nameIdx >= 0 ? r.cells[nameIdx] : '', customer),
    sku: skuIdx >= 0 ? clean(r.cells[skuIdx]) : '',
    price: priceIdx >= 0 ? clean(r.cells[priceIdx]) : '',
    // An image cell, when the row has one (the library image by SKU wins in the page).
    image: imageCell(headers, r),
  }));
  const first = items[0]?.name || '';

  const field = (own, auto, example) => {
    if (clean(own)) return { text: clean(own), example: false };
    if (clean(auto)) return { text: clean(auto), example: false };
    if (bare || !example) return null;
    return { text: example, example: true };
  };

  const brand = clean(profile.brandName) || clean(profile.companyName);
  const email = clean(profile.email);
  const web = clean(profile.websiteUrl).replace(/^https?:\/\//, '').replace(/\/$/, '');
  const locale = lang === 'sv' ? 'sv-SE' : 'en-GB';
  return {
    customer,
    mark: customerMark(customers, customer),
    to: field(page.to, customer ? T.to(customer) : '', null),
    date: date.toLocaleDateString(locale, { day: 'numeric', month: 'long', year: 'numeric' }),
    title: field(page.title, items.length > 1 ? (customer ? T.titleMany(customer) : '') : (first && customer ? T.titleOne(first, customer) : first), null),
    message: field(page.message, '', items.length > 1 ? T.messageMany : T.message(first || (lang === 'sv' ? 'skissen' : 'the sketch'))),
    items,
    terms: [
      { key: 'moq', label: T.moq, value: field(page.moq, '', T.moqExample) },
      { key: 'delivery', label: T.delivery, value: field(page.delivery, '', T.deliveryExample) },
    ].filter((t) => t.value),
    priceLabel: T.price,
    reply: email ? { label: T.reply, email, brand } : null,
    footer: { email, web },
    examples: [page.message, page.moq, page.delivery].filter((v) => !clean(v)).length,
  };
}

/**
 * Dokumentet ett nytt förslag (en egen katalog per kund) börjar med: varumärkets nolläge, sidan
 * Förslag först och tänd, inga produktsidor (sidan ritar skisserna själv), filtret på kunden.
 */
export function proposalDocument(headerId, customer) {
  const doc = customLineDocument(null);
  doc.specialPages = { ...doc.specialPages, [PROPOSAL_PAGE_ID]: proposalPage(customer) };
  doc.pageOrder = [{ id: PROPOSAL_PAGE_ID, type: 'special' }, ...doc.pageOrder.filter((e) => e.type !== 'data')];
  doc.documentStyles = { ...doc.documentStyles, ...proposalStyles(doc.documentStyles, headerId, customer) };
  return doc;
}

/**
 * I demot finns EN katalog: förslaget läggs först i den (eller får ny kund om det redan finns),
 * produktsidorna står kvar efter. Ren: tar och ger { specialPages, pageOrder }.
 */
export function withProposalPage({ specialPages = {}, pageOrder = [] } = {}, customer = '') {
  const prev = specialPages[PROPOSAL_PAGE_ID];
  const page = prev && prev.customer === String(customer || '').trim() ? { ...prev, enabled: true } : proposalPage(customer);
  return {
    specialPages: { ...specialPages, [PROPOSAL_PAGE_ID]: page },
    pageOrder: [{ id: PROPOSAL_PAGE_ID, type: 'special' }, ...pageOrder.filter((e) => e.id !== PROPOSAL_PAGE_ID)],
  };
}
