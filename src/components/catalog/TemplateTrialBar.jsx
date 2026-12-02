import { useEffect } from 'react';
import useCatalogPageStore from '../../store/useCatalogPageStore';
import { commitTrial, cancelTrial } from '../../lib/templateTrial';
import { CATALOG_TEMPLATES } from '../../data/catalogTemplates';
import { useT } from '../../i18n/useI18n';
import { trackActivation, FUNNEL } from '../../lib/activation';

// Raden medan hon provar en mall (kort template-journey-preview-revert):
// "Du provar Warm Sand på dina produkter. Inget är sparat. · Använd · Tillbaka".
// En titt (musen vilar på ett kort) får bara en liten etikett, ingen knapp.
// Esc = Tillbaka. `onApply(patch, trial)` är katalogens vanliga mallbyte.
export default function TemplateTrialBar({ onApply, style }) {
  const t = useT();
  const trial = useCatalogPageStore((s) => s.templateTrial);

  useEffect(() => {
    if (!trial || trial.peek) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') { cancelTrial(); trackActivation(FUNNEL.TEMPLATE_TRIAL, { action: 'back', id: trial.id, via: 'esc' }); } };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [trial]);

  if (!trial) return null;
  if (trial.peek) {
    return (
      <div data-template-peek className="pl-mono" style={{ position: 'fixed', top: 104, left: '50%', transform: 'translateX(-50%)', zIndex: 450, padding: '6px 10px', fontSize: 10, letterSpacing: '0.06em', background: 'var(--bg-2)', color: 'var(--fg-2)', border: '1px solid var(--rule-2)', borderRadius: 4, pointerEvents: 'none', ...style }}>
        {t('tplPeek', trial.label || '')}
      </div>
    );
  }
  const apply = () => {
    const done = commitTrial(onApply, (id) => CATALOG_TEMPLATES.find((x) => x.id === id)?.name || '');
    trackActivation(FUNNEL.TEMPLATE_TRIAL, { action: 'apply', id: done?.id });
  };
  const back = () => { cancelTrial(); trackActivation(FUNNEL.TEMPLATE_TRIAL, { action: 'back', id: trial.id }); };
  return (
    <div data-template-trial={trial.id} style={{ position: 'fixed', top: 96, left: '50%', transform: 'translateX(-50%)', zIndex: 450, display: 'flex', alignItems: 'center', gap: 12, padding: '8px 10px 8px 16px', background: 'var(--fg)', color: 'var(--bg)', borderRadius: 6, boxShadow: '0 10px 28px rgba(0,0,0,0.25)', fontSize: 13, maxWidth: 'calc(100vw - 32px)', ...style }}>
      <span>{t('tplTrying', trial.label || '')}</span>
      <button type="button" data-trial-apply onClick={apply} style={{ height: 30, padding: '0 14px', borderRadius: 4, border: 0, background: 'var(--accent)', color: '#0a0a0a', fontWeight: 600, cursor: 'pointer' }}>{t('tplTryApply')}</button>
      <button type="button" data-trial-back onClick={back} style={{ height: 30, padding: '0 14px', borderRadius: 4, border: '1px solid color-mix(in srgb, var(--bg) 40%, transparent)', background: 'transparent', color: 'var(--bg)', cursor: 'pointer' }}>{t('tplTryBack')}</button>
    </div>
  );
}
