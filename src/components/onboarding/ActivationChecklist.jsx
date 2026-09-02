import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import useTableStore from '../../store/useTableStore';
import useProfileStore from '../../store/useProfileStore';
import useImageStore from '../../store/useImageStore';
import useCatalogPageStore from '../../store/useCatalogPageStore';
import { countImages } from '../../lib/readinessCore';
import { catalogGapList } from '../../lib/firstViewRules';
import { trackActivation, ACTIVATION } from '../../lib/activation';
import { useT } from '../../i18n/useI18n';

// LUCKLISTA — vad som FAKTISKT återstår, läst ur tillståndet efter import.
//
// 🔑 DEN BAD OM DET IMPORTEN REDAN GÖR (wow-checklist-reads-the-import).
//
// Fram till 2026-09-02 var det här en aktiveringsstege med tre fasta läxor:
// "Name your brand · Upload product photos · Set up your collection page".
// Alla tre skrivs numera av URL-importen (afterImport.js, 2026-09-01) — och
// listan visades dessutom FÖRE någon import alls: den hade, mätt, INGEN
// radvakt. En färsk användare mötte alltså "0 of 3 done — Do it ×3" på en tom
// tabell, rakt under en ruta som sa "Everything here is optional". Två röster,
// motsatta besked.
//
// Två regler ur det:
//   1. RADVAKT. Ingenting att granska förrän det finns data att granska.
//      Tomvyn tillhör EmptyTableOnramp — EN dörr, inget annat (WOW-linsen).
//   2. LÄS, ANTA INTE. Punkterna härleds ur samma mått som resten av huset
//      (`catalogGapList` i lib/firstViewRules, som läser readinessFromState —
//      samma motor som ReadinessGauge, ingen parallell bedömning), och en punkt
//      vars villkor redan är uppfyllt renderas ALDRIG.
//      En avbockad läxa är fortfarande en läxa; en läxa som aldrig fanns är
//      bättre. Därför inga ✓-rader, ingen progress-bar, ingen "0 of 3".
//
// Guardrail: listan skriver ingenting. Varje rad är en NAVIGERING till den yta
// som redan äger den ändringen.
const DISMISS_KEY = 'pl-activation-dismissed';
const FIRED_KEY = 'pl-activation-fired';

export default function ActivationChecklist() {
  const t = useT();
  const navigate = useNavigate();
  const headers = useTableStore((s) => s.headers);
  const rows = useTableStore((s) => s.rows);
  const brandName = useProfileStore((s) => s.brandName);
  const companyName = useProfileStore((s) => s.companyName);
  const documentStyles = useCatalogPageStore((s) => s.documentStyles);
  const specialPages = useCatalogPageStore((s) => s.specialPages);
  const folders = useImageStore((s) => s.folders);

  const [dismissed, setDismissed] = useState(() => {
    try { return localStorage.getItem(DISMISS_KEY) === '1'; } catch { return false; }
  });

  const hasRows = rows.length > 0;
  const front = specialPages?.page_front;

  // Regeln är REN och unit-testad (catalogGapList) — komponenten översätter
  // bara nycklar till copy och en navigering.
  const gaps = catalogGapList({
    headers, rows, brandName, companyName, documentStyles,
    imageCount: countImages(folders),
    coverEnabled: !!front?.enabled,
    coverImage: front?.heroImage || '',
  });

  const COPY = {
    photos: (g) => ({
      label: g.count ? t('readinessGapPhotos', g.count) : t('readinessGapPhotosNone'),
      hint: t('gapPhotosHint'),
      to: '/images',
    }),
    cover: () => ({ label: t('readinessGapCover'), hint: t('gapCoverHint'), to: '/catalog' }),
    brand: () => ({ label: t('readinessGapBrand'), hint: t('gapBrandHint'), to: '/profile' }),
  };

  const items = gaps.map((g) => {
    const c = COPY[g.key](g);
    return { key: g.key, label: c.label, hint: c.hint, go: () => navigate(c.to) };
  });

  // Mätningen behålls, men på luckans FRÅNVARO: eventet fyras första gången en
  // lucka är stängd, en gång per lucka per enhet. Tyst tills det finns rader —
  // annars rapporterar en tom tabell "klart" på allt den aldrig försökt.
  useEffect(() => {
    if (!hasRows) return;
    const open = new Set(items.map((i) => i.key));
    const doneKeys = ['photos', 'cover', 'brand'].filter((k) => !open.has(k));
    let fired;
    try { fired = new Set(JSON.parse(localStorage.getItem(FIRED_KEY) || '[]')); } catch { fired = new Set(); }
    let changed = false;
    for (const key of doneKeys) {
      if (!fired.has(key)) { trackActivation(ACTIVATION.CHECKLIST_STEP, { step: key }); fired.add(key); changed = true; }
    }
    if (changed) { try { localStorage.setItem(FIRED_KEY, JSON.stringify([...fired])); } catch { /* ignore */ } }
    // items är härlett ur samma tillstånd som deps nedan; att lista det hade
    // fyrat effekten varje render (ny array-referens).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasRows, brandName, companyName, folders, rows, headers, specialPages]);

  // Radvakt först: tomvyn äger EmptyTableOnramp ensam.
  if (!hasRows || dismissed || items.length === 0) return null;

  const dismiss = () => {
    try { localStorage.setItem(DISMISS_KEY, '1'); } catch { /* storage blocked */ }
    setDismissed(true);
  };

  return (
    <div
      data-gap-list
      style={{
        margin: '16px 16px 20px',
        border: '1px solid var(--rule-2, #2a2a2e)',
        borderRadius: 12,
        background: 'var(--bg-2, #141416)',
        overflow: 'hidden',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '14px 18px 6px' }}>
        <div className="pl-display" style={{ fontSize: 15, fontWeight: 700, color: 'var(--fg)' }}>
          {t('gapListTitle')}
        </div>
        <button
          onClick={dismiss}
          title={t('emptyOnrampDismiss')}
          aria-label={t('emptyOnrampDismiss')}
          style={{ width: 26, height: 26, borderRadius: 6, border: 0, background: 'transparent', color: 'var(--fg-3)', cursor: 'pointer', fontSize: 13 }}
        >
          ✕
        </button>
      </div>

      <div style={{ padding: '4px 12px 14px' }}>
        {items.map((it) => (
          <div
            key={it.key}
            data-gap={it.key}
            style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '9px 8px', borderRadius: 8 }}
          >
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: 13, fontWeight: 500, color: 'var(--fg)' }}>{it.label}</div>
              <div style={{ fontSize: 11, color: 'var(--fg-3)' }}>{it.hint}</div>
            </div>
            <button
              onClick={it.go}
              style={{
                flex: '0 0 auto', height: 30, padding: '0 14px', borderRadius: 7,
                fontSize: 12, fontWeight: 600, cursor: 'pointer',
                background: 'var(--bg-3, #1c1c20)', color: 'var(--fg, #eaeaef)',
                border: '1px solid var(--rule-2, #2a2a2e)',
              }}
            >
              {t('readinessFix')}
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
