import { useState, useRef, useEffect, useMemo } from 'react';
import { FONT_LIST, preloadAllFonts } from '../../hooks/useGoogleFonts';
import useProfileStore from '../../store/useProfileStore';
import { useT } from '../../i18n/useI18n';

// Namnen på typsnittsfamiljerna är fackord som heter likadant på båda språken,
// utom Alla och Handskrift.
const CATEGORIES = [
  { key: 'all', labelKey: 'fpAll' },
  { key: 'sans-serif', label: 'Sans' },
  { key: 'serif', label: 'Serif' },
  { key: 'display', label: 'Display' },
  { key: 'handwriting', labelKey: 'fpScript' },
  { key: 'monospace', label: 'Mono' },
];
const catLabel = (key, t) => {
  const c = CATEGORIES.find((x) => x.key === key);
  return c ? (c.labelKey ? t(c.labelKey) : c.label) : key;
};

// Listan följer appens tema (mörk eller ljus) i stället för att vara vit i den
// mörka appen (småskav 11, UX-ronden 2026-12-07). Bara tokens, inga egna färger.
// Luft och textstorlek ligger inline: appens knappåterställning
// (`.pl-root button` nollar padding och font) slår Tailwind-klasserna.
const GROUP = { padding: '6px 12px', fontSize: 9, letterSpacing: '0.08em', textTransform: 'uppercase', fontFamily: 'var(--mono)', color: 'var(--fg-3)', background: 'var(--bg-3)', position: 'sticky', top: 0, zIndex: 1 };

