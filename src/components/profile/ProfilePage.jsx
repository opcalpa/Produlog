import { followBrandColours } from '../../lib/followBrand';
import { useEffect, useRef, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import useProfileStore from '../../store/useProfileStore';
import useWorkspaceStore from '../../store/useWorkspaceStore';
import useCatalogPageStore from '../../store/useCatalogPageStore';
import { takeCoalescedUndoSnapshot, takeUndoSnapshot } from '../../lib/undoBus';
import { fieldOfPaletteName, USER, SEED, brandFieldOfProfileKey } from '../../lib/brandSources';
import { contactOf, withContact } from '../../lib/brandContacts';
import { readOneImage } from '../../lib/imageUpload';
import { resizeImage } from '../../lib/resizeImage';
import { supabase } from '../../lib/supabase';
import useCurrentUser from '../../lib/useCurrentUser';
import { socialIcons, socialFieldLabels } from '../icons/SocialIcons';
import BrandSwitcher from '../workspace/BrandSwitcher';
import FontPicker from '../catalog/FontPicker';
import useGoogleFonts from '../../hooks/useGoogleFonts';
import DeleteAccountSection from './DeleteAccountSection';
import { useDemoMode } from '../demo/DemoContext';
import useGuestModal from '../../store/useGuestModal';
import { useT, useLang, useSetLang } from '../../i18n/useI18n';

/* Profillådan (kort profile-drawer-everywhere-and-polished, ritningen 2026-11-13).
   Uppifrån: vem du är · varumärkeskortet (logga, namn = väljare, färger, typsnitt) ·
   "Hämta från sajten" · fyra hopfällda rader som visar sitt innehåll stängda · Kontot.
   Inga Spara-knappar: ett fält sparas när man lämnar det. Allt som är varumärkets
   skrivs med setFieldByUser / setBrandLogoByUser så nästa import lämnar det. */

const SOCIALS = ['instagram', 'facebook', 'twitter', 'linkedin', 'youtube', 'tiktok', 'pinterest'];
const OPEN_KEY = 'pl-profile-open-rows';

function readOpen() {
  try { return JSON.parse(localStorage.getItem(OPEN_KEY) || '{}') || {}; } catch { return {}; }
}
function writeOpen(v) {
  try { localStorage.setItem(OPEN_KEY, JSON.stringify(v)); } catch { /* per-viewer convenience */ }
}

function hostOf(url) {
  const raw = String(url || '').trim();
  if (!raw) return '';
  try { return new URL(/^https?:/i.test(raw) ? raw : `https://${raw}`).hostname.replace(/^www\./i, ''); } catch { return raw; }
}

/** Where a field's value came from: '' (hers, or nobody's) or a host name. */
function sourceLabel(field, fieldSources, sources) {
  const word = brandFieldOfProfileKey(field) || field;
  const owner = fieldSources?.[word];
  if (!owner || owner === USER || owner === SEED) return '';
  const src = (sources || []).find((s) => s.id === owner);
  return hostOf(src?.ref) || src?.kind || '';
}

/* ── A text field that saves when you leave it ── */
function Field({ field, placeholder, type = 'text', multiline = false, value: forced, onCommit, label }) {
  const t = useT();
  const stored = useProfileStore((s) => s[field]);
  const fieldSources = useProfileStore((s) => s.brandFieldSources);
  const sources = useProfileStore((s) => s.brandSources);
  const value = forced !== undefined ? forced : (stored ?? '');
  const [draft, setDraft] = useState(value);
  const [saved, setSaved] = useState(false);
  useEffect(() => { setDraft(value); }, [value]);
  const from = forced === undefined ? sourceLabel(field, fieldSources, sources) : '';

  function commit() {
    const v = typeof draft === 'string' ? draft.trim() : draft;
    if (v === (value ?? '')) return;
    if (onCommit) onCommit(v); else useProfileStore.getState().setFieldByUser(field, v);
    setSaved(true);
    setTimeout(() => setSaved(false), 1600);
  }
  const Tag = multiline ? 'textarea' : 'input';
  return (
    <label className="pl-pd-field" data-profile-field={field}>
      {label && <span className="pl-pd-label">{label}</span>}
      <span style={{ position: 'relative', display: 'block' }}>
        <Tag
          type={multiline ? undefined : type}
          value={draft ?? ''}
          rows={multiline ? 4 : undefined}
          placeholder={placeholder}
          aria-label={label || placeholder}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => { if (!multiline && e.key === 'Enter') e.currentTarget.blur(); }}
          className="pl-pd-input"
        />
        {saved ? (
          <span className="pl-pd-saved" aria-label={t('pdSaved')}>✓</span>
        ) : from ? (
          <span className="pl-pd-src pl-tt" data-tt={t('pdFromSource', from)} aria-label={t('pdFromSource', from)} />
        ) : null}
      </span>
    </label>
  );
}

