import { useRef, useState } from 'react';
import useProfileStore from '../../store/useProfileStore';
import { resizeImage } from '../../lib/resizeImage';
import { urlFromText } from '../../lib/classifyDrop';
import { useT } from '../../i18n/useI18n';

// Brand logo surfaced in the DESIGN ▸ Brand section. Reads/writes the same
// useProfileStore.brandLogo as Profile ▸ Brand Assets, so editing in either
// place stays in sync (same pattern as BrandColorsPanel for colours). The
// logo is workspace-level identity, not per-catalog documentStyles. Placement
// on covers/headers still lives in the Inspector / Format toggles.
//
// "Hämta från min webbplats" (2026-08-25) är en KRAN, inte en egen väg: den
// öppnar samma valkort som paste och Kaisa — produkter, stil, eller båda —
// via produlog:ingest-url. Första versionen hämtade bara loggan, tyst, och
// Calle läste det som ett fel när han klistrade in sin butik och varken
// produkter eller färger ändrades. Tre beteenden för samma "URL in" är den
// sortens inkonsekvens som gör en produkt svår att lita på. Loggan följer
// med stilen, och överlagringens toast är kvittot (med Ångra stilmatchning).
export default function BrandLogoPanel() {
  const t = useT();
  const brandLogo = useProfileStore((s) => s.brandLogo);
  const setBrandLogo = useProfileStore((s) => s.setBrandLogoByUser);
  const clearBrandLogo = () => useProfileStore.getState().setBrandLogoByUser('');
  const inputRef = useRef(null);

  const [fetchOpen, setFetchOpen] = useState(false);
  const [url, setUrl] = useState('');

  async function handleUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    const dataUrl = await resizeImage(file);
    setBrandLogo(dataUrl);
    if (inputRef.current) inputRef.current.value = '';
  }

  function openIngest() {
    const full = urlFromText(url);
    if (!full) return;
    window.dispatchEvent(new CustomEvent('produlog:ingest-url', { detail: { url: full } }));
    setFetchOpen(false);
    setUrl('');
  }

  const btn = {
    fontSize: 9, padding: '5px 10px', cursor: 'pointer',
    background: 'transparent', color: 'var(--fg-2)', border: '1px solid var(--rule-2)',
  };

  return (
    <div className="flex flex-col gap-2">
      {/* Kranen som fyller rutorna under — ligger överst med avsikt. */}
      {!fetchOpen ? (
        <button
          className="pl-mono pl-caps"
          style={{ ...btn, width: '100%', color: 'var(--accent)', borderColor: 'var(--accent)' }}
          onClick={() => setFetchOpen(true)}
        >
          {t('brandLogoFetch')}
        </button>
      ) : (
        <div className="flex gap-1">
          <input
            autoFocus
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') openIngest(); if (e.key === 'Escape') setFetchOpen(false); }}
            placeholder={t('obStorePlaceholder')}
            inputMode="url"
            autoCapitalize="off"
            autoCorrect="off"
            spellCheck={false}
            className="pl-mono"
            style={{ flex: 1, minWidth: 0, fontSize: 10, padding: '5px 8px', background: 'var(--bg)', border: '1px solid var(--rule-2)', color: 'var(--fg)', outline: 'none' }}
          />
          <button
            className="pl-mono pl-caps"
            style={{ ...btn, color: 'var(--accent)', borderColor: 'var(--accent)', opacity: urlFromText(url) ? 1 : 0.5 }}
            disabled={!urlFromText(url)}
            onClick={openIngest}
          >
            {t('brandLogoFetchGo')}
          </button>
        </div>
      )}

      {brandLogo ? (
        <>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 10, background: 'var(--bg)', border: '1px solid var(--rule-2)' }}>
            <img src={brandLogo} alt="Brand logo" style={{ maxHeight: 64, maxWidth: '100%', objectFit: 'contain' }} />
          </div>
          <div className="flex gap-2">
            <button className="pl-mono pl-caps" style={btn} onClick={() => inputRef.current?.click()}>{t('replace')}</button>
            <button className="pl-mono pl-caps" style={{ ...btn, color: '#d9534f', borderColor: 'rgba(217,83,79,0.4)' }} onClick={clearBrandLogo}>{t('remove')}</button>
          </div>
        </>
      ) : (
        <button className="pl-mono pl-caps" style={{ ...btn, padding: '10px', borderStyle: 'dashed', width: '100%' }} onClick={() => inputRef.current?.click()}>{t('uploadLogo')}</button>
      )}
      <input ref={inputRef} type="file" accept="image/*" onChange={handleUpload} className="hidden" />
      <p className="pl-mono" style={{ fontSize: 9, color: 'var(--fg-4)', lineHeight: 1.5 }}>{t('brandLogoHint')}</p>
    </div>
  );
}
