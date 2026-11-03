import { useState, useRef, useEffect } from 'react';
import useCatalogsStore from '../../store/useCatalogsStore';
import useProfileStore from '../../store/useProfileStore';
import { useT } from '../../i18n/useI18n';
import { askConfirm } from '../../lib/ask';

// Catalog switcher for the editor app-bar — a chevron next to the catalog-name
// input. Lets one brand hold several catalogs: switch, new, duplicate, delete.
// The name itself is edited via the app-bar input (wired to renameCatalog in
// CatalogPage), so this dropdown is purely navigation + lifecycle. Mirrors
// BrandSwitcher's dropdown chrome; switching reloads (same as the brand switch)
// so every store re-hydrates from the new catalog key.
export default function CatalogSwitcher() {
  const t = useT();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const ref = useRef(null);

  const catalogs = useCatalogsStore((s) => s.catalogs);
  const activeId = useCatalogsStore((s) => s.activeId);
  const switchCatalog = useCatalogsStore((s) => s.switchCatalog);
  const createCatalog = useCatalogsStore((s) => s.createCatalog);
  const duplicateCatalog = useCatalogsStore((s) => s.duplicateCatalog);
  const deleteCatalog = useCatalogsStore((s) => s.deleteCatalog);
  const brandName = useProfileStore((s) => s.brandName);

  const nameOf = (c) => (c?.name || '').trim() || (brandName?.trim() ? `${brandName.trim()} Catalog` : 'Untitled catalog');
  const active = catalogs.find((c) => c.id === activeId) || catalogs[0];
  const canDelete = catalogs.length > 1;

  useEffect(() => {
    if (!open) return undefined;
    function close(e) { if (ref.current && !ref.current.contains(e.target)) setOpen(false); }
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [open]);

  async function guard(fn) {
    if (busy) return;
    setBusy(true);
    try { await fn(); } finally { setBusy(false); }
  }

  const rowBase = {
    width: '100%', display: 'flex', alignItems: 'center', gap: 10,
    padding: '8px 14px', fontSize: 13, textAlign: 'left', border: 0,
    background: 'transparent', cursor: 'pointer', color: 'var(--fg-2)',
  };
  const hover = {
    onMouseEnter: (e) => { e.currentTarget.style.background = 'var(--bg-3)'; },
    onMouseLeave: (e) => { e.currentTarget.style.background = 'transparent'; },
  };

  return (
    <div className="relative" ref={ref} style={{ flexShrink: 0 }}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        title={active ? nameOf(active) : 'Catalogs'}
        className="pl-tt"
        style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: 22, height: 22, borderRadius: 5, color: 'var(--fg-3)', background: 'transparent' }}
        onMouseEnter={(e) => (e.currentTarget.style.background = 'var(--bg-3)')}
        onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
        data-tt="Catalogs"
      >
        <svg width="13" height="13" viewBox="0 0 16 16" fill="currentColor" className={`transition-transform ${open ? 'rotate-180' : ''}`}>
          <path d="M4.427 6.427a.75.75 0 0 1 1.06-.073L8 8.572l2.513-2.218a.75.75 0 1 1 .994 1.125l-3 2.647a.75.75 0 0 1-.994 0l-3-2.647a.75.75 0 0 1-.086-1.052z" />
        </svg>
      </button>

      {open && (
        <div
          className="pl-mono"
          style={{
            position: 'absolute', left: 0, top: '100%', marginTop: 6,
            background: 'var(--bg-2)', border: '1px solid var(--rule-2)',
            boxShadow: '0 18px 48px -10px rgba(0,0,0,0.6)',
            width: 264, zIndex: 50, padding: '4px 0', color: 'var(--fg)', borderRadius: 8,
          }}
        >
          <div className="pl-caps" style={{ padding: '8px 14px 6px', fontSize: 9, color: 'var(--fg-3)', letterSpacing: '0.18em' }}>
            Catalogs
          </div>
          {catalogs.map((c) => {
            const isActive = c.id === activeId;
            return (
              <button
                key={c.id}
                onClick={() => guard(() => switchCatalog(c.id))}
                style={{ ...rowBase, color: isActive ? 'var(--fg)' : 'var(--fg-2)', fontWeight: isActive ? 500 : 400 }}
                {...hover}
              >
                <span style={{ width: 18, display: 'flex', justifyContent: 'center', color: 'var(--fg-3)' }}>
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M4 4h11l5 5v11a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1z" /></svg>
                </span>
                <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{nameOf(c)}</span>
                {isActive && (
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="var(--accent)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                    <polyline points="20 6 9 17 4 12" />
                  </svg>
                )}
              </button>
            );
          })}

          <div style={{ borderTop: '1px solid var(--rule)', margin: '4px 0' }} />

          <button onClick={() => guard(() => createCatalog(`Catalog ${catalogs.length + 1}`))} style={rowBase} {...hover}>
            <span style={{ width: 18, display: 'flex', justifyContent: 'center', color: 'var(--fg-3)' }}>
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round"><line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" /></svg>
            </span>
            <span style={{ flex: 1 }}>New catalog</span>
          </button>

          <button onClick={() => guard(() => duplicateCatalog(activeId))} style={rowBase} {...hover}>
            <span style={{ width: 18, display: 'flex', justifyContent: 'center', color: 'var(--fg-3)' }}>
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="9" y="9" width="11" height="11" rx="1.5" /><path d="M5 15V5a1 1 0 0 1 1-1h9" /></svg>
            </span>
            <span style={{ flex: 1 }}>Duplicate this catalog</span>
          </button>

          <button
            onClick={async () => {
              if (!canDelete) return;
              if (await askConfirm({ title: t('railDeleteCatalogConfirm', nameOf(active)), confirmLabel: t('railDeleteCatalog'), danger: true })) guard(() => deleteCatalog(activeId));
            }}
            disabled={!canDelete}
            style={{ ...rowBase, color: canDelete ? 'var(--fg-2)' : 'var(--fg-4)', cursor: canDelete ? 'pointer' : 'not-allowed' }}
            onMouseEnter={(e) => { if (canDelete) e.currentTarget.style.background = 'var(--bg-3)'; }}
            onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
            title={canDelete ? '' : 'A brand needs at least one catalog'}
          >
            <span style={{ width: 18, display: 'flex', justifyContent: 'center', color: canDelete ? 'var(--fg-3)' : 'var(--fg-4)' }}>
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2m3 0v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6" /></svg>
            </span>
            <span style={{ flex: 1 }}>Delete this catalog</span>
          </button>
        </div>
      )}
    </div>
  );
}
