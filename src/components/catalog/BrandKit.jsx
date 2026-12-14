import { useState, useEffect } from 'react';
import useProfileStore from '../../store/useProfileStore';
import { wsKey, BASE_KEYS } from '../../lib/workspaceKey';
import { FIELD, CHROME_HEAD } from './panelControls';
import { CATALOG_TEMPLATES } from '../../data/catalogTemplates';
import TemplateLookToggle from './TemplateLookToggle';
import { brandLookAvailable } from '../../lib/applyTemplate';
import { useT } from '../../i18n/useI18n';
import { mapPaletteToTemplate } from '../../lib/paletteMapping';

function loadKits() {
  try {
    const raw = localStorage.getItem(wsKey(BASE_KEYS.brandKits));
    return raw ? JSON.parse(raw) : [];
  } catch { return []; }
}

function saveKits(kits) {
  localStorage.setItem(wsKey(BASE_KEYS.brandKits), JSON.stringify(kits));
}

export default function BrandKit({ documentStyles, onDocumentStyleChange, onOpenSaveTemplate }) {
  const t = useT();
  const brandColors = useProfileStore((s) => s.brandColors);
  // Växeln finns när varumärket har färger med roller (bakgrund, text, accent, rubrik);
  // annars ligger knappen som lägger på färgerna kvar.
  const lookAvail = brandLookAvailable(useProfileStore((s) => s));
  const [kits, setKits] = useState(loadKits);
  const [showSave, setShowSave] = useState(false);
  const [name, setName] = useState('');

  useEffect(() => { saveKits(kits); }, [kits]);

  function handleSave() {
    if (!name.trim()) return;
    const kit = {
      id: `kit_${Date.now()}`,
      name: name.trim(),
      createdAt: Date.now(),
      styles: { ...documentStyles },
    };
    setKits((prev) => [...prev, kit]);
    setName('');
    setShowSave(false);
  }

  function handleLoad(kit) {
    onDocumentStyleChange(kit.styles);
  }

  function handleDelete(kitId) {
    setKits((prev) => prev.filter((k) => k.id !== kitId));
  }

  const hasBrandColors = (brandColors?.length || 0) > 0;
  const currentTemplate = CATALOG_TEMPLATES.find((t) => t.id === documentStyles?.templateId) || null;

  // Smart, contrast-guarded mapping (0 credits): the vivid colour sings as
  // accent (price/lines), the darkest/lightest anchors readable headings, and
  // the template canvas is kept neutral. Explicit action — never auto-applied.
  function applyBrandColors() {
    const anchors = currentTemplate?.styles || documentStyles || {};
    const { patch } = mapPaletteToTemplate(brandColors, anchors);
    if (Object.keys(patch).length) onDocumentStyleChange(patch);
  }


  return (
    <div className="space-y-2">
      {/* Apply brand colors → documentStyles (kept in BrandKit because the
          mapping logic lives here; the redundant swatch preview row was
          removed since BrandColorsPanel renders the same swatches directly
          above in the merged "Brand" section). */}
      {/* EN växel i stället för "Apply brand colors" + "Revert to template default"
          (kort brand-fetch-preview-and-template-fonts, UX-rond 2026-12-07): samma
          Färger Mallens/Varumärkets som i Mall-menyn, och står den på Varumärkets
          följer katalogen varje färgändring ovan. */}
      {hasBrandColors && currentTemplate && lookAvail.colours ? (
        <>
          <TemplateLookToggle axes={['colours']} embedded />
          <p className="pl-mono" style={{ fontSize: 9, color: 'var(--fg-4)', lineHeight: 1.5, margin: '2px 0 0' }}>{t('brandColoursFollowHint')}</p>
        </>
      ) : hasBrandColors ? (
        <button
          onClick={applyBrandColors}
          className="pl-mono pl-caps w-full"
          style={{ fontSize: 10, padding: '8px 10px', cursor: 'pointer', background: 'var(--accent-tint)', color: 'var(--accent)', border: '1px solid var(--accent)' }}
        >
          {t('brandColoursApply')}
        </button>
      ) : (
        <p className="pl-mono" style={{ fontSize: 9, color: 'var(--fg-4)' }}>{t('brandColoursNone')}</p>
      )}

      {/* Style presets — separate concept from brand colors, gets a small
          divider + sub-header so the two functions read distinct even in
          one collapsible. */}
      <div style={{ borderTop: '1px solid var(--rule)', paddingTop: 8, marginTop: 8 }}>
        <div className="pl-mono pl-caps" style={{ ...CHROME_HEAD, margin: '0 0 8px' }}>
          {t('bkStylePresets')}
        </div>
      </div>

      {kits.length > 0 && (
        <div className="flex flex-col gap-1">
          {kits.map((kit) => (
            <div key={kit.id} className="flex items-center gap-2 group">
              <button
                onClick={() => handleLoad(kit)}
                className="flex-1 text-left truncate"
                style={{ fontSize: 11, padding: '6px 8px', cursor: 'pointer', background: 'var(--bg-3)', color: 'var(--fg)', border: '1px solid var(--rule-2)' }}
                title={`Apply "${kit.name}"`}
              >
                <span style={{ fontWeight: 500 }}>{kit.name}</span>
                <span className="ml-1" style={{ fontFamily: kit.styles.fontFamily, fontSize: 10, color: 'var(--fg-3)' }}>
                  Aa
                </span>
              </button>
              <button
                onClick={() => handleDelete(kit.id)}
                className="opacity-0 group-hover:opacity-100 transition-all p-1"
                style={{ color: 'var(--fg-3)', cursor: 'pointer' }}
                title="Delete"
              >
                <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              </button>
            </div>
          ))}
        </div>
      )}

      {showSave ? (
        <div className="flex gap-1">
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleSave()}
            placeholder="Template name..."
            className="pl-mono"
            style={{ ...FIELD, flex: 1 }}
            autoFocus
          />
          <button
            onClick={handleSave}
            className="pl-mono pl-caps"
            style={{ fontSize: 9, padding: '0 10px', cursor: 'pointer', background: 'var(--accent)', color: 'var(--bg)', border: '1px solid var(--accent)' }}
          >
            Save
          </button>
          <button
            onClick={() => setShowSave(false)}
            className="pl-mono pl-caps"
            style={{ fontSize: 9, padding: '0 10px', cursor: 'pointer', background: 'transparent', color: 'var(--fg-3)', border: '1px solid var(--rule-2)' }}
          >
            Cancel
          </button>
        </div>
      ) : (
        <button
          // EN sparväg (ordbeslut 3, Calle 2026-12-14): finns mallens spara
          // öppnas den, och det sparade hamnar under Mall. Gamla sparade
          // utseenden ovan går fortfarande att använda.
          onClick={() => (onOpenSaveTemplate ? onOpenSaveTemplate() : setShowSave(true))}
          className="pl-mono pl-caps w-full py-1 flex items-center justify-center gap-1"
          style={{ fontSize: 9, color: 'var(--accent)', background: 'transparent', border: 0, cursor: 'pointer' }}
        >
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z" />
            <polyline points="17 21 17 13 7 13 7 21" />
            <polyline points="7 3 7 8 15 8" />
          </svg>
          {onOpenSaveTemplate ? t('tplSaveCurrent') : t('bkSaveCurrent')}
        </button>
      )}

      {kits.length === 0 && !showSave && !onOpenSaveTemplate && (
        <p className="pl-mono" style={{ fontSize: 9, color: 'var(--fg-4)', textAlign: 'center' }}>
          {t('bkSaveHint')}
        </p>
      )}
    </div>
  );
}
