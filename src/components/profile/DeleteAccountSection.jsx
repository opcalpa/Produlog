import { useState } from 'react';
import { supabase } from '../../lib/supabase';
import { useT } from '../../i18n/useI18n';

const ENDPOINT = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/delete-account`;

// Self-service kontoradering (GDPR art. 17).
//
// Flödet är MEDVETET tvåstegs och kan inte klickas igenom av misstag:
//   1. "Radera konto" → torrkörning som hämtar och VISAR exakt vad som försvinner
//   2. Skriv din egen e-postadress → utför
//
// 🔑 Bekräftelsen är e-postadressen, inte en ja-knapp. Det här är den enda
// oåterkalleliga handlingen i produkten och den ska kosta ett medvetet ögonblick.
// Och siffrorna visas FÖRE, inte efter — ingen ska få veta hur mycket hon
// förlorade först när det är borta.

async function callDeleteAccount(payload) {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session?.access_token) return { error: 'LOGIN_REQUIRED' };
  const res = await fetch(ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.access_token}` },
    body: JSON.stringify(payload),
  });
  return res.json().catch(() => ({ error: 'Oväntat svar från servern.' }));
}

export default function DeleteAccountSection() {
  const t = useT();
  const [phase, setPhase] = useState('idle'); // idle | preview | working | done
  const [preview, setPreview] = useState(null);
  const [typed, setTyped] = useState('');
  const [error, setError] = useState(null);

  async function startPreview() {
    setError(null);
    setPhase('working');
    const res = await callDeleteAccount({});
    if (res.error) { setError(res.error); setPhase('idle'); return; }
    setPreview(res);
    setPhase('preview');
  }

  async function confirmDelete() {
    setError(null);
    setPhase('working');
    const res = await callDeleteAccount({ confirm: typed });
    if (res.error) { setError(res.error); setPhase('preview'); return; }
    setPhase('done');
    // Datan är borta och auth-användaren likaså — sessionen är meningslös nu.
    await supabase.auth.signOut().catch(() => {});
    setTimeout(() => { window.location.href = '/'; }, 2500);
  }

  if (phase === 'done') {
    return (
      <p className="text-sm text-gray-700">{t('deleteAccountDone')}</p>
    );
  }

  const rows = preview?.counts
    ? Object.entries(preview.counts).filter(([, n]) => n > 0)
    : [];
  const emailMatches = typed.trim().toLowerCase() === (preview?.email || '').toLowerCase();

  return (
    <div>
      <p className="text-sm text-gray-600 mb-3">{t('deleteAccountIntro')}</p>

      {error && (
        <p className="text-sm text-red-600 mb-3">{error.replace(/^USER_FACING_[A-Z]+:\s*/, '')}</p>
      )}

      {phase === 'idle' && (
        <button
          onClick={startPreview}
          className="px-3 py-1.5 text-sm border border-red-300 text-red-600 rounded-md hover:bg-red-50"
        >
          {t('deleteAccount')}
        </button>
      )}

      {phase === 'working' && <p className="text-sm text-gray-500">{t('deleteAccountWorking')}</p>}

      {phase === 'preview' && preview && (
        <div className="border border-red-200 rounded-lg p-4 bg-red-50/50">
          <p className="text-sm font-medium text-gray-900 mb-2">{t('deleteAccountWhatGoes')}</p>
          {rows.length ? (
            <ul className="text-sm text-gray-700 mb-3 list-disc pl-5">
              {rows.map(([table, n]) => (
                <li key={table}>{t(`deleteAccountTable_${table}`) || table}: {n}</li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-gray-600 mb-3">{t('deleteAccountNothingStored')}</p>
          )}

          {!preview.canProceed ? (
            // Blockerad: användaren äger ett team där andra jobbar. Att radera
            // hade tagit deras kataloger också — se deletionPlan.js.
            <p className="text-sm text-amber-800">{t('deleteAccountTeamBlocked')}</p>
          ) : (
            <>
              <label className="block text-xs text-gray-600 mb-1">
                {t('deleteAccountTypeEmail').replace('{email}', preview.email)}
              </label>
              <input
                type="email"
                value={typed}
                onChange={(e) => setTyped(e.target.value)}
                autoComplete="off"
                className="w-full border border-gray-300 rounded px-3 py-1.5 text-sm mb-3 focus:outline-none focus:ring-2 focus:ring-red-400"
                placeholder={preview.email}
              />
              <div className="flex gap-2">
                <button
                  onClick={confirmDelete}
                  disabled={!emailMatches}
                  className="px-3 py-1.5 text-sm bg-red-600 text-white rounded-md disabled:opacity-40 disabled:cursor-not-allowed hover:bg-red-700"
                >
                  {t('deleteAccountConfirm')}
                </button>
                <button
                  onClick={() => { setPhase('idle'); setTyped(''); setPreview(null); }}
                  className="px-3 py-1.5 text-sm border border-gray-300 text-gray-700 rounded-md hover:bg-gray-50"
                >
                  {t('cancel')}
                </button>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
