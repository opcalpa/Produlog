import { useState, useEffect } from 'react';
import LayoutModeToggle from '../LayoutModeToggle';
import SizeControls from '../SizeControls';
import MasterElementsPanel from '../MasterElementsPanel';
import DocumentStylePanel from '../DocumentStylePanel';
import TextScaleRow from './TextScaleRow';
import { ChromeSlider } from '../panelControls';
import { normalizeLayout } from '../../../lib/layoutNormalize';
import { useT } from '../../../i18n/useI18n';

/* Dörrarna under "Din katalog i dag" (kort `insp-what-then-how`, dom 2026-12-14:
   Finjustera stryks). Varje rad säger vad katalogen har i dag; klick öppnar
   dörren på samma plats och visar valen direkt, utan ett extra klick.
   Steg 1: Visa som och Sidan, som ersätter sektionen Layout. Samma komponenter
   och samma nycklar som förut (skyddsräcke 1): bara skalet är nytt. */
export default function LookDoors({ documentStyles, onDocumentStyleChange, size, onSizeChange, openNonce = 0, closeNonce = 0, onOpen }) {
  const t = useT();
  const s = documentStyles || {};
  const [door, setDoor] = useState(null);
  useEffect(() => { if (openNonce) setDoor('view'); }, [openNonce]);
  useEffect(() => { if (closeNonce) setDoor(null); }, [closeNonce]);
  const open = (d) => { setDoor(d); onOpen?.(); };

  const n = normalizeLayout(s);
  const viewSub = n.layout === 'table' ? t('lmTable') : `${t('lmVisual')}, ${t('lookPerRow', n.itemsPerRow)}`;
  const pageSub = `${size?.template === 'Custom' ? t('szCustom') : (size?.template || 'A4')}, ${(size?.landscape ? t('szLandscape') : t('szPortrait')).toLowerCase()}`;
  const DOORS = [
    { id: 'view', name: t('lookDoorView'), sub: viewSub },
    { id: 'page', name: t('lookDoorPage'), sub: pageSub },
  ];
  const rule = <div style={{ height: 1, background: 'var(--rule)', margin: '14px 0' }} />;

  if (!door) {
    return (
      <div data-look-doors style={{ marginTop: 6 }}>
        <div className="pl-mono pl-caps" style={{ fontSize: 9, color: 'var(--fg-3)', margin: '8px 8px 4px' }}>{t('lookToday')}</div>
        {DOORS.map((d) => (
          <button
            key={d.id}
            type="button"
            data-look-door={d.id}
            onClick={() => open(d.id)}
            style={{ display: 'flex', alignItems: 'center', gap: 8, width: '100%', padding: '9px 8px', background: 'transparent', border: 0, borderTop: '1px solid var(--rule)', cursor: 'pointer', textAlign: 'left', color: 'var(--fg)' }}
          >
            <span style={{ fontSize: 12 }}>{d.name}</span>
            <span className="pl-mono" style={{ marginLeft: 'auto', fontSize: 10, color: 'var(--fg-3)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{d.sub}</span>
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" style={{ flexShrink: 0, opacity: 0.5 }}><path d="M9 18l6-6-6-6" /></svg>
          </button>
        ))}
      </div>
    );
  }

  const cur = DOORS.find((d) => d.id === door);
  return (
    <div data-look-door-open={door} style={{ marginTop: 6 }}>
      <button
        type="button"
        data-look-door-back
        onClick={() => setDoor(null)}
        style={{ display: 'flex', alignItems: 'center', gap: 4, background: 'transparent', border: 0, padding: '4px 4px', cursor: 'pointer', color: 'var(--fg-3)', fontSize: 11 }}
      >
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M15 18l-6-6 6-6" /></svg>
        {t('lookBack')}
      </button>
      <div style={{ fontSize: 14, color: 'var(--fg)', margin: '4px 4px 12px' }}>{cur.name}</div>
      <div style={{ padding: '0 4px' }}>
        {door === 'view' && (
          <>
            <LayoutModeToggle documentStyles={s} onDocumentStyleChange={onDocumentStyleChange} />
            {n.layout !== 'table' && (
              <div style={{ marginTop: 12 }}>
                <ChromeSlider label={t('lookProductsPerRow')} value={n.itemsPerRow} min={1} max={6} suffix=""
                  onChange={(v) => onDocumentStyleChange({ cardsPerRow: v })} />
              </div>
            )}
          </>
        )}
        {door === 'page' && (
          <>
            <SizeControls size={size} onSizeChange={onSizeChange} />
            <div style={{ marginTop: 12 }}>
              <ChromeSlider label={t('inspPageMargin')} value={s.pageMargin ?? 24} min={0} max={60}
                onChange={(v) => onDocumentStyleChange(s.gridGapLockToMargin ? { pageMargin: v, rowGap: v, columnGap: v } : { pageMargin: v })} />
            </div>
            {rule}
            <MasterElementsPanel documentStyles={s} onDocumentStyleChange={onDocumentStyleChange} />
            {rule}
            <TextScaleRow />
            <DocumentStylePanel scope="page" documentStyles={s} onDocumentStyleChange={onDocumentStyleChange} />
          </>
        )}
      </div>
    </div>
  );
}