/* ── A folded row whose closed face says what is inside ── */
function Row({ id, title, summary, open, onToggle, children }) {
  return (
    <div className="pl-pd-row" data-profile-row={id}>
      <button type="button" className="pl-pd-row-head" onClick={onToggle} aria-expanded={open}>
        <span className="pl-pd-row-title">{title}</span>
        <span className="pl-pd-row-sum">{summary}</span>
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" style={{ transform: open ? 'rotate(180deg)' : 'none', transition: 'transform .15s', flexShrink: 0 }}>
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>
      {open && <div className="pl-pd-row-body">{children}</div>}
    </div>
  );
}

/* ── Who is signed in ── */
function ProfileHead({ onClose }) {
  const t = useT();
  const isDemo = useDemoMode();
  const brandName = useProfileStore((s) => s.brandName || s.companyName || '');
  const lang = useLang();
  const setLang = useSetLang();
  const user = useCurrentUser();
  const [menu, setMenu] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    if (!menu) return undefined;
    const close = (e) => { if (ref.current && !ref.current.contains(e.target)) setMenu(false); };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [menu]);
  return (
    <div className="pl-pd-head" data-profile-head>
      <span className="pl-avatar" style={{ width: 32, height: 32, fontSize: 14 }}>{user?.initial || '·'}</span>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div className="pl-pd-who" data-profile-name>{user?.name || user?.email || (isDemo ? brandName : '')}</div>
        {user?.name && <div className="pl-pd-email">{user.email}</div>}
      </div>
      <div ref={ref} style={{ position: 'relative' }}>
        <button type="button" className="pl-iconbtn pl-tt" data-tt={t('pdMore')} aria-label={t('pdMore')} aria-haspopup="menu" aria-expanded={menu} onClick={() => setMenu((v) => !v)} data-profile-more>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><circle cx="5" cy="12" r="1.6" /><circle cx="12" cy="12" r="1.6" /><circle cx="19" cy="12" r="1.6" /></svg>
        </button>
        {menu && (
          <div role="menu" className="pl-pd-menu">
            <button role="menuitem" type="button" onClick={() => { setMenu(false); setLang(lang === 'en' ? 'sv' : 'en'); }}>{t('pdLanguage')}</button>
          </div>
        )}
      </div>
      {onClose && (
        <button type="button" onClick={onClose} className="pl-iconbtn pl-tt" data-tt={t('pdClose')} aria-label={t('pdClose')}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M6 18 18 6M6 6l12 12" /></svg>
        </button>
      )}
    </div>
  );
}

