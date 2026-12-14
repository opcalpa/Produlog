import { useState, useEffect } from 'react';
import DesignInspector from '../DesignInspector';
import LookDoors from './LookDoors';

/* Inspektorns ROT: det man ser när inget är markerat (kort `insp-root-design`,
   2026-11-06). Sedan 2026-12-14 (kort `insp-what-then-how`) är roten dörrar:
   "Din katalog i dag" med en rad per sak (Mall, Varumärke, Färger, Typsnitt,
   Bilder, Mellanrum, Sidan, Visa som). Samma komponenter och callbacks från
   CatalogPage som förut, bara skalet är nytt.

   WOW-grinden: Mall är den enda promotade raden. */
export default function CatalogRoot({
  documentStyles,
  onDocumentStyleChange,
  onApplyTemplate,
  onApplyFull,
  onOpenSaveTemplate,
  size,
  onSizeChange,
}) {
  const [showInspector, setShowInspector] = useState(false);
  // Design ▾ i verktygsraden (dom 2026-11-30) öppnar en dörr här:
  // `produlog:inspector-root` med detail 'template' | 'brand' | 'layout'.
  const [request, setRequest] = useState({ id: null, n: 0 });
  useEffect(() => {
    function onRoot(e) {
      const id = { template: 'template', brand: 'brand', layout: 'view' }[e?.detail];
      if (!id) return;
      setRequest((r) => ({ id, n: r.n + 1 }));
      requestAnimationFrame(() => {
        // 🔑 Inte scrollIntoView: den rullar ALLA förfäder, även editorns
        // overflow:hidden-skal, och då gled hela sidan upp och låste sig
        // (Calle 2026-12-01). Bara panelens egen rullruta får röra sig.
        const el = document.querySelector('[data-catalog-root] [data-look-door-open]');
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
      <LookDoors
        documentStyles={documentStyles}
        onDocumentStyleChange={onDocumentStyleChange}
        size={size}
        onSizeChange={onSizeChange}
        onApplyTemplate={onApplyTemplate}
        onApplyFull={onApplyFull}
        onOpenSaveTemplate={onOpenSaveTemplate}
        onShowInspector={() => setShowInspector(true)}
        request={request}
      />
      {showInspector && (
        <DesignInspector
          onApply={onApplyTemplate || onDocumentStyleChange}
          onClose={() => setShowInspector(false)}
        />
      )}
    </div>
  );
}
