// Delar på sidan — ETT register över det som går att slå av och på (kort
// find-the-setting-anywhere, dom 2026-12-01).
//
// Mätt: 22 delar slogs AV där de är (klicka på delen → Visa) men PÅ på fem olika
// ställen, och inget avslaget lämnade spår. Regeln nu: en del slås på där dess
// sida är markerad. Listan "Delar på sidan", smulornas meny och Layouts växlar
// läser alla härifrån; nycklarna är desamma som förut (inga nya växlar).
import useCatalogPageStore from '../store/useCatalogPageStore';
import useProfileStore from '../store/useProfileStore';
import useCatalogSelectionStore from '../hooks/useCatalogSelection';
import { notice } from './notice';
import { pickRenderer } from './layoutNormalize';

const grouping = (ds) => ds.grouping || {};

// "På betyder synlig": ett sidhuvud/en sidfot utan innehåll visas tomt, och då
// har växeln ljugit. Får delen inget eget innehåll när den slås på, fylls det
// med varumärkets eget (namn eller logga, adress eller e-post).
function headerFill(ds) {
  if (String(ds.headerContent || '').trim() || ds.headerLogoEnabled) return {};
  const p = useProfileStore.getState();
  if (p.brandLogo) return { headerLogoEnabled: true };
  const name = String(p.brandName || p.companyName || '').trim();
  return name ? { headerContent: name } : {};
}
function footerFill(ds) {
  if (String(ds.footerContent || '').trim()) return {};
  const p = useProfileStore.getState();
  const site = String(p.websiteUrl || '').replace(/^https?:\/\//, '').replace(/\/$/, '');
  const line = [site, p.email].map((x) => String(x || '').trim()).filter(Boolean).join(' · ');
  return line ? { footerContent: line } : {};
}

export const PAGE_PARTS = [
  { id: 'header', label: 'ppHeader', role: 'pageHeader', catalogWide: true,
    isOn: (ds) => !!ds.showHeader, patch: (ds, on) => (on ? { showHeader: true, ...headerFill(ds) } : { showHeader: false }) },
  { id: 'chapter', label: 'ppChapter', role: 'sectionTitle', needsGrouping: true,
    isOn: (ds) => grouping(ds).showPrimaryHeader !== false, patch: (ds, on) => ({ grouping: { ...grouping(ds), showPrimaryHeader: on } }) },
  { id: 'chapterImage', label: 'ppChapterImage', role: 'sectionTitle', needsGrouping: true, needsChapter: true,
    isOn: (ds) => grouping(ds).showPrimaryImage !== false, patch: (ds, on) => ({ grouping: { ...grouping(ds), showPrimaryImage: on } }) },
  { id: 'eyebrow', label: 'ppEyebrow', role: 'productEyebrow', cardsOnly: true,
    isOn: (ds) => !!ds.cardEyebrow, patch: (_ds, on) => ({ cardEyebrow: on }) },
  { id: 'rule', label: 'ppRule', role: 'productRule', cardsOnly: true,
    isOn: (ds) => !!ds.cardRule, patch: (_ds, on) => ({ cardRule: on }) },
  { id: 'dots', label: 'ppDots', role: 'colorVariants',
    isOn: (ds) => ds.colorDotsEnabled !== false, patch: (_ds, on) => ({ colorDotsEnabled: on }) },
  { id: 'footer', label: 'ppFooter', role: 'pageFooter', catalogWide: true,
    isOn: (ds) => !!ds.showFooter, patch: (ds, on) => (on ? { showFooter: true, ...footerFill(ds) } : { showFooter: false }) },
  { id: 'pageNumber', label: 'ppPageNumber', role: 'pageNumber', catalogWide: true,
    isOn: (ds) => !!ds.showPageNumbers, patch: (_ds, on) => ({ showPageNumbers: on }) },
];

const byId = Object.fromEntries(PAGE_PARTS.map((p) => [p.id, p]));

/** The parts the product pages can show right now (grouping, layout). Pure. */
export function productPageParts(ds = {}) {
  const grouped = !!grouping(ds).primary;
  const cards = pickRenderer(ds) === 'grid';
  return PAGE_PARTS.filter((p) => (!p.needsGrouping || grouped)
    && (!p.cardsOnly || cards)
    && (!p.needsChapter || byId.chapter.isOn(ds)));
}

export function catalogWideParts() {
  return PAGE_PARTS.filter((p) => p.catalogWide);
}

/** Select the part on the page, as a click on it would. Waits for it to render. */
export function selectPart(id) {
  const part = byId[id];
  if (!part) return;
  let tries = 0;
  const find = () => {
    const el = document.querySelector(`[data-page] [data-role="${part.role}"][data-element-id]`);
    if (el) {
      useCatalogSelectionStore.getState().select(el.getAttribute('data-element-id'), part.role);
      el.scrollIntoView?.({ block: 'nearest' });
      return;
    }
    if (tries++ < 10) setTimeout(find, 60);
  };
  requestAnimationFrame(find);
}

/**
 * Slå på/av. Av ger ett kvitto som säger var delen finns kvar, med Visa igen.
 * `t` = översättaren (kvittot på hennes språk); utan t inget kvitto.
 */
export function setPart(id, on, { t, snapshot = true } = {}) {
  const part = byId[id];
  if (!part) return;
  const page = useCatalogPageStore.getState();
  const ds = page.documentStyles || {};
  if (part.isOn(ds) === on) return;
  if (snapshot) page.snapshot?.();
  page.setDocumentStyle(part.patch(ds, on));
  if (!on && t) {
    notice(t('ppHiddenReceipt', t(part.label)), { label: t('ppShowAgain'), run: () => setPart(id, true) });
  }
}

/** Slå på (om av) och markera: radens namn i listan. */
export function showAndSelect(id) {
  setPart(id, true);
  selectPart(id);
}