/* ── The brand at a glance: logo, name (= switcher), colours, fonts ── */
function BrandCard() {
  const t = useT();
  const brandLogo = useProfileStore((s) => s.brandLogo);
  const brandName = useProfileStore((s) => s.brandName);
  const brandColors = useProfileStore((s) => s.brandColors) || [];
  const headingFont = useProfileStore((s) => s.headingFont);
  const bodyFont = useProfileStore((s) => s.bodyFont);
  const docStyles = useCatalogPageStore((s) => s.documentStyles) || {};
  const hasTeams = useWorkspaceStore((s) => (s.teams || []).length > 0);
  const fileRef = useRef(null);
  // A brand without its own fonts shows (and starts from) what its catalog renders.
  const shownHeading = headingFont || docStyles.headerFontFamily || '';
  const shownBody = bodyFont || docStyles.fontFamily || '';
  useGoogleFonts([shownHeading, shownBody].filter(Boolean));

  async function onLogo(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    const dataUrl = await resizeImage(file);
    useProfileStore.getState().setBrandLogoByUser(dataUrl);
    if (fileRef.current) fileRef.current.value = '';
  }
  function setColor(i, hex) {
    takeCoalescedUndoSnapshot(`brandcolor:${i}`); // ett steg per färg som dras (kort undo-covers-text-and-brand)
    const next = brandColors.map((c, j) => (j === i ? { ...c, hex } : c));
    const ps = useProfileStore.getState();
    ps.setBrandColors(next);
    const field = fieldOfPaletteName(brandColors[i]?.name);
    if (field) ps.claimBrandField(field);
    followBrandColours(); // katalogen på Varumärkets färger byter direkt
  }
  function removeColor(i) {
    if (brandColors.length <= 1) return;
    takeUndoSnapshot();
    useProfileStore.getState().setBrandColors(brandColors.filter((_, j) => j !== i));
    followBrandColours();
  }
  function addColor() {
    if (brandColors.length >= 6) return;
    takeUndoSnapshot();
    useProfileStore.getState().setBrandColors([...brandColors, { name: `Color ${brandColors.length + 1}`, hex: '#888888' }]);
    followBrandColours();
  }
  function setFont(key, catalogKey, value) {
    takeUndoSnapshot();
    useProfileStore.getState().setFieldByUser(key, value);
    // The open catalog follows the brand's font unless it is set to the template's
    // (Typsnitt: Mallens, kort brand-fetch-preview-and-template-fonts).
    const cps = useCatalogPageStore.getState();
    if (cps.documentStyles?.brandFonts !== false) cps.setDocumentStyle?.({ [catalogKey]: value, brandFonts: true });
  }

  return (
    <div className="pl-pd-card" data-profile-brand>
      <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
        <div style={{ position: 'relative' }}>
          <button
            type="button"
            className="pl-pd-logo pl-tt"
            data-tt={brandLogo ? t('pdLogoChange') : t('pdLogoAdd')}
            aria-label={brandLogo ? t('pdLogoChange') : t('pdLogoAdd')}
            onClick={() => fileRef.current?.click()}
            data-profile-logo
          >
            {brandLogo ? <span style={{ background: 'var(--paper)', width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><img src={brandLogo} alt="" /></span> : <span style={{ fontSize: 22, color: 'var(--fg-3)' }}>+</span>}
          </button>
          {brandLogo && (
            <button type="button" className="pl-pd-x pl-tt" data-tt={t('pdLogoRemove')} aria-label={t('pdLogoRemove')}
              onClick={() => useProfileStore.getState().setBrandLogoByUser('')} data-profile-logo-remove>×</button>
          )}
          <input ref={fileRef} type="file" accept="image/*" onChange={onLogo} hidden />
        </div>
        <div style={{ minWidth: 0, flex: 1 }}>
          {hasTeams ? <BrandSwitcher reopenProfile /> : <div className="pl-pd-who" style={{ fontSize: 15 }}>{brandName}</div>}
        </div>
      </div>

      <div className="pl-pd-dots" data-profile-colors>
        {brandColors.map((c, i) => (
          <span key={i} className="pl-pd-dot-wrap">
            <label className="pl-pd-dot pl-tt" data-tt={`${c.name} · ${c.hex}`} style={{ background: c.hex }}>
              <input type="color" value={c.hex} onChange={(e) => setColor(i, e.target.value)} aria-label={`${c.name} ${c.hex}`} />
            </label>
            {brandColors.length > 1 && (
              <button type="button" className="pl-pd-dot-x" aria-label={t('pdColorRemove')} onClick={() => removeColor(i)}>×</button>
            )}
          </span>
        ))}
        {brandColors.length < 6 && (
          <button type="button" className="pl-pd-dot pl-pd-dot-add pl-tt" data-tt={t('pdColorAdd')} aria-label={t('pdColorAdd')} onClick={addColor}>+</button>
        )}
      </div>

      <div className="pl-pd-fonts" data-profile-fonts>
        {[
          { key: 'headingFont', cKey: 'headerFontFamily', val: shownHeading, label: t('pdHeadings'), aa: 22, id: 'heading' },
          { key: 'bodyFont', cKey: 'fontFamily', val: shownBody, label: t('pdBody'), aa: 16, id: 'body' },
        ].map((f) => (
          <div key={f.key} className="pl-pd-font-wrap" data-profile-font={f.id}>
            <span className="pl-pd-font-aa" style={{ fontFamily: f.val || undefined, fontSize: f.aa }}>Aa</span>
            <span className="pl-pd-label" style={{ margin: 0 }}>{f.label}</span>
            <FontPicker
              value={f.val}
              onChange={(v) => setFont(f.key, f.cKey, v)}
              triggerClassName="pl-pd-font"
              triggerStyle={{ fontFamily: f.val || undefined }}
              previewText={f.label}
            />
          </div>
        ))}
      </div>
    </div>
  );
}

/* ── "Fetch from my site": read, show what was found, write only what is ticked ── */
function FetchRow() {
  const t = useT();
  const site = useProfileStore((s) => s.websiteUrl);
  const [state, setState] = useState({ phase: 'idle' });
  const [asking, setAsking] = useState(false);
  const [url, setUrl] = useState('');
  const host = hostOf(site);
  const foundFonts = state.phase === 'review' ? state.read.candidates.filter((c) => /Font$/.test(c.key)).map((c) => c.value) : [];
  useGoogleFonts(foundFonts);

  async function run(target) {
    const h = hostOf(target);
    if (!h) return;
    setState({ phase: 'busy', host: h });
    setAsking(false);
    try {
      const { readSiteIdentity, pickDefaults } = await import('../../lib/siteIdentity');
      const read = await readSiteIdentity(target);
      if (read.error) { setState({ phase: 'failed', host: h }); return; }
      setState({ phase: 'review', host: h, read, ticked: pickDefaults(read.candidates) });
    } catch {
      setState({ phase: 'failed', host: h });
    }
  }
  async function apply() {
    const { applySiteIdentity } = await import('../../lib/siteIdentity');
    const res = applySiteIdentity(state.read, state.ticked);
    const ps = useProfileStore.getState();
    if (!String(ps.websiteUrl || '').trim()) ps.setField('websiteUrl', state.read.target);
    setState({ phase: 'done', host: state.host, n: state.ticked.size, res });
  }
  async function undo() {
    const { undoSiteIdentity } = await import('../../lib/siteIdentity');
    undoSiteIdentity(state.res);
    setState({ phase: 'idle' });
  }
  const toggle = (key) => setState((st) => {
    const ticked = new Set(st.ticked);
    if (ticked.has(key)) ticked.delete(key); else ticked.add(key);
    return { ...st, ticked };
  });
  useEffect(() => {
    if (state.phase !== 'done' && state.phase !== 'failed') return undefined;
    const id = setTimeout(() => setState({ phase: 'idle' }), 8000);
    return () => clearTimeout(id);
  }, [state.phase]);

  if (state.phase === 'busy') return <div data-tour="brand-fetch" className="pl-pd-fetch" data-profile-fetch="busy">{t('pdFetching', state.host)}</div>;
  if (state.phase === 'review') {
    const { candidates, missing } = state.read;
    const missingLabels = missing.map((k) => findLabel(k, t)).filter(Boolean);
    return (
      <div className="pl-pd-found" data-profile-fetch="review">
        {candidates.length === 0 ? (
          <div data-tour="brand-fetch" className="pl-pd-fetch" style={{ margin: 0 }}>{t('pdNothingFound', state.host)}</div>
        ) : candidates.map((c) => (
          <label key={c.key} className="pl-pd-found-row" data-profile-found={c.key} data-state={c.state}>
            <input type="checkbox" checked={state.ticked.has(c.key)} onChange={() => toggle(c.key)} />
            <span className="pl-pd-found-label">{findLabel(c.key, t)}</span>
            <span className="pl-pd-found-val">
              <FoundValue k={c.key} v={c.value} />
              {c.state === 'replace' && (
                <span className="pl-pd-found-old" data-profile-found-old>{t('pdReplaces', '')}<FoundValue k={c.key} v={c.current} small /></span>
              )}
            </span>
          </label>
        ))}
        {missingLabels.length > 0 && <div className="pl-pd-found-miss" data-profile-found-missing>{t('pdNotFound', missingLabels.join(', ').toLowerCase())}</div>}
        <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginTop: 10 }}>
          {candidates.length > 0 && (
            <button type="button" className="pl-btn pl-btn-acid pl-btn-sm" disabled={!state.ticked.size} onClick={apply} data-profile-found-apply>
              {t('pdUse', state.ticked.size)}
            </button>
          )}
          <button type="button" className="pl-pd-link" onClick={() => setState({ phase: 'idle' })} data-profile-found-cancel>{t('pdCancel')}</button>
        </div>
      </div>
    );
  }
  if (state.phase === 'done') {
    return (
      <div data-tour="brand-fetch" className="pl-pd-fetch" data-profile-fetch="done">
        <span>{t('pdFetched', state.n)}</span>
        <button type="button" className="pl-pd-link" onClick={undo} data-profile-fetch-undo>{t('pdUndo')}</button>
      </div>
    );
  }
  if (state.phase === 'failed') return <div data-tour="brand-fetch" className="pl-pd-fetch" data-profile-fetch="failed" style={{ color: 'var(--warn)' }}>{t('pdFetchFailed', state.host)}</div>;
  if (asking || !host) {
    if (!asking) {
      return <button type="button" data-tour="brand-fetch" className="pl-pd-fetch pl-pd-link" onClick={() => setAsking(true)} data-profile-fetch="ask">↻ {t('pdFetchOwn')}</button>;
    }
    return (
      <form data-tour="brand-fetch" className="pl-pd-fetch" onSubmit={(e) => { e.preventDefault(); run(url); }} data-profile-fetch="form">
        <input autoFocus className="pl-pd-input" placeholder="dittvarumarke.se" value={url} onChange={(e) => setUrl(e.target.value)} style={{ flex: 1 }} />
        <button type="submit" className="pl-btn pl-btn-line pl-btn-sm">{t('pdFetchGo')}</button>
      </form>
    );
  }
  return (
    <button type="button" data-tour="brand-fetch" className="pl-pd-fetch pl-pd-link" onClick={() => run(site)} data-profile-fetch="site">
      ↻ {t('pdFetchFrom', host)}
    </button>
  );
}

