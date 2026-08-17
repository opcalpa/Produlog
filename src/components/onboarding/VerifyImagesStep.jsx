import { useState } from 'react';
import { useT } from '../../i18n/useI18n';

// onboarding-verifying-dialog — the images that DIDN'T auto-match a product by
// SKU-in-filename get a short verifying step (Kaisa-voiced) instead of landing
// as silent placeholders. Each image shows a best-guess product (fuzzy filename
// ↔ name) the user confirms or changes; anything left as "—" is simply skipped.
// Every question is motivated (we only ask about images we couldn't place) and
// the whole step is skippable. Links via the public image store (SKU tag) — the
// same association the catalog already renders by. Nothing is moved.
export default function VerifyImagesStep({ suggestions, products, onConfirm, onSkip }) {
  const t = useT();
  // rowId choice per image, pre-filled with the fuzzy suggestion (or '').
  const [choice, setChoice] = useState(() => {
    const init = {};
    for (const s of suggestions) init[s.imageId] = s.suggested?.rowId || '';
    return init;
  });

  const skuByRow = new Map(products.map((p) => [p.rowId, p.sku]));
  const chosenCount = Object.values(choice).filter(Boolean).length;

  const confirm = () => {
    // imageId → sku for every image the user linked to a product.
    const matches = [];
    for (const s of suggestions) {
      const rowId = choice[s.imageId];
      const sku = rowId ? skuByRow.get(rowId) : null;
      if (sku) matches.push({ imageId: s.imageId, sku });
    }
    onConfirm(matches);
  };

  const card = { display: 'flex', alignItems: 'center', gap: 12, padding: '10px 12px', border: '1px solid var(--rule-2)', background: 'var(--bg-2)', marginBottom: 8 };
  const sel = { flex: 1, minWidth: 0, fontSize: 12, padding: '8px 10px', background: 'var(--bg)', border: '1px solid var(--rule-2)', color: 'var(--fg)', fontFamily: 'inherit' };

  return (
    <div style={{ width: '100%', maxWidth: 640, margin: '0 auto', padding: 40 }}>
      <div className="pl-mono pl-caps pl-fg-3" style={{ fontSize: 10, marginBottom: 8 }}>{t('obVerifyImagesKicker')}</div>
      <h2 style={{ fontSize: 22, lineHeight: 1.25, margin: '0 0 8px', color: 'var(--fg)' }}>{t('obVerifyImagesTitle')}</h2>
      <p className="pl-fg-3" style={{ fontSize: 13, lineHeight: 1.5, margin: '0 0 22px' }}>
        {t('obVerifyImagesBody', suggestions.length)}
      </p>

      <div style={{ maxHeight: '48vh', overflowY: 'auto', marginBottom: 22 }}>
        {suggestions.map((s) => (
          <div key={s.imageId} style={card}>
            {s.src
              ? <img src={s.src} alt="" style={{ width: 44, height: 44, objectFit: 'cover', flexShrink: 0, border: '1px solid var(--rule-2)' }} />
              : <div style={{ width: 44, height: 44, flexShrink: 0, background: 'var(--bg-3)' }} />}
            <div style={{ minWidth: 0, flex: 1 }}>
              <div className="pl-mono" style={{ fontSize: 10, color: 'var(--fg-3)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', marginBottom: 5 }}>{s.filename}</div>
              <select
                value={choice[s.imageId] || ''}
                onChange={(e) => setChoice((c) => ({ ...c, [s.imageId]: e.target.value }))}
                style={{ ...sel, borderColor: choice[s.imageId] ? 'var(--accent)' : 'var(--rule-2)' }}
              >
                <option value="">{t('obVerifyImagesSkipOne')}</option>
                {products.map((p) => (
                  <option key={p.rowId} value={p.rowId}>{p.name || p.sku}</option>
                ))}
              </select>
            </div>
          </div>
        ))}
      </div>

      <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
        <button onClick={confirm} className="pl-btn pl-btn-acid pl-btn-caps pl-btn-lg" style={{ fontSize: 11, flex: 1 }}>
          {chosenCount ? t('obVerifyImagesConfirm', chosenCount) : t('obVerifyImagesContinue')}
        </button>
        <button onClick={onSkip} className="pl-btn pl-btn-line pl-btn-caps" style={{ fontSize: 10 }}>
          {t('obVerifyImagesSkipAll')}
        </button>
      </div>
    </div>
  );
}
