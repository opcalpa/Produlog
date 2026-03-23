import { useRef, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import useProfileStore from '../../store/useProfileStore';
import { socialIcons, socialFieldLabels } from '../icons/SocialIcons';
import { supabase } from '../../lib/supabase';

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

export default function ProfilePage() {
  const companyName = useProfileStore((s) => s.companyName);
  const companyAddress = useProfileStore((s) => s.companyAddress);
  const postalCode = useProfileStore((s) => s.postalCode);
  const city = useProfileStore((s) => s.city);
  const country = useProfileStore((s) => s.country);
  const brandName = useProfileStore((s) => s.brandName);
  const brandLogo = useProfileStore((s) => s.brandLogo);
  const socialValues = useProfileStore(useShallow((s) =>
    Object.fromEntries(socialFields.map((k) => [k, s[k]]))
  ));
  const setField = useProfileStore((s) => s.setField);
  const setBrandLogo = useProfileStore((s) => s.setBrandLogo);
  const clearBrandLogo = useProfileStore((s) => s.clearBrandLogo);

  const fileInputRef = useRef(null);

  async function handleLogoUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    const dataUrl = await resizeImage(file);
    setBrandLogo(dataUrl);
    if (fileInputRef.current) fileInputRef.current.value = '';
  }

  return (
    <div className="h-full overflow-auto p-8">
      <div className="max-w-md mx-auto bg-white rounded-lg shadow p-6">
        <h2 className="text-lg font-semibold text-gray-800 mb-4">Company Profile</h2>

        <label className="block text-sm font-medium text-gray-700 mb-1">Company Name</label>
        <input
          type="text"
          value={companyName}
          onChange={(e) => setField('companyName', e.target.value)}
          className="w-full border border-gray-300 rounded px-3 py-2 text-sm mb-4 focus:outline-none focus:ring-2 focus:ring-indigo-500"
          placeholder="Acme Corp"
        />

        <label className="block text-sm font-medium text-gray-700 mb-1">Street Address</label>
        <input
          type="text"
          value={companyAddress}
          onChange={(e) => setField('companyAddress', e.target.value)}
          className="w-full border border-gray-300 rounded px-3 py-2 text-sm mb-4 focus:outline-none focus:ring-2 focus:ring-blue-500"
          placeholder="123 Main St"
        />

        <div className="flex gap-3 mb-4">
          <div className="w-1/3">
            <label className="block text-sm font-medium text-gray-700 mb-1">Postal Code</label>
            <input
              type="text"
              value={postalCode}
              onChange={(e) => setField('postalCode', e.target.value)}
              className="w-full border border-gray-300 rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="12345"
            />
          </div>
          <div className="flex-1">
            <label className="block text-sm font-medium text-gray-700 mb-1">City</label>
            <input
              type="text"
              value={city}
              onChange={(e) => setField('city', e.target.value)}
              className="w-full border border-gray-300 rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="Stockholm"
            />
          </div>
        </div>

        <label className="block text-sm font-medium text-gray-700 mb-1">Country</label>
        <input
          type="text"
          value={country}
          onChange={(e) => setField('country', e.target.value)}
          className="w-full border border-gray-300 rounded px-3 py-2 text-sm mb-4 focus:outline-none focus:ring-2 focus:ring-blue-500"
          placeholder="Sweden"
        />

        <label className="block text-sm font-medium text-gray-700 mb-1">Brand Name</label>
        <input
          type="text"
          value={brandName}
          onChange={(e) => setField('brandName', e.target.value)}
          className="w-full border border-gray-300 rounded px-3 py-2 text-sm mb-4 focus:outline-none focus:ring-2 focus:ring-indigo-500"
          placeholder="Acme"
        />

        <label className="block text-sm font-medium text-gray-700 mb-2">Brand Logo</label>
        {brandLogo ? (
          <div className="mb-4">
            <img
              src={brandLogo}
              alt="Brand logo"
              className="max-h-32 rounded border border-gray-200 mb-2"
            />
            <div className="flex gap-2">
              <button
                onClick={() => fileInputRef.current?.click()}
                className="text-xs px-3 py-1.5 rounded border border-gray-300 hover:bg-gray-50"
              >
                Replace
              </button>
              <button
                onClick={clearBrandLogo}
                className="text-xs px-3 py-1.5 rounded border border-red-300 text-red-600 hover:bg-red-50"
              >
                Remove
              </button>
            </div>
          </div>
        ) : (
          <button
            onClick={() => fileInputRef.current?.click()}
            className="mb-4 text-sm px-4 py-2 rounded border border-dashed border-gray-300 text-gray-500 hover:bg-gray-50 w-full"
          >
            Upload Logo
          </button>
        )}

        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          onChange={handleLogoUpload}
          className="hidden"
        />

        <hr className="my-4 border-gray-200" />
        <ChangePassword />

        <hr className="my-4 border-gray-200" />
        <h3 className="text-sm font-semibold text-gray-700 mb-3">Social Media & Website</h3>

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
                  value={socialValues[key]}
                  onChange={(e) => setField(key, e.target.value)}
                  className="w-full border border-gray-300 rounded px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  placeholder={key === 'websiteUrl' ? 'https://example.com' : `@handle`}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function ChangePassword() {
  const [newPassword, setNewPassword] = useState('');
  const [status, setStatus] = useState(''); // 'success' | 'error'
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleChangePassword(e) {
    e.preventDefault();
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
      setMessage('Password updated!');
      setNewPassword('');
    }
  }

  return (
    <div>
      <h3 className="text-sm font-semibold text-gray-700 mb-3">Change Password</h3>
      <form onSubmit={handleChangePassword} className="flex gap-2">
        <input
          type="password"
          value={newPassword}
          onChange={(e) => setNewPassword(e.target.value)}
          placeholder="New password (min 6 characters)"
          className="flex-1 border border-gray-300 rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          required
          minLength={6}
        />
        <button
          type="submit"
          disabled={loading}
          className="px-4 py-2 bg-gray-900 text-white text-sm rounded hover:bg-gray-800 transition-colors disabled:opacity-50"
        >
          {loading ? 'Saving...' : 'Update'}
        </button>
      </form>
      {message && (
        <p className={`text-xs mt-2 ${status === 'success' ? 'text-green-600' : 'text-red-500'}`}>
          {message}
        </p>
      )}
    </div>
  );
}
