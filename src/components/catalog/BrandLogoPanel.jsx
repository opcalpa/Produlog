import { useRef, useState } from 'react';
import useProfileStore from '../../store/useProfileStore';
import { resizeImage } from '../../lib/resizeImage';
import { fetchSiteLogo } from '../../lib/brandIngest';
import { urlFromText } from '../../lib/classifyDrop';
import { useT } from '../../i18n/useI18n';

// Brand logo surfaced in the DESIGN ▸ Brand section. Reads/writes the same
// useProfileStore.brandLogo as Profile ▸ Brand Assets, so editing in either
// place stays in sync (same pattern as BrandColorsPanel for colours). The
// logo is workspace-level identity, not per-catalog documentStyles. Placement
// on covers/headers still lives in the Inspector / Format toggles.
//
// "Hämta från min webbplats" (2026-08-25): samma DOM-probe som stilmatchningen
// använder, men BARA loggan — ingen VLM, inga tokens. Till skillnad från
// loggan som kommer på köpet vid en stilmatchning (som aldrig rör en befintlig)
// har hon HÄR bett om den, så knappen får ersätta — med Ångra. En knapp som
// heter "hämta min logga" och sedan inte gör det är värre än överskrivningen.
export default function BrandLogoPanel() {
  const t = useT();
  const brandLogo = useProfileStore((s) => s.brandLogo);
  const setBrandLogo = useProfileStore((s) => s.setBrandLogo);
  const clearBrandLogo = useProfileStore((s) => s.clearBrandLogo);
  const inputRef = useRef(null);

  const [fetchOpen, setFetchOpen] = useState(false);
  const [url, setUrl] = useState('');
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState(null);      // { text, tone: 'ok' | 'warn' }
  const [previous, setPrevious] = useState(null); // loggan FÖRE hämtningen, för Ångra

  async function handleUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    const dataUrl = await resizeImage(file);
    setBrandLogo(dataUrl);
    if (inputRef.current) inputRef.current.value = '';
  }

  async function fetchFromSite() {
    const full = urlFromText(url);
    if (!full || busy) return;
    setBusy(true);
    setNote(null);
    try {
      const res = await fetchSiteLogo(full);
      if (res.logo) {
        setPrevious(brandLogo || '');
        setBrandLogo(res.logo);
        setNote({ text: t('brandLogoFetched'), tone: 'ok' });
        setFetchOpen(false);
        setUrl('');
      } else {
        setNote({ text: res.error === 'NO_LOGO' ? t('brandLogoFetchNone') : t('brandLogoFetchFail'), tone: 'warn' });
      }
    } catch {
      setNote({ text: t('brandLogoFetchFail'), tone: 'warn' });
    } finally {
      setBusy(false);
    }
  }

  function undoFetch() {
    if (previous === null) return;
    if (previous) setBrandLogo(previous); else clearBrandLogo();
    setPrevious(null);
    setNote(null);
  }

  const btn = {
    fontSize: 9, padding: '5px 10px', cursor: 'pointer',
    background: 'transparent', color: 'var(--fg-2)', border: '1px solid var(--rule-2)',
  };

  return (
    <div className="flex flex-col gap-2">
      {/* Kranen som fyller rutan under — ligger överst med avsikt. */}
      {!fetchOpen ? (
        <button
          className="pl-mono pl-caps"
          style={{ ...btn, width: '100%', color: 'var(--accent)', borderColor: 'var(--accent)' }}
          onClick={() => { setFetchOpen(true); setNote(null); }}
        >
          {t('brandLogoFetch')}
        </button>
      ) : (
        <div className="flex gap-1">
          <input
            autoFocus
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') fetchFromSite(); if (e.key === 'Escape') setFetchOpen(false); }}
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
            style={{ ...btn, color: 'var(--accent)', borderColor: 'var(--accent)', opacity: busy || !urlFromText(url) ? 0.5 : 1 }}
            disabled={busy || !urlFromText(url)}
            onClick={fetchFromSite}
          >
            {busy ? t('brandLogoFetching') : t('brandLogoFetchGo')}
          </button>
        </div>
      )}

      {note && (
        <div className="pl-mono" style={{ fontSize: 9, lineHeight: 1.5, color: note.tone === 'warn' ? 'var(--warn, #d9a441)' : 'var(--good, #7fd18a)', display: 'flex', gap: 8, alignItems: 'center' }}>
          <span style={{ flex: 1 }}>{note.text}</span>
          {note.tone === 'ok' && previous !== null && (
            <button className="pl-mono pl-caps" style={{ ...btn, padding: '2px 6px' }} onClick={undoFetch}>{t('brandLogoUndo')}</button>
          )}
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
