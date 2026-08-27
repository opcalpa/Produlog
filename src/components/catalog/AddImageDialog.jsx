import { useState, useCallback } from 'react';
import { useT } from '../../i18n/useI18n';
import LibraryPickerModal from '../images/LibraryPickerModal';
import { resizeImage } from '../../utils/resizeImage';

// + Lägg till → Bild: TRE dörrar i stället för en (kort `add-image-from-library`).
//
// Calle 2026-08-27: "Add image ska kunna välja bland befintligt uppladdat
// bibliotek, både filer och bild-URLer och kunna browsa i dom olika mapparna
// som finns, eller som nu med ny filuppladdning eller URL inklippning."
//
// Fram till nu öppnade knappen en filväljare DIREKT — så en bild som redan låg
// i biblioteket (och som katalogen redan visar på korten) fick laddas upp en
// gång till för att kunna placeras fritt. Biblioteksväljaren med mappar och
// roller fanns redan (`LibraryPickerModal`); den var bara inte kopplad hit.
//
// Ingen ny väljare byggs alltså: dörr 1 ÄR den befintliga modalen.

const MAX = 280;

/** Naturlig storlek → en insättningsstorlek som får plats på en sida. */
function fitTo(w, h) {
  const scale = Math.min(MAX / (w || MAX), MAX / (h || MAX), 1);
  return { width: Math.round((w || MAX) * scale), height: Math.round((h || MAX) * scale) };
}

/** Mät en bild-URL utan att rita den. Faller tillbaka på en kvadrat. */
function measure(src) {
  return new Promise((resolve) => {
    const img = new Image();
    let done = false;
    // Timern MÅSTE rensas när bilden svarar: en kvarlämnad timer håller sidan
    // vid liv (syntes som force-killade Playwright-workers efter en grön svit).
    let timer = null;
    const finish = (w, h) => {
      if (done) return;
      done = true;
      if (timer) { clearTimeout(timer); timer = null; }
      resolve(fitTo(w, h));
    };
    img.onload = () => finish(img.naturalWidth, img.naturalHeight);
    img.onerror = () => finish(MAX, MAX);
    // En bild som aldrig svarar får inte hänga dialogen.
    timer = setTimeout(() => finish(MAX, MAX), 6000);
    img.src = src;
  });
}

