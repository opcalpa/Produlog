import { useState, useRef, useEffect } from 'react';
import LibraryPickerModal from '../images/LibraryPickerModal';
import { resizeImage } from '../../lib/resizeImage';

// Compact image picker for cover / special-page hero images. A single swatch
// button opens a menu: choose from the image library, upload from scratch, or
// remove. Shared by the left page panel and the right Inspector (CoverBody),
// so the affordance is identical wherever a cover image is set.
const MENU_W = 176; // matches w-44

// `testId` finns för att fästena i e2e ska vara data-attribut, aldrig
// etiketttext (smoke blev röd 2026-08-27 på just det). Rutan används på flera
// ställen i samma panel — fotot och loggan — så den behöver kunna skiljas åt.
export default function PageImagePicker({ value, onChange, onClear, testId, maxSize }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [menuPos, setMenuPos] = useState({ top: 0, left: 0 });
  const [libraryOpen, setLibraryOpen] = useState(false);
  const ref = useRef(null);
  const btnRef = useRef(null);
  const menuRef = useRef(null);

  // Position the menu with `fixed` so it escapes the Inspector's overflow:auto
  // clip + stacking context (same approach as FontPicker). Right-align its edge
  // to the trigger button; clamp to the viewport.
  function openMenu() {
    const r = btnRef.current?.getBoundingClientRect();
    if (r) {
      const left = Math.max(8, Math.min(r.right - MENU_W, window.innerWidth - MENU_W - 8));
      setMenuPos({ top: r.bottom + 4, left });
    }
    setMenuOpen(true);
  }

  useEffect(() => {
    if (!menuOpen) return undefined;
    function onDown(e) {
      if (ref.current?.contains(e.target) || menuRef.current?.contains(e.target)) return;
      setMenuOpen(false);
    }
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [menuOpen]);

  function uploadFromScratch() {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.onchange = async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      // `maxSize` satt = skala ned före lagring. Loggan behöver det: den bor i
      // PROFILEN, som persisteras och moln-synkas, så en 4 MB PNG rakt in som
      // data-URL äter av lagringskvoten vid varje sparning. Utan prop läses
      // filen som förut (omslagsbilden ska inte tappa upplösning i smyg).
      if (maxSize) { onChange(await resizeImage(file, maxSize)); return; }
      const reader = new FileReader();
      reader.onload = () => onChange(reader.result);
      reader.readAsDataURL(file);
    };
    input.click();
  }

  return (
    <span className="relative inline-flex items-center" ref={ref}>
      <button
        ref={btnRef}
        type="button"
        onClick={() => (menuOpen ? setMenuOpen(false) : openMenu())}
        data-image-picker={testId || undefined}
        className="w-9 h-9 rounded-md border border-gray-200 overflow-hidden flex items-center justify-center bg-gray-50 hover:border-indigo-300 transition-colors"
        title={value ? 'Change image' : 'Add image'}
      >
        {value ? (
          <img src={value} alt="" className="w-full h-full object-cover" />
        ) : (
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#9ca3af" strokeWidth="1.6" strokeLinecap="round"><path d="M12 5v14M5 12h14" /></svg>
        )}
      </button>
      {menuOpen && (
        <div ref={menuRef} className="fixed z-[9999] bg-white border border-gray-200 rounded-lg shadow-xl py-1 w-44" style={{ top: menuPos.top, left: menuPos.left }}>
          <button onClick={() => { setLibraryOpen(true); setMenuOpen(false); }} data-image-picker-action="library" className="w-full text-left px-3 py-1.5 text-xs text-gray-700 hover:bg-gray-50 flex items-center gap-2">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="18" height="18" rx="2" /><circle cx="8.5" cy="8.5" r="1.5" /><polyline points="21 15 16 10 5 21" /></svg>
            Choose from library
          </button>
          <button onClick={() => { uploadFromScratch(); setMenuOpen(false); }} data-image-picker-action="upload" className="w-full text-left px-3 py-1.5 text-xs text-gray-700 hover:bg-gray-50 flex items-center gap-2">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><polyline points="17 8 12 3 7 8" /><line x1="12" y1="3" x2="12" y2="15" /></svg>
            Upload…
          </button>
          {value && (
            <button onClick={() => { onClear(); setMenuOpen(false); }} data-image-picker-action="remove" className="w-full text-left px-3 py-1.5 text-xs text-red-500 hover:bg-red-50 flex items-center gap-2">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="3 6 5 6 21 6" /><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" /></svg>
              Remove
            </button>
          )}
        </div>
      )}
      {libraryOpen && (
        <LibraryPickerModal
          onSelect={(img) => { if (img?.src) onChange(img.src); setLibraryOpen(false); }}
          onClose={() => setLibraryOpen(false)}
        />
      )}
    </span>
  );
}
