import { useEffect, useState } from 'react';
import { useT } from '../../i18n/useI18n';
import { supabase } from '../../lib/supabase';
import { publishCatalog, updateShareSettings, revokeShare } from '../../lib/shareCatalog';
import { trackActivation, ACTIVATION } from '../../lib/activation';

const emptySettings = {
  title: '',
  password: '',
  expiryDays: 0,
  recipientName: '',
  showPoweredBy: true,
  ogTitle: '',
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

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => setAuthed(!!data?.user));
  }, []);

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
    };
  }

  async function handlePublish() {
    setBusy(true);
    setError('');
    try {
      const { id, url } = await publishCatalog(toSettingsArg());
      setPublished({ id, url, viewCount: 0 });
      trackActivation(ACTIVATION.FIRST_SHARE); // activation milestone: catalog made public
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

  if (!authed) {
    return (
      <div className="space-y-3">
        {headerRow}
        <p className="text-[11px] text-gray-500">{t('shareLoginNeeded')}</p>
      </div>
    );
  }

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
    </div>
  );
}
