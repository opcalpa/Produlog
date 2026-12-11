// DEV-ONLY. Ger skript (tools/template-store-shots.mjs) appens EGNA store-instanser och
// mallvägen på vilken sida som helst. Ett `import()` inifrån page.evaluate ger kopior
// (mätt 2026-12-11: mallbytet syntes inte i DOM:en). Laddas bara i import.meta.env.DEV.
import useCatalogPageStore from '../store/useCatalogPageStore';
import useTableStore from '../store/useTableStore';
import useProfileStore from '../store/useProfileStore';
import useUiPrefsStore from '../store/useUiPrefsStore';
import { CATALOG_TEMPLATES } from '../data/catalogTemplates';
import { templateApplyPatch, brandOf } from '../lib/applyTemplate';
import { resolveTemplateCardFields } from '../lib/templateCardFields';

window.__produlogDevApp = {
  useCatalogPageStore, useTableStore, useProfileStore, useUiPrefsStore,
  CATALOG_TEMPLATES, templateApplyPatch, brandOf, resolveTemplateCardFields,
};
