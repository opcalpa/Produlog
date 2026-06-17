import { useRef } from 'react';
import useProfileStore from '../../store/useProfileStore';
import { resizeImage } from '../../lib/resizeImage';
import { useT } from '../../i18n/useI18n';

// Brand logo surfaced in the DESIGN ▸ Brand section. Reads/writes the same
// useProfileStore.brandLogo as Profile ▸ Brand Assets, so editing in either
// place stays in sync (same pattern as BrandColorsPanel for colours). The
// logo is workspace-level identity, not per-catalog documentStyles. Placement
// on covers/headers still lives in the Inspector / Format toggles.
export default function BrandLogoPanel() {
  const t = useT();
  const brandLogo = useProfileStore((s) => s.brandLogo);
  const setBrandLogo = useProfileStore((s) => s.setBrandLogo);
  const clearBrandLogo = useProfileStore((s) => s.clearBrandLogo);
  const inputRef = useRef(null);

  async function handleUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    const dataUrl = await resizeImage(file);
    setBrandLogo(dataUrl);
    if (inputRef.current) inputRef.current.value = '';
  }

  const btn = {
    fontSize: 9, padding: '5px 10px', cursor: 'pointer',
    background: 'transparent', color: 'var(--fg-2)', border: '1px solid var(--rule-2)',
  };

  return (
    <div className="flex flex-col gap-2">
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
