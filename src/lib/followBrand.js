// Katalogen följer varumärkets färger som den redan följer typsnitten (kort
// brand-fetch-preview-and-template-fonts, UX-rond 2026-12-07). Står katalogen på
// "Färger: Varumärkets" läggs paletten på igen efter varje färgändring i varumärket,
// samma väg som växeln (lookPatch). Står den på Mallens rörs ingenting.
import useCatalogPageStore from '../store/useCatalogPageStore';
import useProfileStore from '../store/useProfileStore';
import { CATALOG_TEMPLATES } from '../data/catalogTemplates';
import { lookPatch, brandOf } from './applyTemplate';

export function followBrandColours() {
  const page = useCatalogPageStore.getState();
  const cur = page.documentStyles || {};
  if (!cur.brandColours) return false;
  const template = CATALOG_TEMPLATES.find((x) => x.id === cur.templateId);
  if (!template) return false;
  // lookPatch ger skillnaden mellan läget före och efter. Står växeln redan på är den
  // tom, så räkna från Mallens färger: då kommer varumärkets alla färgnycklar med.
  page.setDocumentStyle(lookPatch(template, { brand: brandOf(useProfileStore.getState()), current: { ...cur, brandColours: false }, axis: 'colours', on: true }));
  return true;
}
