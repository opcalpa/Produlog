// Samma första mall i alla dörrar (kort template-journey-preview-revert, dom
// 2026-12-01 punkt 1). Startsidans butiksadress går via dirigenten och får
// Nordic Minimal; verktygets egna dörrar (CSV, butiksadress i tabellen, släppt
// fil) gav förut `defaultDocumentStyles` utan mall: Arial, fyra per rad, och
// ingen mall markerad i biblioteket. Nu får de samma start, i varumärkets färger.
//
// Bara en FÄRSK katalog (tabellen var tom före importen) som saknar mall.
// En katalog som redan har en mall, eller har produkter, rörs aldrig.
import { CATALOG_TEMPLATES } from '../data/catalogTemplates';
import { DEFAULT_TEMPLATE_ID } from '../agent/vibeRules';
import { templateApplyPatch, brandOf } from './applyTemplate';
import useCatalogPageStore from '../store/useCatalogPageStore';
import useProfileStore from '../store/useProfileStore';

/** @returns {boolean} fick katalogen startmallen? */
export function applyStartTemplate() {
  const page = useCatalogPageStore.getState();
  const cur = page.documentStyles || {};
  if (cur.templateId) return false;
  const tpl = CATALOG_TEMPLATES.find((x) => x.id === DEFAULT_TEMPLATE_ID);
  if (!tpl) return false;
  const { patch } = templateApplyPatch(tpl, { brand: brandOf(useProfileStore.getState()), current: cur });
  page.setDocumentStyle({ ...patch, templateId: tpl.id });
  return true;
}