function findLabel(key, t) {
  const map = {
    brandLogo: t('pdKLogo'), brandColors: t('pdKColors'), headingFont: t('pdHeadings'), bodyFont: t('pdBody'),
    email: t('pdEmail'), phone: t('pdPhone'), address: t('pdKAddress'), websiteUrl: t('pdKWebsite'),
    brandStory: t('pdKStory'), tagline: t('pdKTagline'), brandImage: t('pdKImage'),
  };
  return map[key] || socialFieldLabels[key] || key;
}

/* A found value shown as itself: the logo as a picture, colours as dots, fonts set in themselves. */
function FoundValue({ k, v, small = false }) {
  if (v == null || v === '') return null;
  if (k === 'brandLogo') {
    // Most logos are dark on transparent: a paper chip keeps them readable in dark mode.
    return (
      <span style={{ display: 'inline-flex', background: 'var(--paper)', borderRadius: 4, padding: small ? '2px 4px' : '4px 8px', width: 'fit-content' }}>
        <img src={v} alt="" style={{ height: small ? 12 : 20, maxWidth: small ? 48 : 110, objectFit: 'contain' }} />
      </span>
    );
  }
  if (k === 'brandImage') {
    return <img src={v} alt="" style={{ height: small ? 16 : 26, maxWidth: small ? 48 : 96, objectFit: 'contain', verticalAlign: 'middle' }} />;
  }
  if (k === 'brandColors') {
    return (
      <span style={{ display: 'inline-flex', gap: 4, verticalAlign: 'middle' }}>
        {(v || []).map((c, i) => <span key={i} style={{ width: small ? 10 : 16, height: small ? 10 : 16, borderRadius: '50%', background: c.hex, border: '1px solid var(--rule-2)' }} />)}
      </span>
    );
  }
  if (k === 'headingFont' || k === 'bodyFont') return <span style={{ fontFamily: v, fontSize: small ? 12 : 15 }}>{v}</span>;
  if (k === 'address') return <span>{[v.companyAddress, [v.postalCode, v.city].filter(Boolean).join(' '), v.country].filter(Boolean).join(', ')}</span>;
  if (SOCIALS.includes(k) || k === 'websiteUrl') {
    return <span>{String(v).replace(/^https?:\/\/(www\.)?/i, '').replace(/\/$/, '')}</span>;
  }
  return <span>{String(v).slice(0, small ? 40 : 70)}{String(v).length > (small ? 40 : 70) ? '…' : ''}</span>;
}

