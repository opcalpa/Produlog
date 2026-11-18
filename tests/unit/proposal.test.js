import { describe, it, expect } from 'vitest';
import { proposalModel, proposalPage, customerMark, proposalDocument, withProposalPage, PROPOSAL_PAGE_ID } from '../../src/lib/customizer/proposal.js';
import { CUSTOM_ROLE } from '../../src/lib/customColumn.js';

// Sidan Förslag (kort custom-last-step-two-outcomes, fjärde domen): det som går att veta fylls i,
// det bara säljaren vet står som exempel, och exempel följer aldrig med till kunden.

const headers = [
  { id: 'h-name', name: 'Name' },
  { id: 'h-sku', name: 'SKU' },
  { id: 'h-price', name: 'Price' },
  { id: 'h-custom', name: 'Custom', role: CUSTOM_ROLE },
];
const row = (id, name, price, customer) => ({ id, cells: [name, `ML-${id}`, price, customer] });
const profile = { brandName: 'Maja Linen Studio', email: 'hello@maja-linen.se', websiteUrl: 'https://maja-linen.se/' };
const customers = [{ name: 'Hotell Strand', logos: { a: { dataUrl: 'data:image/png;base64,AAA' } } }];
const date = new Date(Date.UTC(2026, 10, 18, 12));

describe('sidan Förslag', () => {
  it('en ny sida har id, typ och kunden, och inga egna texter', () => {
    const p = proposalPage(' Hotell Strand ');
    expect(p.id).toBe(PROPOSAL_PAGE_ID);
    expect(p.type).toBe('proposal');
    expect(p.customer).toBe('Hotell Strand');
    expect([p.title, p.message, p.moq, p.delivery]).toEqual(['', '', '', '']);
  });

  it('en skiss: rubriken är produkt × kund, produktnamnet utan kundens suffix, märket och kontakten ifyllda', () => {
    const m = proposalModel({ page: proposalPage('Hotell Strand'), rows: [row('1', 'Hanna Apron · Hotell Strand', '59 €', 'Hotell Strand')], headers, customers, profile, lang: 'sv', date });
    expect(m.title).toEqual({ text: 'Hanna Apron × Hotell Strand', example: false });
    expect(m.to).toEqual({ text: 'Till Hotell Strand', example: false });
    expect(m.items[0]).toMatchObject({ name: 'Hanna Apron', price: '59 €' });
    expect(m.mark).toBe('data:image/png;base64,AAA');
    expect(m.reply).toEqual({ label: 'Svara', email: 'hello@maja-linen.se', brand: 'Maja Linen Studio' });
    expect(m.footer.web).toBe('maja-linen.se');
    expect(m.date).toMatch(/18 november 2026/);
  });

  it('i editorn står hälsning och villkor som exempel, märkta', () => {
    const m = proposalModel({ page: proposalPage('Hotell Strand'), rows: [row('1', 'Hanna Apron · Hotell Strand', '59 €', 'Hotell Strand')], headers, customers, profile, lang: 'sv', date });
    expect(m.message.example).toBe(true);
    expect(m.message.text).toMatch(/Hanna Apron/);
    expect(m.terms.map((t) => [t.key, t.value.example])).toEqual([['moq', true], ['delivery', true]]);
    expect(m.examples).toBe(3);
  });

  it('hos kunden (länk, PDF) följer exempel ALDRIG med', () => {
    const m = proposalModel({ page: proposalPage('Hotell Strand'), rows: [row('1', 'Hanna Apron · Hotell Strand', '59 €', 'Hotell Strand')], headers, customers, profile, lang: 'sv', bare: true, date });
    expect(m.message).toBe(null);
    expect(m.terms).toEqual([]);
    // Det ifyllda står kvar.
    expect(m.title.text).toBe('Hanna Apron × Hotell Strand');
  });

  it('det säljaren skrivit vinner över både förval och exempel, och visas hos kunden', () => {
    const page = { ...proposalPage('Hotell Strand'), title: 'Förkläden till sommaren', message: 'Hej Anna!', moq: '24 st' };
    const m = proposalModel({ page, rows: [row('1', 'Hanna Apron · Hotell Strand', '59 €', 'Hotell Strand')], headers, customers, profile, lang: 'sv', bare: true, date });
    expect(m.title.text).toBe('Förkläden till sommaren');
    expect(m.message).toEqual({ text: 'Hej Anna!', example: false });
    expect(m.terms).toEqual([{ key: 'moq', label: 'Minsta order', value: { text: '24 st', example: false } }]);
  });

  it('flera skisser: rubriken säger kunden, högst sex på sidan', () => {
    const rows = Array.from({ length: 8 }, (_, i) => row(String(i), `Sko ${i} · Hotell Strand`, '', 'Hotell Strand'));
    const m = proposalModel({ page: proposalPage('Hotell Strand'), rows, headers, customers, profile, lang: 'en', date });
    expect(m.title.text).toBe('Custom for Hotell Strand');
    expect(m.items).toHaveLength(6);
  });

  it('kundens namn hittas i kolumnen Custom när sidan saknar det, och märket utan sparad kund är null', () => {
    const m = proposalModel({ page: proposalPage(''), rows: [row('1', 'Hanna Apron · Café Ek', '', 'Café Ek')], headers, customers, profile, lang: 'sv', date });
    expect(m.customer).toBe('Café Ek');
    expect(customerMark(customers, 'Café Ek')).toBe(null);
  });

  it('ett nytt förslag: sidan Förslag först och tänd, inga produktsidor, filtret på kunden', () => {
    const doc = proposalDocument('h-custom', 'Hotell Strand');
    expect(doc.pageOrder[0]).toEqual({ id: PROPOSAL_PAGE_ID, type: 'special' });
    expect(doc.pageOrder.some((e) => e.type === 'data')).toBe(false);
    expect(doc.specialPages[PROPOSAL_PAGE_ID]).toMatchObject({ type: 'proposal', enabled: true, customer: 'Hotell Strand' });
    expect(doc.documentStyles.productFilter.categories).toEqual({ 'h-custom': ['Hotell Strand'] });
  });

  it('i demots enda katalog läggs sidan först, produktsidorna står kvar, och samma kund behåller sina texter', () => {
    const base = { specialPages: { page_back: { id: 'page_back' } }, pageOrder: [{ id: '__data_pages__', type: 'data' }, { id: 'page_back', type: 'special' }] };
    const a = withProposalPage(base, 'Hotell Strand');
    expect(a.pageOrder.map((e) => e.id)).toEqual([PROPOSAL_PAGE_ID, '__data_pages__', 'page_back']);
    const written = { ...a, specialPages: { ...a.specialPages, [PROPOSAL_PAGE_ID]: { ...a.specialPages[PROPOSAL_PAGE_ID], message: 'Hej Anna!' } } };
    expect(withProposalPage(written, 'Hotell Strand').specialPages[PROPOSAL_PAGE_ID].message).toBe('Hej Anna!');
    // En annan kund börjar om.
    expect(withProposalPage(written, 'Café Ek').specialPages[PROPOSAL_PAGE_ID]).toMatchObject({ customer: 'Café Ek', message: '' });
    expect(withProposalPage(written, 'Café Ek').pageOrder.filter((e) => e.id === PROPOSAL_PAGE_ID)).toHaveLength(1);
  });
});
