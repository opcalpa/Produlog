import { useState } from 'react';
import useProfileStore from '../../store/useProfileStore';
import useCatalogPageStore from '../../store/useCatalogPageStore';
import useCustomStore from '../../store/useCustomStore';
import { useLang, useT } from '../../i18n/useI18n';
import { pickTextColor } from '../../utils/contrast';
import { proposalModel } from '../../lib/customizer/proposal';
import EditablePageText from './EditablePageText';

/* =========================================================================
   Sidan Förslag (kort custom-last-step-two-outcomes, fjärde domen, Calle
   2026-11-18: "hålla handen genom en så smidig snabb process till färdigt
   material som möjligt").

   En specialsida med fasta platser: remsan (logga · till · datum), rubriken,
   hälsningen, skisserna (en stor, eller två till sex i rader om tre med
   kundens märke ovanför), villkoren, Svara och kontakten. Allt ifyllt som går
   att veta; hälsning och villkor står som EXEMPEL i editorn (grå, märkt
   "Exempel, skriv över") och följer aldrig med i länk, PDF eller presentation
   (proposalModel med bare). Texten redigeras på sidan, som omslagens.
   ========================================================================= */

const serif = (ds) => ds.headerFontFamily || 'Fraunces, Georgia, serif';

export default function ProposalContent({ page = {}, rows = [], headers = [], imageLookup, documentStyles, bareMode = false, editable = false }) {
  const ds = documentStyles || {};
  const t = useT();
  const lang = useLang();
  const profile = useProfileStore((s) => s);
  const customers = useCustomStore((s) => s.customers);
  const setPageColors = useCatalogPageStore((s) => s.setPageColors);
  const [editing, setEditing] = useState(null);
  const m = proposalModel({ page, rows, headers, customers, profile, lang, bare: bareMode });

  const bg = page.customBg || ds.catalogBgColor || '';
  const ink = page.customTextColor || (bg ? pickTextColor(bg) : null) || ds.headerColor || '#1a1a1a';
  const dim = ds.cellColor || '#736356';
  const rule = ds.borderColor || 'rgba(0,0,0,0.14)';
  const body = ds.fontFamily || 'Inter Tight, Inter, sans-serif';

  const canEdit = editable && !bareMode;
  const commit = (key) => (v) => setPageColors(page.id, { [key]: v });
  // The sketch: the library image linked to the row's SKU (how a saved edition carries its picture).
  const imgOf = (it) => {
    const v = it.sku ? imageLookup?.getProductImage?.(it.sku, 'main') : null;
    return (typeof v === 'string' ? v : v?.src) || it.image || null;
  };

  // A text field: the seller's own text, our filled-in default, or an example (editor only).
  const text = (k, f, style, multiline = false, tag = true) => {
    if (!f) return null;
    const exampleStyle = f.example ? { color: dim, opacity: 0.75, fontStyle: 'italic' } : {};
    const inner = canEdit ? (
      <EditablePageText
        value={f.example ? '' : f.text}
        placeholder={f.text}
        editing={editing === k}
        onStartEdit={() => setEditing(k)}
        onStopEdit={() => setEditing(null)}
        onCommit={commit(k)}
        multiline={multiline}
        style={{ ...style, ...exampleStyle }}
        eid={`proposal-${k}`}
        bareMode={bareMode}
      />
    ) : <div style={{ ...style, ...exampleStyle }}>{f.text}</div>;
    if (!f.example || !canEdit) return <div key={k} data-proposal-field={k}>{inner}</div>;
    return (
      <div key={k} data-proposal-field={k} data-proposal-example title={t('proposalExampleTag')} style={{ position: 'relative', border: `1px dashed ${rule}`, padding: tag ? '8px 10px' : '2px 6px' }}>
        {tag && <span style={{ position: 'absolute', top: -8, left: 8, background: bg || '#ffffff', padding: '0 5px', fontSize: 8, letterSpacing: '0.12em', textTransform: 'uppercase', color: dim }}>{t('proposalExampleTag')}</span>}
        {inner}
      </div>
    );
  };

  const one = m.items.length <= 1;
  const item = m.items[0];

  return (
    <div data-proposal-page style={{ width: '100%', height: '100%', boxSizing: 'border-box', padding: '6% 7%', display: 'flex', flexDirection: 'column', gap: 18, color: ink, fontFamily: body, overflow: 'hidden' }}>
      {/* Remsan: varumärket · till vem · datum */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: `1px solid ${rule}`, paddingBottom: 12, gap: 12 }}>
        {profile.brandLogo
          ? <img src={profile.brandLogo} alt={m.reply?.brand || ''} style={{ height: 40, maxWidth: '45%', objectFit: 'contain', objectPosition: 'left center' }} />
          : <div style={{ fontFamily: serif(ds), fontSize: 18 }}>{profile.brandName || profile.companyName}</div>}
        <div style={{ fontSize: 9, letterSpacing: '0.18em', textTransform: 'uppercase', color: dim, textAlign: 'right', lineHeight: 1.6 }}>
          {m.to && text('to', m.to, { fontSize: 9, letterSpacing: '0.18em', textTransform: 'uppercase', textAlign: 'right' })}
          <div>{m.date}</div>
        </div>
      </div>

      {text("title", m.title, { fontFamily: serif(ds), fontStyle: 'italic', fontSize: 34, lineHeight: 1.1, margin: 0 })}
      {text("message", m.message, { fontSize: 13, lineHeight: 1.55 }, true)}

      {one ? (
        <div style={{ display: 'flex', gap: 28, flex: 1, minHeight: 0 }}>
          <div style={{ flex: '0 0 50%', background: '#e8dcc8', overflow: 'hidden' }}>
            {item && imgOf(item) && <img data-proposal-image src={imgOf(item)} alt={item.name} style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />}
          </div>
          <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 16 }}>
            {m.mark && <img data-proposal-mark src={m.mark} alt={m.customer} style={{ width: 64, height: 64, objectFit: 'contain' }} />}
            <div style={{ display: 'flex', flexDirection: 'column', fontSize: 11 }}>
              {item?.price && <Row label={m.priceLabel} rule={rule} dim={dim}><span>{item.price}</span></Row>}
              {m.terms.map((tr) => (
                <Row key={tr.key} label={tr.label} rule={rule} dim={dim}>
                  {text(tr.key, tr.value, { fontSize: 11, textAlign: 'right' }, false, false)}
                </Row>
              ))}
            </div>
            {m.reply && <Reply r={m.reply} />}
          </div>
        </div>
      ) : (
        <>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 16 }}>
            {m.items.map((it) => (
              <div key={it.id} style={{ display: 'flex', flexDirection: 'column', gap: 6, minWidth: 0 }}>
                {m.mark ? <img src={m.mark} alt="" style={{ height: 34, objectFit: 'contain' }} /> : null}
                <div style={{ aspectRatio: '4 / 5', background: '#e8dcc8', overflow: 'hidden' }}>
                  {imgOf(it) && <img data-proposal-image src={imgOf(it)} alt={it.name} style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />}
                </div>
                <div style={{ fontFamily: serif(ds), fontSize: 12 }}>{it.name}</div>
                {it.price && <div style={{ fontSize: 10, color: dim, marginTop: -4 }}>{it.price}</div>}
              </div>
            ))}
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 16, borderTop: `1px solid ${rule}`, paddingTop: 12, fontSize: 11 }}>
            {m.terms.map((tr) => (
              <div key={tr.key}>
                <div style={{ color: dim, fontSize: 8, letterSpacing: '0.16em', textTransform: 'uppercase', marginBottom: 4 }}>{tr.label}</div>
                {text(tr.key, tr.value, { fontSize: 11 }, false, false)}
              </div>
            ))}
            {m.reply && <div><div style={{ color: dim, fontSize: 8, letterSpacing: '0.16em', textTransform: 'uppercase', marginBottom: 4 }}>{m.reply.label}</div><a href={`mailto:${m.reply.email}`} style={{ color: 'inherit' }}>{m.reply.email}</a></div>}
          </div>
        </>
      )}

      {(m.footer.email || m.footer.web) && (
        <div style={{ marginTop: 'auto', display: 'flex', justifyContent: 'space-between', borderTop: `1px solid ${rule}`, paddingTop: 10, fontSize: 10, color: dim }}>
          <span>{m.footer.email}</span><span>{m.footer.web}</span>
        </div>
      )}
    </div>
  );
}

function Row({ label, rule, dim, children }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 12, borderTop: `1px solid ${rule}`, padding: '8px 0' }}>
      <span style={{ color: dim, letterSpacing: '0.1em', fontSize: 9, textTransform: 'uppercase', whiteSpace: 'nowrap' }}>{label}</span>
      <div style={{ minWidth: 0, textAlign: 'right' }}>{children}</div>
    </div>
  );
}

// Svara: i PDF:en och på papper en rad med e-posten (klickbar på skärm). Länkens knapp kommer med telefonvyn.
function Reply({ r }) {
  return (
    <div data-proposal-reply style={{ fontSize: 12 }}>
      {r.label}: <a href={`mailto:${r.email}`} style={{ color: 'inherit' }}>{r.email}</a>
    </div>
  );
}
