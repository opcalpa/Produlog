import { useEffect, useRef, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import useProfileStore from '../../store/useProfileStore';
import { socialIcons, socialFieldLabels } from '../icons/SocialIcons';
import { supabase } from '../../lib/supabase';
import { useT } from '../../i18n/useI18n';

const socialFields = [
  'websiteUrl', 'instagram', 'facebook', 'twitter',
  'linkedin', 'youtube', 'tiktok', 'pinterest',
];

function resizeImage(file, maxSize = 600) {
  return new Promise((resolve) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(url);
      let { width, height } = img;
      if (width > maxSize || height > maxSize) {
        if (width > height) {
          height = Math.round((height / width) * maxSize);
          width = maxSize;
        } else {
          width = Math.round((width / height) * maxSize);
          height = maxSize;
        }
      }
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0, width, height);
      const isJpeg = file.type === 'image/jpeg';
      resolve(isJpeg ? canvas.toDataURL('image/jpeg', 0.8) : canvas.toDataURL('image/png'));
    };
    img.src = url;
  });
}

/* ── Collapsible Section ── */
function CollapsibleProfileSection({ title, defaultOpen = false, children }) {
  const [open, setOpen] = useState(defaultOpen);

  return (
    <div className="bg-white rounded-lg shadow">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="w-full flex items-center justify-between px-6 py-4 text-left focus:outline-none"
      >
        <h2 className="text-lg font-semibold text-gray-800">{title}</h2>
        <svg
          className={`w-5 h-5 text-gray-500 transition-transform duration-200 ${open ? 'rotate-180' : ''}`}
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          strokeWidth={2}
        >
          <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
        </svg>
      </button>
      <div
        className="overflow-hidden transition-all duration-200"
        style={{ maxHeight: open ? '2000px' : '0px', opacity: open ? 1 : 0 }}
      >
        <div className="px-6 pb-6">
          {children}
        </div>
      </div>
    </div>
  );
}

/* ── Personal Account Section (stateless — draft values come from parent) ── */
function PersonalAccount({ displayName, onDisplayNameChange, email }) {
  const t = useT();

  return (
    <div>
      <label className="block text-sm font-medium text-gray-700 mb-1">{t('displayName')}</label>
      <input
        type="text"
        value={displayName}
        onChange={(e) => onDisplayNameChange(e.target.value)}
        className="w-full border border-gray-300 rounded px-3 py-2 text-sm mb-4 focus:outline-none focus:ring-2 focus:ring-gray-400"
        placeholder="Jane Doe"
      />

      <label className="block text-sm font-medium text-gray-700 mb-1">{t('email')}</label>
      <input
        type="email"
        value={email}
        readOnly
        className="w-full border border-gray-200 bg-gray-50 rounded px-3 py-2 text-sm mb-4 text-gray-500 cursor-not-allowed"
      />

      <ChangePassword />
    </div>
  );
}

