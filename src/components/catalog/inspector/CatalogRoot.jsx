import { useState, useEffect } from 'react';
import CollapsibleSection from '../CollapsibleSection';
import DocumentStylePanel from '../DocumentStylePanel';
import SizeControls from '../SizeControls';
import MasterElementsPanel from '../MasterElementsPanel';
import BrandKit from '../BrandKit';
import PaletteLibrary from '../PaletteLibrary';
import TemplatePickerPanel from '../TemplatePickerPanel';
import LayoutModeToggle from '../LayoutModeToggle';
import BrandColorsPanel from '../BrandColorsPanel';
import BrandLogoPanel from '../BrandLogoPanel';
import DesignInspector from '../DesignInspector';
import TextScaleRow from './TextScaleRow';
import { useT } from '../../../i18n/useI18n';

/* Inspektorns ROT: det man ser när inget är markerat (kort `insp-root-design`,
   2026-11-06). Klippt ur vänstermenyns DESIGN-sektion, inte avskrivet: samma
   komponenter, samma callbacks från CatalogPage. Slides gör likadant: inget
   markerat → raden visar Tema/Layout; något markerat → dess egna reglage.
   Växlingen är markeringen, aldrig en layoutinställning.

   WOW-grinden: allt hopfällt, Mall är den enda promotade raden. */