/* ── Change password (kept as it was, in the drawer's look) ── */
function ChangePassword() {
  const t = useT();
  const [show, setShow] = useState(false);
  const [a, setA] = useState('');
  const [b, setB] = useState('');
  const [msg, setMsg] = useState({ ok: false, text: '' });
  const [busy, setBusy] = useState(false);
  async function submit(e) {
    e.preventDefault();
    if (a !== b) { setMsg({ ok: false, text: t('passwordMismatch') }); return; }
    if (a.length < 6) { setMsg({ ok: false, text: 'Password must be at least 6 characters' }); return; }
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password: a });
    setBusy(false);
    if (error) setMsg({ ok: false, text: error.message });
    else { setMsg({ ok: true, text: t('passwordChanged') }); setA(''); setB(''); setTimeout(() => setShow(false), 2000); }
  }
  if (!show) return <button type="button" className="pl-pd-link" onClick={() => setShow(true)}>{t('changePassword')}</button>;
  return (
    <form onSubmit={submit} style={{ display: 'grid', gap: 8 }}>
      <input type="password" className="pl-pd-input" placeholder={t('newPassword')} value={a} onChange={(e) => setA(e.target.value)} required minLength={6} />
      <input type="password" className="pl-pd-input" placeholder={t('confirmPassword')} value={b} onChange={(e) => setB(e.target.value)} required minLength={6} />
      <div style={{ display: 'flex', gap: 8 }}>
        <button type="submit" disabled={busy} className="pl-btn pl-btn-acid pl-btn-sm">{busy ? '…' : t('save')}</button>
        <button type="button" className="pl-btn pl-btn-line pl-btn-sm" onClick={() => { setShow(false); setMsg({ ok: false, text: '' }); }}>{t('cancel')}</button>
      </div>
      {msg.text && <div style={{ fontSize: 12, color: msg.ok ? 'var(--good)' : 'var(--warn)' }}>{msg.text}</div>}
    </form>
  );
}