/* ── Change Password ── */
function ChangePassword() {
  const t = useT();
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [status, setStatus] = useState('');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleChangePassword(e) {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      setStatus('error');
      setMessage(t('passwordMismatch'));
      return;
    }
    if (newPassword.length < 6) {
      setStatus('error');
      setMessage('Password must be at least 6 characters');
      return;
    }
    setLoading(true);
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    setLoading(false);
    if (error) {
      setStatus('error');
      setMessage(error.message);
    } else {
      setStatus('success');
      setMessage(t('passwordChanged'));
      setNewPassword('');
      setConfirmPassword('');
      setTimeout(() => setShowForm(false), 2000);
    }
  }

  if (!showForm) {
    return (
      <button
        onClick={() => setShowForm(true)}
        className="text-sm text-gray-900 hover:text-gray-600 font-medium"
      >
        {t('changePassword')}
      </button>
    );
  }

  return (
    <div>
      <h3 className="text-sm font-semibold text-gray-700 mb-3">{t('changePassword')}</h3>
      <form onSubmit={handleChangePassword} className="space-y-2">
        <input
          type="password"
          value={newPassword}
          onChange={(e) => setNewPassword(e.target.value)}
          placeholder={t('newPassword')}
          className="w-full border border-gray-300 rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          required
          minLength={6}
        />
        <input
          type="password"
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
          placeholder={t('confirmPassword')}
          className="w-full border border-gray-300 rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          required
          minLength={6}
        />
        <div className="flex gap-2">
          <button
            type="submit"
            disabled={loading}
            className="pl-btn pl-btn-acid pl-btn-caps disabled:opacity-50"
            style={{ fontSize: 11 }}
          >
            {loading ? '...' : t('save')}
          </button>
          <button
            type="button"
            onClick={() => { setShowForm(false); setMessage(''); }}
            className="px-4 py-2 text-sm rounded border border-gray-300 hover:bg-gray-50"
          >
            {t('cancel')}
          </button>
        </div>
      </form>
      {message && (
        <p className={`text-xs mt-2 ${status === 'success' ? 'text-green-600' : 'text-red-500'}`}>
          {message}
        </p>
      )}
    </div>
  );
}

/* ── Brand Color Palette ── */
function BrandColorPalette() {
  const t = useT();
  const brandColors = useProfileStore((s) => s.brandColors);
  const setBrandColors = useProfileStore((s) => s.setBrandColors);

  const colorLabels = {
    Primary: t('primaryColor'),
    Secondary: t('secondaryColor'),
    Accent: t('accentColor'),
  };

  function updateColor(index, hex) {
    const next = brandColors.map((c, i) => (i === index ? { ...c, hex } : c));
    setBrandColors(next);
  }

  function removeColor(index) {
    if (brandColors.length <= 1) return;
    setBrandColors(brandColors.filter((_, i) => i !== index));
  }

  function addColor() {
    if (brandColors.length >= 6) return;
    setBrandColors([...brandColors, { name: `Color ${brandColors.length + 1}`, hex: '#888888' }]);
  }

  return (
    <div>
      <label className="block text-sm font-medium text-gray-700 mb-2">{t('brandColors')}</label>
      <div className="space-y-2 mb-3">
        {brandColors.map((color, i) => (
          <div key={i} className="flex items-center gap-3">
            <input
              type="color"
              value={color.hex}
              onChange={(e) => updateColor(i, e.target.value)}
              className="w-9 h-9 rounded border border-gray-300 cursor-pointer p-0.5"
            />
            <span className="text-sm text-gray-700 flex-1">
              {colorLabels[color.name] || color.name}
            </span>
            <span className="text-xs text-gray-400 font-mono">{color.hex}</span>
            {brandColors.length > 1 && (
              <button
                onClick={() => removeColor(i)}
                className="text-gray-400 hover:text-red-500 text-sm leading-none px-1"
                title="Remove"
              >
                &times;
              </button>
            )}
          </div>
        ))}
      </div>
      {brandColors.length < 6 && (
        <button
          onClick={addColor}
          className="text-sm text-gray-900 hover:text-gray-600 font-medium"
        >
          + {t('addColor')}
        </button>
      )}
    </div>
  );
}

