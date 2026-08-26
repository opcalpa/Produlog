// DEV-ONLY. Renders an arbitrary (seed × template) catalog headlessly so the
// design-eval harness (evals/design-lint, evals/design-judge) can render, audit
// and screenshot every template deterministically without an account.
//
// Additive + guardrail-safe: this touches NOTHING in manual mode. It only runs
// behind import.meta.env.DEV on the /__preview/catalog route, and it drives the
// SAME public seeding path a guest uses (useWorkspaceStore.enterGuestMode), then
// optionally overlays a template via the SAME mapTemplateToDocumentStyles engine
// the app already uses — no parallel renderer, no new data model.
//
// The URL IS the fixture id:
//   /__preview/catalog?seed=<seedId>&template=<templateId>
// With no ?seed param it falls back to the previous behaviour (render whatever
// is already in the stores) so existing manual dev previews are unchanged.
//
// Why it sets window.__produlog_data_synced: DocumentPreview's bare-mode
// render-ready signal (window.__produlog_ready) waits for __produlog_data_synced,
// which on the real app is set by App.jsx / DemoPage after cloud hydration.
// Nothing sets it on this route, so without this line the ready signal would
// stall for its 25s fallback. Setting it after enterGuestMode unblocks the
// signal the moment the (synchronous, local) seed hydration is done.

import { useEffect, useState, lazy, Suspense } from 'react';
import useWorkspaceStore from '../store/useWorkspaceStore';
import useCatalogPageStore from '../store/useCatalogPageStore';
import useTableStore from '../store/useTableStore';

const CatalogPage = lazy(() => import('../components/catalog/CatalogPage'));

export default function DevCatalogFixture() {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      // Keep the existing headless store handle other dev scripts rely on.
      // useTableStore ligger med av samma skäl som useCatalogPageStore: en
      // dynamisk `import()` inne i page.evaluate ger en SEPARAT store-instans,
      // så ett test som ändrar rader den vägen påverkar inte den renderade
      // katalogen — det ser ut som att ändringen inte gjorde något.
      window.__produlogDev = { useCatalogPageStore, useTableStore };

      const params = new URLSearchParams(window.location.search);
      const seed = params.get('seed');
      const template = params.get('template');

      if (seed) {
        await useWorkspaceStore.getState().enterGuestMode(seed);

        if (template) {
          const { CATALOG_TEMPLATES, mapTemplateToDocumentStyles } = await import(
            '../data/catalogTemplates'
          );
          const tpl = CATALOG_TEMPLATES.find((t) => t.id === template);
          if (tpl) {
            useCatalogPageStore.setState((s) => ({
              documentStyles: {
                ...s.documentStyles,
                ...mapTemplateToDocumentStyles(tpl),
                templateId: tpl.id,
              },
            }));
          }
        }
      }

      // KAPITEL (chapter-scoped-layout): `?chapters=<json>` seedar gruppering
      // + kapitelstilar så design-lint kan grinda en katalog där två kapitel
      // har olika layout. Utan parametern rörs ingenting — fixturen beter sig
      // exakt som förut för alla befintliga rader i design-fixtures.json.
      const chapters = params.get('chapters');
      if (chapters) {
        try {
          const cfg = JSON.parse(chapters);
          useCatalogPageStore.setState((s) => ({
            documentStyles: {
              ...s.documentStyles,
              ...(cfg.grouping ? { grouping: cfg.grouping } : {}),
              ...(cfg.chapterStyles ? { chapterStyles: cfg.chapterStyles } : {}),
            },
          }));
        } catch {
          // Trasig JSON ska inte ta ner fixturen — den renderar ogrupperat.
        }
      }

      // Unblock the bare-mode ready signal (see header note).
      window.__produlog_data_synced = true;
      if (!cancelled) setReady(true);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  if (!ready) return null;
  return (
    <Suspense fallback={null}>
      <CatalogPage forceBare />
    </Suspense>
  );
}