export default function FontPicker({ value, onChange, previewText, triggerClassName, triggerStyle }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('all');
  const [dropPos, setDropPos] = useState({ top: 0, left: 0, width: 280 });
  const ref = useRef(null);
  const dropRef = useRef(null);
  // Ett importerat typsnitt sparades före 13 dec utan `value` (bara namnet),
  // och då satte ett klick typsnittet till undefined. Namnet ÄR värdet.
  const storedCustomFonts = useProfileStore((s) => s.customFonts);
  const customFonts = useMemo(
    () => (storedCustomFonts || []).map((f) => (f.value ? f : { ...f, value: f.name })),
    [storedCustomFonts],
  );
  const addCustomFont = useProfileStore((s) => s.addCustomFont);

  useEffect(() => {
    function handleClick(e) {
      if (ref.current && !ref.current.contains(e.target) && dropRef.current && !dropRef.current.contains(e.target)) setOpen(false);
    }
    function handleKey(e) { if (e.key === 'Escape') { e.stopPropagation(); setOpen(false); } }
    if (open) {
      document.addEventListener('mousedown', handleClick);
      document.addEventListener('keydown', handleKey);
    }
    return () => {
      document.removeEventListener('mousedown', handleClick);
      document.removeEventListener('keydown', handleKey);
    };
  }, [open]);

  function handleOpen() {
    preloadAllFonts();
    if (!open && ref.current) {
      const rect = ref.current.getBoundingClientRect();
      const w = Math.min(320, Math.max(240, rect.width + 60));
      const left = Math.max(8, rect.right - w);
      // The list caps at max-h-96 (384px). If it won't fit below and there's more
      // room above, flip it up — anchored to the trigger's TOP via `bottom` so it
      // grows upward and stays glued to the trigger regardless of its height
      // (Cowork fynd 6: the dropdown opened downward off the bottom of the view).
      const DROP_H = 384;
      const spaceBelow = window.innerHeight - rect.bottom;
      if (spaceBelow < DROP_H && rect.top > spaceBelow) {
        setDropPos({ bottom: Math.max(8, window.innerHeight - rect.top + 4), left, width: w });
      } else {
        setDropPos({ top: rect.bottom + 4, left, width: w });
      }
    }
    setOpen(!open);
  }

  function handleUploadFont() {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.ttf,.otf,.woff,.woff2';
    input.onchange = async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const name = file.name.replace(/\.(ttf|otf|woff2?)/i, '');
      const reader = new FileReader();
      reader.onload = () => {
        const dataUrl = reader.result;
        // Register font face
        const fontFace = new FontFace(name, `url(${dataUrl})`);
        fontFace.load().then((loaded) => {
          document.fonts.add(loaded);
          addCustomFont({ name, value: name, dataUrl });
          onChange(name);
          setOpen(false);
        });
      };
      reader.readAsDataURL(file);
    };
    input.click();
  }

  const preview = previewText?.slice(0, 24) || 'AaBbCc 123';
  const systemFonts = FONT_LIST.filter((f) => f.isSystem);
  const googleFonts = FONT_LIST.filter((f) => !f.isSystem);

  const filterList = (list) => {
    let result = list;
    if (search) result = result.filter((f) => f.name.toLowerCase().includes(search.toLowerCase()));
    if (category !== 'all') result = result.filter((f) => f.category === category);
    return result;
  };

  const filteredSystem = category === 'all' ? (search ? systemFonts.filter((f) => f.name.toLowerCase().includes(search.toLowerCase())) : systemFonts) : [];
  const filteredGoogle = filterList(googleFonts);
  const filteredCustom = customFonts.filter((f) => !search || f.name.toLowerCase().includes(search.toLowerCase()));

  // Load custom fonts on mount
  useEffect(() => {
    customFonts.forEach((f) => {
      if (f.dataUrl && !document.fonts.check(`16px "${f.name}"`)) {
        const fontFace = new FontFace(f.name, `url(${f.dataUrl})`);
        fontFace.load().then((loaded) => document.fonts.add(loaded));
      }
    });
  }, [customFonts]);

  const currentName = FONT_LIST.find((f) => f.value === value)?.name
    || customFonts.find((f) => f.value === value)?.name
    || value;

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={handleOpen}
        className={triggerClassName ?? 'text-xs border rounded px-2 py-0.5 w-full min-w-0 text-left flex items-center justify-between gap-1 hover:bg-gray-50'}
        style={{ fontFamily: value, ...triggerStyle }}
      >
        <span className="truncate">{currentName}</span>
        <svg className="w-3 h-3 text-gray-400 shrink-0" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" d="m19.5 8.25-7.5 7.5-7.5-7.5" />
        </svg>
      </button>

      {open && (
        <div ref={dropRef} data-font-picker-list className="fixed z-[9999] max-h-96 overflow-hidden flex flex-col" style={{ top: dropPos.top, bottom: dropPos.bottom, left: dropPos.left, width: dropPos.width, background: 'var(--bg-2)', border: '1px solid var(--rule-2)', boxShadow: '0 18px 40px -12px rgba(0,0,0,0.55)', color: 'var(--fg)' }}>
          {/* Search */}
          <div className="p-2" style={{ borderBottom: '1px solid var(--rule)', flexShrink: 0 }}>
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t('fpSearch')}
              className="w-full text-xs px-2 py-1.5 outline-none"
              style={{ background: 'var(--bg-3)', border: '1px solid var(--rule-2)', color: 'var(--fg)', fontSize: 12, padding: '6px 8px' }}
              autoFocus
            />
          </div>

          {/* Category filter */}
          {/* flexShrink 0: listan under är lång, och raden trycktes ihop till 6 px (mätt 2026-12-08). */}
          <div className="flex gap-1 px-2 py-1.5 overflow-x-auto" style={{ borderBottom: '1px solid var(--rule)', flexShrink: 0 }}>
            {CATEGORIES.map((c) => (
              <button
                key={c.key}
                onClick={() => setCategory(c.key)}
                className="text-[10px] px-2 py-0.5 whitespace-nowrap"
                style={{ fontSize: 10, padding: '2px 8px', border: '1px solid ' + (category === c.key ? 'var(--accent)' : 'var(--rule-2)'), background: category === c.key ? 'var(--accent)' : 'transparent', color: category === c.key ? 'var(--bg)' : 'var(--fg-2)', cursor: 'pointer' }}
              >
                {c.labelKey ? t(c.labelKey) : c.label}
              </button>
            ))}
          </div>

          {/* Font list */}
          <div className="overflow-auto flex-1">
            {/* Custom fonts */}
            {filteredCustom.length > 0 && (
              <>
                <div style={GROUP}>{t('fpYourFonts')}</div>
                {filteredCustom.map((f) => (
                  <FontOption key={f.value} font={f} catText={catLabel(f.category, t)} selected={value === f.value} preview={preview} onSelect={() => { onChange(f.value); setOpen(false); setSearch(''); }} />
                ))}
              </>
            )}

            {/* System fonts */}
            {filteredSystem.length > 0 && (
              <>
                <div style={GROUP}>{t('fpSystem')}</div>
                {filteredSystem.map((f) => (
                  <FontOption key={f.value} font={f} catText={catLabel(f.category, t)} selected={value === f.value} preview={preview} onSelect={() => { onChange(f.value); setOpen(false); setSearch(''); }} />
                ))}
              </>
            )}

            {/* Google fonts */}
            {filteredGoogle.length > 0 && (
              <>
                <div style={GROUP}>{t('fpGoogle')}</div>
                {filteredGoogle.map((f) => (
                  <FontOption key={f.value} font={f} catText={catLabel(f.category, t)} selected={value === f.value} preview={preview} onSelect={() => { onChange(f.value); setOpen(false); setSearch(''); }} />
                ))}
              </>
            )}

            {filteredSystem.length === 0 && filteredGoogle.length === 0 && filteredCustom.length === 0 && (
              <div className="px-3 py-4 text-xs text-center" style={{ color: 'var(--fg-3)' }}>{t('fpNone')}</div>
            )}
          </div>

          {/* Upload custom font */}
          <div className="p-2" style={{ borderTop: '1px solid var(--rule)', flexShrink: 0 }}>
            <button
              onClick={handleUploadFont}
              className="w-full text-xs py-2 flex items-center justify-center gap-1.5 pl-fp-row"
              style={{ color: 'var(--fg-2)', background: 'transparent', border: 0, cursor: 'pointer', fontSize: 12, padding: '8px 0' }}
            >
              <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 0 0 5.25 21h13.5A2.25 2.25 0 0 0 21 18.75V16.5m-13.5-9L12 3m0 0 4.5 4.5M12 3v13.5" />
              </svg>
              {t('fpUpload')}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function FontOption({ font, catText, selected, preview, onSelect }) {
  return (
    <button
      onClick={onSelect}
      className="w-full text-left px-3 py-2 pl-fp-row"
      data-selected={selected || undefined}
      style={{ background: selected ? 'var(--bg-3)' : 'transparent', border: 0, cursor: 'pointer', display: 'block', padding: '7px 12px', fontSize: 14 }}
    >
      <div className="flex items-center gap-1.5">
        {selected && <span className="text-xs" style={{ color: 'var(--accent)' }}>✓</span>}
        <span
          className="text-sm truncate"
          style={{ fontFamily: font.value, color: 'var(--fg)' }}
        >
          {font.name}
        </span>
        {font.category && <span className="text-[10px] ml-auto shrink-0" style={{ color: 'var(--fg-4)' }}>{catText}</span>}
      </div>
      <div className="text-[11px] truncate mt-0.5" style={{ fontFamily: font.value, color: 'var(--fg-3)' }}>
        {preview}
      </div>
    </button>
  );
}