/* ── Team Placeholder Section ── */
function TeamSection() {
  const t = useT();
  const roles = [
    { key: 'admin', color: 'bg-purple-100 text-purple-700', desc: t('roleAdminDesc') },
    { key: 'tableEditor', color: 'bg-blue-100 text-blue-700', desc: t('roleTableEditorDesc') },
    { key: 'catalogAccess', color: 'bg-green-100 text-green-700', desc: t('roleCatalogAccessDesc') },
  ];

  return (
    <div>
      <p className="text-sm text-gray-500 mb-4">{t('teamComingSoon')}</p>

      <div className="space-y-2">
        {roles.map((r) => (
          <div key={r.key} className="flex items-start gap-3">
            <span className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-medium whitespace-nowrap ${r.color}`}>
              {t('role_' + r.key)}
            </span>
            <span className="text-sm text-gray-600">{r.desc}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ── Profile field keys that map to useProfileStore ── */
const profileFieldKeys = [
  'companyName', 'brandName', 'companyAddress', 'addressLine2',
  'postalCode', 'city', 'country', 'brandImage', 'brandStory', ...socialFields,
];

/* ── Main Profile Page ── */
export default function ProfilePage() {
  const t = useT();

  // Read stored values
  const storedValues = useProfileStore(useShallow((s) =>
    Object.fromEntries(profileFieldKeys.map((k) => [k, s[k]]))
  ));
  const brandLogo = useProfileStore((s) => s.brandLogo);
  const setField = useProfileStore((s) => s.setField);
  const setBrandLogo = useProfileStore((s) => s.setBrandLogo);
  const clearBrandLogo = useProfileStore((s) => s.clearBrandLogo);

  // Draft state for all fields
  const [draft, setDraft] = useState({ ...storedValues });
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveMsg, setSaveMsg] = useState('');
  const fileInputRef = useRef(null);

  // Load Supabase user data
  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      if (data?.user) {
        setEmail(data.user.email ?? '');
        setDisplayName(data.user.user_metadata?.display_name ?? '');
      }
    });
  }, []);

  // Sync draft when store changes externally
  useEffect(() => {
    setDraft((prev) => {
      const next = { ...prev };
      let changed = false;
      for (const k of profileFieldKeys) {
        if (prev[k] === undefined && storedValues[k] !== undefined) {
          next[k] = storedValues[k];
          changed = true;
        }
      }
      return changed ? next : prev;
    });
  }, [storedValues]);

  function updateDraft(key, value) {
    setDraft((prev) => ({ ...prev, [key]: value }));
  }

  // Detect unsaved changes
  const hasChanges = profileFieldKeys.some((k) => (draft[k] ?? '') !== (storedValues[k] ?? ''));
  const displayNameChanged = (() => {
    // Compare against what Supabase has
    return false; // We track this via a ref below
  })();
  const [initialDisplayName, setInitialDisplayName] = useState('');
  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      const name = data?.user?.user_metadata?.display_name ?? '';
      setInitialDisplayName(name);
      setDisplayName(name);
    });
  }, []);
  const nameChanged = displayName !== initialDisplayName;
  const isDirty = hasChanges || nameChanged;

  async function handleSaveAll() {
    setSaving(true);
    setSaveMsg('');

    // Save profile fields
    for (const key of profileFieldKeys) {
      if ((draft[key] ?? '') !== (storedValues[key] ?? '')) {
        setField(key, draft[key] ?? '');
      }
    }

    // Save display name to Supabase
    if (nameChanged) {
      const { error } = await supabase.auth.updateUser({
        data: { display_name: displayName },
      });
      if (error) {
        setSaving(false);
        setSaveMsg(error.message);
        return;
      }
      setInitialDisplayName(displayName);
    }

    setSaving(false);
    setSaveMsg(t('save') + ' OK');
    setTimeout(() => setSaveMsg(''), 2000);
  }

  async function handleLogoUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    const dataUrl = await resizeImage(file);
    setBrandLogo(dataUrl);
    if (fileInputRef.current) fileInputRef.current.value = '';
  }

  const inputCls = 'w-full border border-gray-300 rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-gray-400';

  return (
    <div className="pl-panel-dark h-full overflow-auto p-8 pb-24" style={{ background: 'var(--bg)' }}>
      <div className="max-w-md mx-auto space-y-4">

        {/* ── A. Personal Account ── */}
        <CollapsibleProfileSection title={t('personalAccount')}>
          <PersonalAccount
            displayName={displayName}
            onDisplayNameChange={setDisplayName}
            email={email}
          />
        </CollapsibleProfileSection>

        {/* ── B. Company Details ── */}
        <CollapsibleProfileSection title={t('companyDetails')}>
          <label className="block text-sm font-medium text-gray-700 mb-1">{t('companyName')}</label>
          <input type="text" value={draft.companyName ?? ''} onChange={(e) => updateDraft('companyName', e.target.value)} className={`${inputCls} mb-4`} placeholder="Acme Corp" />

          <label className="block text-sm font-medium text-gray-700 mb-1">{t('brandName')}</label>
          <input type="text" value={draft.brandName ?? ''} onChange={(e) => updateDraft('brandName', e.target.value)} className={`${inputCls} mb-4`} placeholder="Acme" />

          <label className="block text-sm font-medium text-gray-700 mb-1">{t('streetAddress')}</label>
          <input type="text" value={draft.companyAddress ?? ''} onChange={(e) => updateDraft('companyAddress', e.target.value)} className={`${inputCls} mb-4`} placeholder="123 Main St" />

          <label className="block text-sm font-medium text-gray-700 mb-1">{t('addressLine2')}</label>
          <input type="text" value={draft.addressLine2 ?? ''} onChange={(e) => updateDraft('addressLine2', e.target.value)} className={`${inputCls} mb-4`} />

          <div className="flex gap-3 mb-4">
            <div className="w-1/3">
              <label className="block text-sm font-medium text-gray-700 mb-1">{t('postalCode')}</label>
              <input type="text" value={draft.postalCode ?? ''} onChange={(e) => updateDraft('postalCode', e.target.value)} className={inputCls} placeholder="12345" />
            </div>
            <div className="flex-1">
              <label className="block text-sm font-medium text-gray-700 mb-1">{t('city')}</label>
              <input type="text" value={draft.city ?? ''} onChange={(e) => updateDraft('city', e.target.value)} className={inputCls} placeholder="Stockholm" />
            </div>
          </div>

          <label className="block text-sm font-medium text-gray-700 mb-1">{t('country')}</label>
          <input type="text" value={draft.country ?? ''} onChange={(e) => updateDraft('country', e.target.value)} className={inputCls} placeholder="Sweden" />
        </CollapsibleProfileSection>

        {/* ── C. Brand Assets ── */}
        <CollapsibleProfileSection title={t('brandAssets')}>
          {/* Logo */}
          <label className="block text-sm font-medium text-gray-700 mb-2">{t('brandLogo')}</label>
          {brandLogo ? (
            <div className="mb-4">
              <img src={brandLogo} alt="Brand logo" className="max-h-32 rounded border border-gray-200 mb-2" />
              <div className="flex gap-2">
                <button onClick={() => fileInputRef.current?.click()} className="text-xs px-3 py-1.5 rounded border border-gray-300 hover:bg-gray-50">
                  {t('replace')}
                </button>
                <button onClick={clearBrandLogo} className="text-xs px-3 py-1.5 rounded border border-red-300 text-red-600 hover:bg-red-50">
                  {t('remove')}
                </button>
              </div>
            </div>
          ) : (
            <button onClick={() => fileInputRef.current?.click()} className="mb-4 text-sm px-4 py-2 rounded border border-dashed border-gray-300 text-gray-500 hover:bg-gray-50 w-full">
              {t('uploadLogo')}
            </button>
          )}
          <input ref={fileInputRef} type="file" accept="image/*" onChange={handleLogoUpload} className="hidden" />

          <hr className="my-4 border-gray-200" />

          {/* Brand Image (founder / team / storefront) */}
          <label className="block text-sm font-medium text-gray-700 mb-2">{t('brandImage')}</label>
          {draft.brandImage ? (
            <div className="mb-4">
              <img src={draft.brandImage} alt="Brand" className="max-h-40 w-full object-cover rounded border border-gray-200 mb-2" />
              <div className="flex gap-2">
                <button
                  onClick={() => {
                    const input = document.createElement('input');
                    input.type = 'file'; input.accept = 'image/*';
                    input.onchange = (e) => {
                      const file = e.target.files?.[0]; if (!file) return;
                      const reader = new FileReader();
                      reader.onload = () => updateDraft('brandImage', reader.result);
                      reader.readAsDataURL(file);
                    };
                    input.click();
                  }}
                  className="text-xs px-3 py-1.5 rounded border border-gray-300 hover:bg-gray-50"
                >
                  {t('replace')}
                </button>
                <button onClick={() => updateDraft('brandImage', '')} className="text-xs px-3 py-1.5 rounded border border-red-300 text-red-600 hover:bg-red-50">
                  {t('remove')}
                </button>
              </div>
            </div>
          ) : (
            <button
              onClick={() => {
                const input = document.createElement('input');
                input.type = 'file'; input.accept = 'image/*';
                input.onchange = (e) => {
                  const file = e.target.files?.[0]; if (!file) return;
                  const reader = new FileReader();
                  reader.onload = () => updateDraft('brandImage', reader.result);
                  reader.readAsDataURL(file);
                };
                input.click();
              }}
              className="mb-4 text-sm px-4 py-2 rounded border border-dashed border-gray-300 text-gray-500 hover:bg-gray-50 w-full"
            >
              {t('uploadBrandImage')}
            </button>
          )}

          <hr className="my-4 border-gray-200" />

          {/* Brand Story */}
          <label className="block text-sm font-medium text-gray-700 mb-2">{t('brandStory')}</label>
          <textarea
            value={draft.brandStory ?? ''}
            onChange={(e) => updateDraft('brandStory', e.target.value)}
            placeholder={t('brandStoryPlaceholder')}
            rows={5}
            className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-gray-300 focus:border-gray-400 resize-none mb-4"
          />

          <hr className="my-4 border-gray-200" />
          <BrandColorPalette />
        </CollapsibleProfileSection>

        {/* ── D. Team ── */}
        <CollapsibleProfileSection title={t('teamManagement')}>
          <TeamSection />
        </CollapsibleProfileSection>

        {/* ── E. Channels ── */}
        <CollapsibleProfileSection title={t('channels')}>
          {socialFields.map((key) => {
            const Icon = socialIcons[key];
            return (
              <div key={key} className="flex items-center gap-2 mb-3">
                <span className="w-8 h-8 rounded-full bg-gray-100 flex items-center justify-center text-gray-500 shrink-0">
                  <Icon className="w-4 h-4" />
                </span>
                <div className="flex-1">
                  <label className="block text-xs font-medium text-gray-600 mb-0.5">{socialFieldLabels[key]}</label>
                  <input
                    type="text"
                    value={draft[key] ?? ''}
                    onChange={(e) => updateDraft(key, e.target.value)}
                    className="w-full border border-gray-300 rounded px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-gray-400"
                    placeholder={key === 'websiteUrl' ? 'https://example.com' : '@handle'}
                  />
                </div>
              </div>
            );
          })}
        </CollapsibleProfileSection>

      </div>

      {/* ── Sticky save bar ── */}
      {isDirty && (
        <div
          className="fixed bottom-0 left-0 right-0 z-[60]"
          style={{ background: 'var(--bg-2)', borderTop: '1px solid var(--rule)' }}
        >
          <div className="max-w-md mx-auto flex items-center justify-between px-6 py-3">
            <span className="pl-mono" style={{ fontSize: 11, color: 'var(--fg-3)' }}>
              {saveMsg || t('unsavedChanges')}
            </span>
            <button
              onClick={handleSaveAll}
              disabled={saving}
              className="pl-btn pl-btn-acid pl-btn-caps disabled:opacity-50"
              style={{ fontSize: 11 }}
            >
              {saving ? '...' : t('save')}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