export default function AddImageDialog({ onInsert, onClose }) {
  const t = useT();
  const [tab, setTab] = useState('library');
  const [url, setUrl] = useState('');
  const [busy, setBusy] = useState(false);

  const insert = useCallback(async (src) => {
    if (!src) return;
    setBusy(true);
    const size = await measure(src);
    setBusy(false);
    onInsert({ src, ...size });
    onClose();
  }, [onInsert, onClose]);

  const pickFile = useCallback(() => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.onchange = async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      setBusy(true);
      const { dataUrl, width, height } = await resizeImage(file);
      setBusy(false);
      onInsert({ src: dataUrl, ...fitTo(width, height) });
      onClose();
    };
    input.click();
  }, [onInsert, onClose]);

  // Dörr 1 är den befintliga biblioteksmodalen, oförändrad — mappar, roller,
  // sökning och allt. Att rita en egen hade gett två väljare som glider isär.
  //
  // 🔑 Växlaren MÅSTE följa med hit. Fram till 2026-08-27 låg <Tabs> bara i
  // returen nedan, och eftersom `tab` startar på 'library' renderades den aldrig:
  // dialogen öppnade biblioteket och det fanns ingen väg till Ladda upp eller
  // URL. Mätt: 0 flikar, 0 uppladdningsknapp, 0 URL-fält i DOM:en. Dörrarna
  // fanns i koden men inte i produkten — precis det PLG-grinden finns för.
  if (tab === 'library') {
    return (
      <LibraryPickerModal
        title={t('addImageTitle')}
        subtitle={t('addImageLibrarySub')}
        headerExtra={<Tabs tab={tab} setTab={setTab} t={t} light />}
        onSelect={(img) => insert(img?.src)}
        onClose={onClose}
      />
    );
  }

  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 10000, display: 'flex', alignItems: 'center', justifyContent: 'center' }} data-add-image-dialog>
      <div style={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,0.5)' }} onClick={onClose} />
      <div style={{
        position: 'relative', width: 'min(420px, 92vw)', background: 'var(--bg-2, #16161c)',
        color: 'var(--fg, #fff)', border: '1px solid var(--rule, #333)', borderRadius: 14, padding: 20,
      }}>
        <div className="pl-mono pl-caps" style={{ fontSize: 10, color: 'var(--fg-3)', marginBottom: 12 }}>{t('addImageTitle')}</div>
        <Tabs tab={tab} setTab={setTab} t={t} />
        {tab === 'upload' && (
          <button onClick={pickFile} disabled={busy} data-add-image-action="upload" className="pl-mono"
            style={{ width: '100%', padding: 12, marginTop: 14, cursor: 'pointer', background: 'var(--accent)', color: 'var(--bg)', border: 0, borderRadius: 9, fontSize: 13 }}>
            {t('addImageChooseFile')}
          </button>
        )}
        {tab === 'url' && (
          <div style={{ marginTop: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
            <input
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') insert(url.trim()); }}
              placeholder="https://…"
              data-add-image-url
              className="pl-mono"
              style={{ width: '100%', padding: '9px 11px', background: 'var(--bg-3)', color: 'var(--fg)', border: '1px solid var(--rule-2)', borderRadius: 8, fontSize: 12 }}
            />
            <button onClick={() => insert(url.trim())} disabled={busy || !url.trim()} data-add-image-action="url" className="pl-mono"
              style={{ width: '100%', padding: 10, cursor: url.trim() ? 'pointer' : 'default', background: url.trim() ? 'var(--accent)' : 'var(--bg-3)', color: url.trim() ? 'var(--bg)' : 'var(--fg-4)', border: 0, borderRadius: 9, fontSize: 13 }}>
              {t('addImageInsert')}
            </button>
          </div>
        )}
        <button onClick={onClose} className="pl-mono"
          style={{ width: '100%', marginTop: 12, padding: 8, cursor: 'pointer', background: 'transparent', color: 'var(--fg-3)', border: 0, fontSize: 12 }}>
          {t('cancel')}
        </button>
      </div>
    </div>
  );
}

// `light` finns för att biblioteksmodalen är VIT oavsett tema — tema-variablerna
// (--fg-3, --rule-2) ger ljusgrå text på vit yta i mörkt läge, alltså oläsbara
// flikar. Egen palett här hellre än att göra hela modalen tema-medveten: det är
// en egen designfråga för ALLA modaler, inte något det här ska smyga in.
function Tabs({ tab, setTab, t, light = false }) {
  const items = [
    ['library', t('addImageTabLibrary')],
    ['upload', t('addImageTabUpload')],
    ['url', t('addImageTabUrl')],
  ];
  const on = light ? '#111827' : 'var(--accent)';
  const onText = light ? '#ffffff' : 'var(--bg)';
  const offText = light ? '#6b7280' : 'var(--fg-3)';
  const offRule = light ? '#d1d5db' : 'var(--rule-2)';
  return (
    <div style={{ display: 'flex', gap: 4, width: light ? 320 : 'auto', maxWidth: '100%' }}>
      {items.map(([id, label]) => (
        <button key={id} onClick={() => setTab(id)} data-add-image-tab={id} className="pl-mono"
          style={{
            flex: 1, padding: '7px 0', fontSize: 10, cursor: 'pointer', borderRadius: 7,
            background: tab === id ? on : 'transparent',
            color: tab === id ? onText : offText,
            border: '1px solid ' + (tab === id ? on : offRule),
          }}>{label}</button>
      ))}
    </div>
  );
}
