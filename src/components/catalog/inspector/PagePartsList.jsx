import useCatalogPageStore from '../../../store/useCatalogPageStore';
import { useT } from '../../../i18n/useI18n';
import { productPageParts, catalogWideParts, setPart, showAndSelect } from '../../../lib/pageParts';

// "Delar på sidan" (kort find-the-setting-anywhere, dom 2026-12-01): en rad per
// del sidan kan visa. Växeln slår på/av; namnet slår på OCH markerar delen, så
// dess inställningar öppnas. Avslagna delar står kvar, nedtonade: det är vägen
// tillbaka. Samma register i Produktsidor och under Layout (scope="catalog").
export default function PagePartsList({ scope = 'product', title = true }) {
  const t = useT();
  const ds = useCatalogPageStore((s) => s.documentStyles) || {};
  const parts = scope === 'catalog' ? catalogWideParts() : productPageParts(ds);
  return (
    <div data-page-parts={scope} style={{ marginBottom: 12 }}>
      {title && (
        <div className="pl-mono pl-caps" style={{ fontSize: 9, color: 'var(--fg-3)', margin: '0 0 6px' }}>{t('ppTitle')}</div>
      )}
      {parts.map((p) => {
        const on = p.isOn(ds);
        const label = t(p.label);
        return (
          <div key={p.id} data-page-part={p.id} data-on={on ? 'true' : 'false'}
            style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '1px 0' }}>
            <button type="button" data-page-part-name onClick={() => showAndSelect(p.id)}
              title={on ? t('ppSelectTip') : t('ppShowSelectTip')}
              style={{ flex: 1, textAlign: 'left', padding: '5px 6px', margin: '0 0 0 -6px', fontSize: 12, border: 0, borderRadius: 4, cursor: 'pointer',
                background: 'transparent', color: on ? 'var(--fg)' : 'var(--fg-4)' }}
              onMouseEnter={(e) => { e.currentTarget.style.background = 'var(--bg-3)'; }}
              onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent'; }}>
              {label}
            </button>
            <button type="button" role="switch" aria-checked={on} aria-label={label} data-page-part-switch
              onClick={() => setPart(p.id, !on, { t })}
              style={{ width: 30, height: 18, borderRadius: 9, border: 0, padding: 0, position: 'relative', cursor: 'pointer', flex: '0 0 auto',
                background: on ? 'var(--accent)' : 'var(--rule-2)' }}>
              <span style={{ position: 'absolute', top: 2, left: on ? 14 : 2, width: 14, height: 14, borderRadius: 7, background: 'var(--bg)', transition: 'left .12s' }} />
            </button>
          </div>
        );
      })}
    </div>
  );
}
