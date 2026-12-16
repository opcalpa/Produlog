import { useEffect, useState } from 'react';
import { useT } from '../../i18n/useI18n';
import { supabase } from '../../lib/supabase';
import useTableStore from '../../store/useTableStore';
import useProfileStore from '../../store/useProfileStore';
import { wholesalePriceColumnIndex } from '../../utils/cardColumns';
import { buildProductLinkMap } from '../../lib/productLinks';
import { publishCatalog, updateShareSettings, revokeShare, listMyShares, getShareStats, readGuestShare, publishGuestCatalog, getGuestShareOpens } from '../../lib/shareCatalog';
import { trackActivation, ACTIVATION } from '../../lib/activation';
import usePlgStore from '../../store/usePlgStore';
import useGuestModal from '../../store/useGuestModal';

// Per-link viewer stats (owner-only RPC): opens, unique visits, last opened,
// most-viewed pages. The sales signal a small brand never had.
function LinkStats({ id, t }) {
  const [stats, setStats] = useState(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let on = true;
    getShareStats(id).then((s) => on && setStats(s)).catch(() => on && setFailed(true));
    return () => { on = false; };
  }, [id]);
  if (failed) return null;
  if (!stats) return <p className="text-[10px] text-gray-400">{t('shareStatsLoading')}</p>;
  const pages = (Array.isArray(stats.pages) ? [...stats.pages] : [])
    .sort((a, b) => b.views - a.views)
    .slice(0, 8);
  const max = Math.max(1, ...pages.map((p) => p.views));
  return (
    <div className="space-y-1.5 pt-1">
      <div className="flex gap-3 text-[10px] text-gray-600">
        <span className="font-medium">{t('shareOpens', stats.opens ?? 0)}</span>
        <span>{t('shareUniqueVisits', stats.sessions ?? 0)}</span>
        {/* Den starkaste köpsignalen: mottagaren tog katalogen med sig
            (kort share-stats-pdf-downloads). Bara när den finns. */}
        {Number(stats.pdf_downloads) > 0 && (
          <span className="font-medium" data-share-pdf-downloads>{t('sharePdfDownloads', stats.pdf_downloads)}</span>
        )}
      </div>
      <p className="text-[10px] text-gray-400">
        {stats.last_open ? t('shareLastOpened', new Date(stats.last_open).toLocaleString()) : t('shareNeverOpened')}
      </p>
      {/* Klicken vidare (share-badge-click-never-recorded, share-product-links-to-shop):
          visas bara när de finns, så en tyst länk inte får två nollrader till. */}
      {Number(stats.product_clicks) > 0 && (
        <div data-share-product-clicks>
          <p className="text-[10px] text-gray-600 font-medium">{t('shareProductClicks', stats.product_clicks)}</p>
          {Array.isArray(stats.top_products) && stats.top_products.length > 0 && (
            <ul className="mt-0.5 space-y-0.5">
              {stats.top_products.map((p) => (
                <li key={p.target} className="flex gap-2 text-[10px] text-gray-500">
                  <span className="flex-1 truncate" title={p.target}>{p.target.replace(/^[^/]+/, '') || p.target}</span>
                  <span className="w-6 text-right">{p.clicks}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
      {Number(stats.badge_clicks) > 0 && (
        <p className="text-[10px] text-gray-500" data-share-badge-clicks>{t('shareBadgeClicks', stats.badge_clicks)}</p>
      )}
      {pages.length > 0 && (
        <div>
          <p className="text-[10px] text-gray-500 mb-1">{t('sharePageViews')}</p>
          <div className="space-y-0.5">
            {pages.map((p) => (
              <div key={p.page} className="flex items-center gap-2 text-[10px] text-gray-500">
                <span className="w-7 shrink-0">p.{p.page}</span>
                <div className="flex-1 h-1.5 bg-gray-100 rounded overflow-hidden">
                  <div className="h-full rounded" style={{ width: `${(p.views / max) * 100}%`, background: 'var(--accent)' }} />
                </div>
                <span className="w-6 text-right">{p.views}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// "Your links" — every published link with recipient label, stats on expand,
// copy + revoke. Previously links vanished from the UI after the panel closed.
function MyLinks({ t, refreshKey, onRevoked }) {
  const [links, setLinks] = useState(null);
  const [expanded, setExpanded] = useState(null);
  const [copiedId, setCopiedId] = useState(null);

  useEffect(() => {
    let on = true;
    listMyShares().then((l) => on && setLinks(l)).catch(() => on && setLinks([]));
    return () => { on = false; };
  }, [refreshKey]);

  if (links === null) return <div className="h-5 animate-pulse bg-gray-100 rounded" />;
  if (!links.length) return <p className="text-[10px] text-gray-400">{t('shareNoLinks')}</p>;

  const copy = async (id) => {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/share/${id}`);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1500);
    } catch { /* clipboard unavailable */ }
  };

  const revoke = async (id) => {
    try {
      await revokeShare(id);
      setLinks((l) => l.filter((x) => x.id !== id));
      onRevoked?.(id);
    } catch { /* surfaced via list staying put */ }
  };

  return (
    <div className="space-y-1">
      {links.map((l) => (
        <div key={l.id} className="border border-gray-100 rounded-lg">
          <button
            onClick={() => setExpanded(expanded === l.id ? null : l.id)}
            className="w-full flex items-center gap-2 px-2.5 py-2 text-left"
          >
            <span className="flex-1 min-w-0">
              <span className="block text-[11px] text-gray-700 truncate">{l.title || 'Catalog'}</span>
              {l.recipient_name && (
                <span className="block text-[10px] text-gray-400 truncate">→ {l.recipient_name}</span>
              )}
            </span>
            <span className="text-[10px] text-gray-400 shrink-0">{t('shareViews', l.view_count ?? 0)}</span>
            <span className="text-gray-300 text-[10px]">{expanded === l.id ? '▾' : '▸'}</span>
          </button>
          {expanded === l.id && (
            <div className="px-2.5 pb-2.5 space-y-2 border-t border-gray-50">
              <LinkStats id={l.id} t={t} />
              <div className="flex gap-1.5">
                <button onClick={() => copy(l.id)}
                  className="flex-1 text-[10px] border border-gray-200 rounded py-1 hover:bg-gray-50">
                  {copiedId === l.id ? t('copied') : t('copyLink')}
                </button>
                <button onClick={() => revoke(l.id)}
                  className="flex-1 text-[10px] border border-red-200 text-red-600 rounded py-1 hover:bg-red-50">
                  {t('shareRevoke')}
                </button>
              </div>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

// 🔑 GÄSTEN DELAR, KONTOT FÖLJER UPP (kort `adopt-guest-share-link`, Calles
// beslut 2026-11-04: gästlänk utan konto · badgen alltid på · 1 länk per vecka).
//
// Förut stod grinden "Logga in för att publicera" exakt i WOW-ögonblicket. Nu
// får gästen länken direkt, och kontot erbjuds där det har ett svar som gästen
// inte har: VEM som öppnade, vilka sidor, fler länkar, länk utan utgång.
// Belöningen vid toppvärdet är information, inte en grind (GTM-bibeln kap 6).
function GuestShare({ t, headerRow }) {
  const [links, setLinks] = useState(() => readGuestShare().links);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [quota, setQuota] = useState(false);
  const [copied, setCopied] = useState(false);
  const [opens, setOpens] = useState(null);
  const link = links[0] || null;

  useEffect(() => {
    if (!link) return undefined;
    let on = true;
    getGuestShareOpens(link.id).then((n) => on && setOpens(n)).catch(() => {});
    return () => { on = false; };
  }, [link]);

  const signup = () => useGuestModal.getState().show({ reason: 'createShare' });

  async function create() {
    setBusy(true);
    setError('');
    const res = await publishGuestCatalog({ title: useProfileStore.getState().brandName || 'Catalog' });
    setBusy(false);
    if (res.error) {
      if (res.reason === 'guest-share-quota') { setQuota(true); return; }
      setError(t('guestShareFailed'));
      return;
    }
    setLinks((l) => [res, ...l]);
    trackActivation(ACTIVATION.FIRST_SHARE, { guest: true });
    usePlgStore.getState().markMilestone('firstShareAt');
  }

  async function copy() {
    try { await navigator.clipboard.writeText(link.url); setCopied(true); setTimeout(() => setCopied(false), 1600); } catch { /* markera själv */ }
  }

  return (
    <div className="space-y-3" data-guest-share>
      {headerRow}
      {!link ? (
        <>
          <p className="text-[11px] text-gray-500 leading-relaxed">{t('guestShareLead')}</p>
          {quota ? (
            <div className="space-y-1.5" data-guest-share-quota>
              <p className="text-[11px] text-gray-600">{t('guestShareQuota')}</p>
              <button type="button" onClick={signup} className="text-[11px] underline" style={{ color: 'var(--accent, #4a4a52)' }}>
                {t('guestShareUnlock')}
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={create}
              disabled={busy}
              data-guest-share-create
              className="pl-btn pl-btn-acid pl-btn-caps w-full disabled:opacity-50"
              style={{ fontSize: 11, padding: '12px 16px', justifyContent: 'center' }}
            >
              {busy ? t('sharePublishing') : t('guestShareCreate')}
            </button>
          )}
          {error && <p className="text-[11px] text-red-600">{error}</p>}
        </>
      ) : (
        <div className="space-y-2">
          <div className="flex gap-1.5">
            <input
              type="text" readOnly value={link.url} data-guest-share-url
              onClick={(e) => e.target.select()}
              className="flex-1 text-xs bg-gray-50 border border-gray-200 rounded-lg px-3 py-2.5 text-gray-700 select-all focus:outline-none"
            />
            <button
              onClick={copy}
              className="pl-btn pl-btn-caps shrink-0"
              style={{ fontSize: 11, padding: '10px 12px', background: 'var(--accent)', color: 'var(--bg)', fontWeight: 600 }}
            >
              {copied ? t('copied') : t('copyLink')}
            </button>
          </div>
          {link.expiresAt && (
            <p className="text-[10px] text-gray-400">{t('guestShareValidUntil', new Date(link.expiresAt).toLocaleDateString())}</p>
          )}
          {/* Kroken: det gästen inte kan se utan konto. */}
          <p className="text-[11px] text-gray-600 leading-relaxed" data-guest-share-hook>
            {opens > 1 ? t('guestShareOpened', opens) : opens === 1 ? t('guestShareOpenedOnce') : t('guestShareNotOpened')}
          </p>
          <button type="button" onClick={signup} data-share-guest-cta className="text-[11px] underline" style={{ color: 'var(--accent, #4a4a52)' }}>
            {t('guestShareUnlock')}
          </button>
        </div>
      )}
    </div>
  );
}

const emptySettings = {
  title: '',
  password: '',
  expiryDays: 0,
  recipientName: '',
  showPoweredBy: true,
  ogTitle: '',
  wholesalePrices: false,
  orderColumn: false,
  linkProducts: null, // null = på, utom i grossistläget (shouldLinkProducts)
};

export default function SharePanel() {
  const t = useT();
  const [authed, setAuthed] = useState(null); // null = checking
  const [settings, setSettings] = useState(emptySettings);
  const [showSettings, setShowSettings] = useState(false);
  const [published, setPublished] = useState(null); // { id, url, viewCount }
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState('');
  const [linksRefresh, setLinksRefresh] = useState(0);
  const [showLinks, setShowLinks] = useState(false);

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => setAuthed(!!data?.user));
  }, []);

  // Linesheet: the wholesale toggle only makes sense when the table actually
  // has a wholesale-price column (Inpris/Grossistpris/Wholesale …).
  const hasWholesale = useTableStore((s) => wholesalePriceColumnIndex(s.headers) >= 0);
  // Raden "varje produkt leder till din butik" finns bara när minst en rad bär
  // en giltig produktlänk (alla importvägar skriver kolumnen Produktlänk).
  const hasProductLinks = useTableStore((s) => buildProductLinkMap(s.headers, s.rows).size > 0);
  const linkProducts = settings.linkProducts ?? !settings.wholesalePrices;

  function set(key, val) {
    setSettings((s) => ({ ...s, [key]: val }));
  }

  function toSettingsArg() {
    const days = Number(settings.expiryDays) || 0;
    return {
      title: settings.title || 'Catalog',
      password: settings.password || null,
      expiresAt: days > 0 ? new Date(Date.now() + days * 86400000).toISOString() : null,
      recipientName: settings.recipientName || null,
      showPoweredBy: settings.showPoweredBy !== false,
      ogTitle: settings.ogTitle || null,
      wholesalePrices: settings.wholesalePrices === true,
      orderColumn: settings.orderColumn === true,
      orderColumnLabel: t('orderColumnWord'),
      ...(hasProductLinks ? { linkProducts } : {}),
    };
  }

  async function handlePublish() {
    setBusy(true);
    setError('');
    try {
      const { id, url } = await publishCatalog(toSettingsArg());
      setPublished({ id, url, viewCount: 0 });
      setLinksRefresh((n) => n + 1);
      trackActivation(ACTIVATION.FIRST_SHARE);
      usePlgStore.getState().markMilestone('firstShareAt'); // activation milestone: catalog made public
    } catch (e) {
      setError(e?.message || 'Publish failed');
    } finally {
      setBusy(false);
    }
  }

  async function handleUpdate() {
    if (!published) return;
    setBusy(true);
    setError('');
    try {
      const a = toSettingsArg();
      await updateShareSettings(published.id, {
        title: a.title,
        password: settings.password || null,
        clearPassword: !settings.password,
        expiresAt: a.expiresAt,
        recipientName: a.recipientName,
        showPoweredBy: a.showPoweredBy,
        ogTitle: a.ogTitle,
        wholesalePrices: a.wholesalePrices,
        orderColumn: a.orderColumn,
        orderColumnLabel: a.orderColumnLabel,
        ...(typeof a.linkProducts === 'boolean' ? { linkProducts: a.linkProducts } : {}),
      }, true);
    } catch (e) {
      setError(e?.message || 'Update failed');
    } finally {
      setBusy(false);
    }
  }

  async function handleRevoke() {
    if (!published) return;
    setBusy(true);
    try {
      await revokeShare(published.id);
      setPublished(null);
      setSettings(emptySettings);
    } catch (e) {
      setError(e?.message || 'Revoke failed');
    } finally {
      setBusy(false);
    }
  }

  async function handleCopy() {
    if (!published) return;
    try {
      await navigator.clipboard.writeText(published.url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* clipboard unavailable */
    }
  }

  const headerRow = (
    <div className="flex items-center gap-2 text-sm text-gray-600">
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="18" cy="5" r="3" /><circle cx="6" cy="12" r="3" /><circle cx="18" cy="19" r="3" />
        <line x1="8.59" y1="13.51" x2="15.42" y2="17.49" /><line x1="15.41" y1="6.51" x2="8.59" y2="10.49" />
      </svg>
      {t('shareCatalog')}
    </div>
  );

  if (authed === null) {
    return <div className="space-y-3">{headerRow}<div className="h-6 animate-pulse bg-gray-100 rounded" /></div>;
  }

  // Gästen får länken direkt (2026-11-04). Förut stod här en kontogrind;
  // dörren till kontot (`show({ reason: 'createShare' })`) lever kvar i
  // GuestShare, men som uppföljning efter länken, inte som grind före den.
  if (!authed) return <GuestShare t={t} headerRow={headerRow} />;

  const settingsForm = (
    <div className="space-y-2 border border-gray-100 rounded-lg p-2.5 bg-gray-50/60">
      <label className="block text-[11px] text-gray-600">
        {t('sharePassword')}
        <input type="text" value={settings.password} onChange={(e) => set('password', e.target.value)}
          className="mt-1 w-full text-xs border border-gray-200 rounded px-2 py-1.5 outline-none focus:border-gray-300" />
      </label>
      <label className="block text-[11px] text-gray-600">
        {t('shareExpiry')}
        <input type="number" min={0} value={settings.expiryDays} onChange={(e) => set('expiryDays', e.target.value)}
          className="mt-1 w-full text-xs border border-gray-200 rounded px-2 py-1.5 outline-none focus:border-gray-300" />
      </label>
      <label className="block text-[11px] text-gray-600">
        {t('shareRecipient')}
        <input type="text" value={settings.recipientName} onChange={(e) => set('recipientName', e.target.value)}
          className="mt-1 w-full text-xs border border-gray-200 rounded px-2 py-1.5 outline-none focus:border-gray-300" />
      </label>
      <label className="block text-[11px] text-gray-600">
        {t('shareOgTitle')}
        <input type="text" value={settings.ogTitle} onChange={(e) => set('ogTitle', e.target.value)}
          className="mt-1 w-full text-xs border border-gray-200 rounded px-2 py-1.5 outline-none focus:border-gray-300" />
      </label>
      <label className="flex items-center gap-2 text-[11px] text-gray-600 pt-1">
        <input type="checkbox" checked={settings.showPoweredBy} onChange={(e) => set('showPoweredBy', e.target.checked)}
          className="rounded w-3.5 h-3.5" />
        {t('sharePoweredBy')}
      </label>
      {hasProductLinks && (
        <label className="flex items-center gap-2 text-[11px] text-gray-600" data-share-link-products>
          <input type="checkbox" checked={linkProducts} onChange={(ev) => set('linkProducts', ev.target.checked)}
            className="rounded w-3.5 h-3.5" />
          {t('shareLinkProducts')}
        </label>
      )}

      <p className="text-[10px] uppercase tracking-wider text-gray-400 pt-2">{t('shareLinesheetLabel')}</p>
      <label className={`flex items-center gap-2 text-[11px] pt-0.5 ${hasWholesale ? 'text-gray-600' : 'text-gray-300'}`}>
        <input type="checkbox" disabled={!hasWholesale} checked={settings.wholesalePrices}
          onChange={(e) => set('wholesalePrices', e.target.checked)} className="rounded w-3.5 h-3.5" />
        {t('shareWholesale')}
      </label>
      {!hasWholesale && <p className="text-[10px] text-gray-400 pl-5">{t('shareWholesaleNone')}</p>}
      <label className="flex items-center gap-2 text-[11px] text-gray-600">
        <input type="checkbox" checked={settings.orderColumn}
          onChange={(e) => set('orderColumn', e.target.checked)} className="rounded w-3.5 h-3.5" />
        {t('shareOrderColumn')}
      </label>
    </div>
  );

  return (
    <div className="space-y-3">
      {headerRow}

      {!published ? (
        <>
          <button
            onClick={() => setShowSettings((v) => !v)}
            className="text-[11px] text-gray-500 hover:text-gray-700"
          >
            {showSettings ? '▾ ' : '▸ '}{t('shareSettings')}
          </button>
          {showSettings && settingsForm}
          <button
            onClick={handlePublish}
            disabled={busy}
            className="pl-btn pl-btn-acid pl-btn-caps w-full disabled:opacity-50"
            style={{ fontSize: 11, padding: '12px 16px', justifyContent: 'center' }}
          >
            {busy ? t('sharePublishing') : t('sharePublish')}
          </button>
        </>
      ) : (
        <div className="space-y-2">
          <div className="flex gap-1.5">
            <input
              type="text" readOnly value={published.url}
              onClick={(e) => e.target.select()}
              className="flex-1 text-xs bg-gray-50 border border-gray-200 rounded-lg px-3 py-2.5 text-gray-700 select-all focus:outline-none"
            />
            <button
              onClick={handleCopy}
              className="pl-btn pl-btn-caps shrink-0"
              style={copied
                ? { fontSize: 11, padding: '10px 12px', background: 'rgba(74,222,128,0.12)', color: 'var(--good)', border: '1px solid var(--good)' }
                : { fontSize: 11, padding: '10px 12px', background: 'var(--accent)', color: 'var(--bg)', fontWeight: 600 }}
            >
              {copied ? t('copied') : t('copyLink')}
            </button>
          </div>
          <p className="text-[10px] text-gray-400 text-center">{t('shareViews', published.viewCount ?? 0)}</p>
          {showSettings && settingsForm}
          <button onClick={() => setShowSettings((v) => !v)} className="text-[11px] text-gray-500 hover:text-gray-700">
            {showSettings ? '▾ ' : '▸ '}{t('shareSettings')}
          </button>
          <div className="flex gap-1.5">
            <button onClick={handleUpdate} disabled={busy}
              className="flex-1 text-[11px] border border-gray-200 rounded-lg py-1.5 hover:bg-gray-50 disabled:opacity-50">
              {t('shareUpdate')}
            </button>
            <button onClick={handleRevoke} disabled={busy}
              className="flex-1 text-[11px] border border-red-200 text-red-600 rounded-lg py-1.5 hover:bg-red-50 disabled:opacity-50">
              {t('shareRevoke')}
            </button>
          </div>
        </div>
      )}

      {error && <p className="text-[11px] text-red-600">{error}</p>}

      <div className="pt-1 border-t border-gray-100">
        <button
          onClick={() => setShowLinks((v) => !v)}
          className="text-[11px] text-gray-500 hover:text-gray-700"
        >
          {showLinks ? '▾ ' : '▸ '}{t('shareYourLinks')}
        </button>
        {showLinks && (
          <div className="pt-2">
            <MyLinks
              t={t}
              refreshKey={linksRefresh}
              onRevoked={(id) => { if (published?.id === id) setPublished(null); }}
            />
          </div>
        )}
      </div>
    </div>
  );
}