function DisplayName() {
  const t = useT();
  const user = useCurrentUser();
  return (
    <Field
      field="__displayName"
      label={t('pdName')}
      placeholder="Jane Doe"
      value={user?.name || ''}
      onCommit={(v) => { supabase.auth.updateUser({ data: { display_name: v } }); }}
    />
  );
}

/* ── The drawer's content ── */
export default function ProfilePage({ onClose }) {
  const isDemo = useDemoMode();
  const t = useT();
  const p = useProfileStore(useShallow((s) => ({
    email: s.email, phone: s.phone, contacts: s.contacts, companyName: s.companyName, city: s.city,
    brandStory: s.brandStory, brandImage: s.brandImage, tagline: s.tagline,
    ...Object.fromEntries(SOCIALS.map((k) => [k, s[k]])),
  })));
  const teams = useWorkspaceStore((s) => s.teams) || [];
  const activeId = useWorkspaceStore((s) => s.activeId);
  const user = useCurrentUser();
  const [open, setOpen] = useState(readOpen);
  const toggle = (id) => setOpen((o) => { const n = { ...o, [id]: !o[id] }; writeOpen(n); return n; });

  const sales = contactOf(p.contacts, 'sales');
  const setSales = (k, v) => {
    const ps = useProfileStore.getState();
    ps.setFieldByUser('contacts', withContact(ps.contacts, 'sales', { [k]: v }));
  };
  const add = <span style={{ color: 'var(--fg-4)' }}>{t('pdAdd')}</span>;
  const contactSum = [sales?.email || p.email, sales?.name].filter(Boolean).join(' · ') || add;
  const companySum = [p.companyName, p.city].filter(Boolean).join(' · ') || add;
  const filledSocials = SOCIALS.filter((k) => String(p[k] || '').trim());
  const channelSum = filledSocials.length
    ? <span style={{ display: 'inline-flex', gap: 6, alignItems: 'center' }}>{filledSocials.map((k) => <span key={k} style={{ display: 'inline-flex', width: 14, height: 14 }}>{socialIcons[k]}</span>)}</span>
    : add;
  const storySum = p.brandStory || p.brandImage || p.tagline
    ? (
      <span style={{ display: 'inline-flex', gap: 8, alignItems: 'center', minWidth: 0 }}>
        {p.brandImage && <img src={p.brandImage} alt="" style={{ width: 18, height: 18, objectFit: 'cover', borderRadius: 3, flexShrink: 0 }} />}
        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{String(p.brandStory || p.tagline || '').slice(0, 40)}</span>
      </span>
    )
    : add;
  const teamCount = teams.find((x) => x.id === activeId)?.memberCount;

  return (
    <div className="pl-pd" data-profile-drawer-body>
      <ProfileHead onClose={onClose} />
      <div className="pl-pd-scroll">
        <BrandCard />
        <FetchRow />

        <div className="pl-pd-rows">
          <Row id="contact" title={t('pdContact')} summary={contactSum} open={!!open.contact} onToggle={() => toggle('contact')}>
            <div className="pl-pd-label">{t('pdGeneral')}</div>
            <Field field="email" type="email" placeholder={t('pdEmail')} />
            <Field field="phone" type="tel" placeholder={t('pdPhone')} />
            <div className="pl-pd-label" style={{ marginTop: 12 }}>{t('pdSales')}</div>
            <Field field="__salesName" placeholder={t('pdName')} value={sales?.name || ''} onCommit={(v) => setSales('name', v)} />
            <Field field="__salesEmail" type="email" placeholder={t('pdEmail')} value={sales?.email || ''} onCommit={(v) => setSales('email', v)} />
            <Field field="__salesPhone" type="tel" placeholder={t('pdPhone')} value={sales?.phone || ''} onCommit={(v) => setSales('phone', v)} />
          </Row>
          <Row id="company" title={t('pdCompany')} summary={companySum} open={!!open.company} onToggle={() => toggle('company')}>
            <Field field="brandName" placeholder={t('pdBrandName')} label={t('pdBrandName')} />
            <Field field="companyName" placeholder={t('pdCompanyName')} label={t('pdCompanyName')} />
            <Field field="companyAddress" placeholder={t('pdStreet')} />
            <Field field="addressLine2" placeholder={t('pdAddress2')} />
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: 8 }}>
              <Field field="postalCode" placeholder={t('pdPostal')} />
              <Field field="city" placeholder={t('pdCity')} />
            </div>
            <Field field="country" placeholder={t('pdCountry')} />
          </Row>
          <Row id="channels" title={t('pdChannels')} summary={channelSum} open={!!open.channels} onToggle={() => toggle('channels')}>
            <Field field="websiteUrl" placeholder="https://" label={socialFieldLabels.websiteUrl} />
            {SOCIALS.map((k) => <Field key={k} field={k} placeholder="@" label={socialFieldLabels[k]} />)}
          </Row>
          <Row id="story" title={t('pdStory')} summary={storySum} open={!!open.story} onToggle={() => toggle('story')}>
            <Field field="tagline" label={t('pdKTagline')} placeholder={t('pdTaglinePh')} />
            <Field field="brandStory" multiline placeholder={t('pdStoryText')} />
            <StoryImage />
          </Row>
        </div>

        <div className="pl-pd-divider" data-profile-account>{t('pdAccount')}</div>
        {isDemo ? (
          // Demot (kort profile-drawer-everywhere-and-polished, Läge 2026-12-07): "Logga in"
          // flyttade hit från överkanten, där den lämnade appen utan varning.
          <div className="pl-pd-rows">
            <div className="pl-pd-row" data-profile-row="demo-signin">
              <button type="button" className="pl-pd-row-head" data-profile-demo-signin onClick={() => { onClose?.(); useGuestModal.getState().show({ reason: 'save' }); }}>
                <span className="pl-pd-row-title">{t('pdDemoSignIn')}</span>
              </button>
            </div>
          </div>
        ) : (<>
        <div className="pl-pd-rows">
          <Row id="you" title={t('pdYou')} summary={user?.email || ''} open={!!open.you} onToggle={() => toggle('you')}>
            <DisplayName />
            <ChangePassword />
          </Row>
          <Row id="team" title={t('pdTeam')} summary={teamCount ? String(teamCount) : t('teamComingSoon')} open={!!open.team} onToggle={() => toggle('team')}>
            <div style={{ fontSize: 12, color: 'var(--fg-3)' }}>{t('teamComingSoon')}</div>
          </Row>
          {/* Logga ut där man letar efter den: bland kontots rader, ett klick,
              ingen bekräftelse (det går att logga in igen). Låg tidigare bara
              bakom ⋯ och hittades inte (Calle 2026-11-30). Hålls isär från
              Radera konto nedan, som inte går att ångra. */}
          <div className="pl-pd-row" data-profile-row="signout">
            <button type="button" className="pl-pd-row-head" data-profile-signout onClick={() => supabase.auth.signOut()}>
              <span className="pl-pd-row-title">{t('pdSignOut')}</span>
            </button>
          </div>
        </div>
        <div style={{ padding: '16px 0 32px' }}>
          <Row id="delete" title={<span style={{ color: 'var(--fg-3)', fontWeight: 400 }}>{t('pdDelete')}</span>} summary="" open={!!open.delete} onToggle={() => toggle('delete')}>
            <DeleteAccountSection />
          </Row>
        </div>
        </>)}
      </div>
    </div>
  );
}

function StoryImage() {
  const t = useT();
  const img = useProfileStore((s) => s.brandImage);
  function pick() {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.onchange = () => {
      const file = input.files?.[0];
      if (file) readOneImage(file, 2400).then((src) => { if (src) useProfileStore.getState().setFieldByUser('brandImage', src); });
    };
    input.click();
  }
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 8 }}>
      <button type="button" className="pl-pd-logo pl-tt" data-tt={t('pdImage')} aria-label={t('pdImage')} onClick={pick} style={{ width: 72, height: 54 }}>
        {img ? <img src={img} alt="" style={{ objectFit: 'cover', width: '100%', height: '100%' }} /> : <span style={{ fontSize: 20, color: 'var(--fg-3)' }}>+</span>}
      </button>
      {img && <button type="button" className="pl-pd-link" onClick={() => useProfileStore.getState().setFieldByUser('brandImage', '')}>{t('remove')}</button>}
    </div>
  );
}