export default function CatalogRoot({
  documentStyles,
  onDocumentStyleChange,
  onApplyTemplate,
  onApplyFull,
  onOpenSaveTemplate,
  size,
  onSizeChange,
}) {
  const t = useT();
  const [showInspector, setShowInspector] = useState(false);
  // Design ▾ i verktygsraden (dom 2026-11-30) öppnar en sektion här:
  // `produlog:inspector-root` med detail 'template' | 'brand' | 'layout'.
  // CatalogPage avmarkerar och fäller ut panelen; här fälls sektionen upp.
  const [nonce, setNonce] = useState({ template: 0, brand: 0, layout: 0 });
  // Calle 2026-12-01: öppnas Varumärke (från Design ▾ eller här) fälls Mall ihop,
  // och tvärtom. De tre raderna är ett dragspel: en öppen i taget.
  const [closed, setClosed] = useState({ template: 0, brand: 0, layout: 0 });
  const closeOthers = (id) => setClosed((c) => {
    const next = { ...c };
    for (const k of Object.keys(next)) if (k !== id) next[k] += 1;
    return next;
  });
  useEffect(() => {
    function onRoot(e) {
      const id = e?.detail;
      if (!['template', 'brand', 'layout'].includes(id)) return;
      setNonce((n) => ({ ...n, [id]: n[id] + 1 }));
      closeOthers(id);
      requestAnimationFrame(() => {
        const sel = { template: 'section-template', brand: 'section-brand', layout: 'section-format' }[id];
        // 🔑 Inte scrollIntoView: den rullar ALLA förfäder, även editorns
        // overflow:hidden-skal, och då gled hela sidan upp och låste sig
        // (Calle 2026-12-01). Bara panelens egen rullruta får röra sig.
        const el = document.querySelector(`[data-catalog-root] [data-tour="${sel}"]`);
        let box = el?.parentElement;
        while (box && !/(auto|scroll)/.test(getComputedStyle(box).overflowY)) box = box.parentElement;
        if (el && box) {
          const top = el.getBoundingClientRect().top - box.getBoundingClientRect().top + box.scrollTop;
          box.scrollTo({ top: Math.max(0, top - 4), behavior: 'smooth' });
        }
      });
    }
    window.addEventListener('produlog:inspector-root', onRoot);
    return () => window.removeEventListener('produlog:inspector-root', onRoot);
  }, []);
  return (
    <div data-catalog-root className="flex flex-col gap-1" style={{ padding: '0 4px' }}>
      <CollapsibleSection accent openNonce={nonce.template} closeNonce={closed.template} onOpen={() => closeOthers('template')} tour="section-template" title={t('designSecTemplate')} icon="M15 4V2M15 16v-2M8 9h2M20 9h2M17.8 11.8L19 13M17.8 6.2L19 5M3 21l9-9M12.2 6.2L11 5">
        <TemplatePickerPanel
          documentStyles={documentStyles}
          onApply={onApplyTemplate || onDocumentStyleChange}
          onApplyFull={onApplyFull}
          onOpenSaveTemplate={onOpenSaveTemplate}
        />
        <button
          onClick={() => setShowInspector(true)}
          className="pl-btn pl-btn-line pl-mono w-full mt-2"
          style={{ justifyContent: 'flex-start', gap: 8, fontSize: 11, background: 'rgba(212,237,31,0.06)', borderColor: 'var(--accent)', color: 'var(--accent)' }}
        >
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}>
            <path d="M15 4V2M15 16v-2M8 9h2M20 9h2M17.8 11.8L19 13M17.8 6.2L19 5M3 21l9-9M12.2 6.2L11 5" />
          </svg>
          <span>{t('inspiredBy')}</span>
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ marginLeft: 'auto', opacity: 0.6 }}>
            <path d="M9 18l6-6-6-6" />
          </svg>
        </button>
      </CollapsibleSection>



      {/* Brand — the brand-identity hub: logo + colors + typography +
          saved style presets. Logo and colors are workspace-level
          (useProfileStore), surfaced here so a user sets identity in one
          place; fonts moved here from Format because typeface is brand,
          not document setup. Apply/presets (BrandKit) sit at the bottom
          as consumers of the identity above. */}
      <CollapsibleSection openNonce={nonce.brand} closeNonce={closed.brand} onOpen={() => closeOthers('brand')} tour="section-brand" title={t('designSecBrand')} icon="M7 21a4 4 0 0 1-4-4V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v12a4 4 0 0 1-4 4zM5 19a2 2 0 1 0 4 0 2 2 0 0 0-4 0zM21 12.5L17.5 9 14 12.5l3.5 3.5L21 12.5zM17 16l-1.5-1.5">
        <div className="pl-mono pl-caps" style={{ fontSize: 9, color: 'var(--fg-3)', marginBottom: 8 }}>{t('brandLogo')}</div>
        <BrandLogoPanel />
        <div className="mt-3 pt-3 border-t border-gray-100">
          <div className="pl-mono pl-caps" style={{ fontSize: 9, color: 'var(--fg-3)', marginBottom: 8 }}>{t('colors')}</div>
          <BrandColorsPanel />
        </div>
        <div className="mt-3 pt-3 border-t border-gray-100">
          <div className="pl-mono pl-caps" style={{ fontSize: 9, color: 'var(--fg-3)', marginBottom: 8 }}>{t('brandSecFonts')}</div>
          <DocumentStylePanel
            scope="fonts"
            documentStyles={documentStyles}
            onDocumentStyleChange={onDocumentStyleChange}
          />
        </div>
        <div className="mt-3 pt-3 border-t border-gray-100">
          <BrandKit
            documentStyles={documentStyles}
            onDocumentStyleChange={onDocumentStyleChange}
          />
        </div>
        <div className="mt-3 pt-3 border-t border-gray-100">
          <PaletteLibrary
            documentStyles={documentStyles}
            onDocumentStyleChange={onDocumentStyleChange}
          />
        </div>
      </CollapsibleSection>

      {/* LAYOUT = formen på hela katalogen (dom 2026-11-30, kort
          editor-top-bars-cleanup): tabell eller kort, och det som förut hette
          Format (textstorlek, sidbakgrund, pappersformat, sidhuvud/sidfot).
          Ordet Format försvann; modellen är tre rader: Mall (förinställningen)
          · Varumärke (identiteten) · Layout (formen). Fästet section-format
          och id:t collapsible-typography lever kvar för rundturen och canvasens
          sidhuvud-piller. */}
      <CollapsibleSection id="collapsible-typography" openNonce={nonce.layout} closeNonce={closed.layout} onOpen={() => closeOthers('layout')} tour="section-format" title={t('designSecLayout')} icon="M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z">
        <LayoutModeToggle
          documentStyles={documentStyles}
          onDocumentStyleChange={onDocumentStyleChange}
        />
        <div style={{ height: 1, background: 'var(--rule)', margin: '14px 0' }} />
        <TextScaleRow />
        <DocumentStylePanel
          scope="page"
          documentStyles={documentStyles}
          onDocumentStyleChange={onDocumentStyleChange}
        />
        <div id="style-section-page-elements">
          <div style={{ height: 1, background: 'var(--rule)', margin: '14px 0' }} />
          <SizeControls size={size} onSizeChange={onSizeChange} />
          <div style={{ height: 1, background: 'var(--rule)', margin: '14px 0' }} />
          <MasterElementsPanel
            documentStyles={documentStyles}
            onDocumentStyleChange={onDocumentStyleChange}
          />
        </div>
      </CollapsibleSection>


      {/* Brand Kit section was here — folded into the top "Brand"
          section above so swatches + Apply button + presets all live
          together. */}
      {showInspector && (
        <DesignInspector
          onApply={onApplyTemplate || onDocumentStyleChange}
          onClose={() => setShowInspector(false)}
        />
      )}
    </div>
  );
}
