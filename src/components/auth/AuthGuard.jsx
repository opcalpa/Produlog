import { useState, useEffect } from 'react'
import { supabase } from '../../lib/supabase'
import LandingPage from './LandingPage'
import { trackActivation, ACTIVATION } from '../../lib/activation'
import { captureAttribution, readAttribution } from '../../lib/attribution'
import { claimGuestWorkspace, readGuestClaim } from '../../lib/guestClaim'
import { claimGuestShares } from '../../lib/shareCatalog'
import { getActiveWorkspaceId } from '../../lib/workspaceKey'
import { notice } from '../../lib/notice'
import useI18nStore from '../../i18n/useI18n'
import { translations } from '../../i18n/translations'

// Adopt the guest sandbox once the new account actually HAS a workspace.
// Running it on SIGNED_IN alone would read the unprefixed guest keys and
// persist straight back into them, because wsKey() still resolves to the base
// key until the team id lands. Polls briefly, then gives up quietly — a failed
// claim must never block someone from getting into their new account.
function adoptGuestWorkAfterWorkspaceReady(timeoutMs = 8000) {
  if (!readGuestClaim()) return
  const startedAt = Date.now()
  const tick = async () => {
    if (getActiveWorkspaceId()) {
      try {
        const receipt = await claimGuestWorkspace()
        // Say what HAPPENED, not what was attempted.
        if (receipt) {
          // The receipt is what she sees: rows always, images when any moved.
          const lang = useI18nStore.getState().lang
          const key = receipt.images > 0 ? 'guestClaimedRowsImages' : 'guestClaimedRows'
          notice((translations[lang]?.[key] ?? translations.en[key])
            .replace('{0}', receipt.rows).replace('{1}', receipt.images))
          try {
            window.dispatchEvent(new CustomEvent('produlog:guest-claimed', { detail: receipt }))
            window.posthog?.capture?.('guest_claim', receipt)
          } catch { /* consent off */ }
        }
      } catch { /* the account still works without the sandbox */ }
      return
    }
    if (Date.now() - startedAt < timeoutMs) setTimeout(tick, 250)
  }
  tick()
}

export default function AuthGuard({ children }) {
  const [session, setSession] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    // First touch, before anything can redirect us away (OAuth eats the referrer).
    captureAttribution()
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session)
      setLoading(false)
    })
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (event, session) => {
        setSession(session)
        if (event === 'SIGNED_IN' && session?.user) {
          try { window.posthog?.identify?.(session.user.id) } catch { /* consent off */ }
          // activation_signup fires once per NEW account. SIGNED_IN also fires on
          // every login/session-restore, so gate on a freshly-created user
          // (covers both email signUp and the Google OAuth redirect).
          const createdAt = session.user.created_at ? Date.parse(session.user.created_at) : 0
          if (createdAt && Date.now() - createdAt < 120000) {
            // Attribution rides along: PostHog's own $referring_domain is the
            // OAuth return, not where the visitor actually came from.
            const attr = readAttribution()
            try { window.posthog?.setPersonProperties?.(attr) } catch { /* consent off */ }
            trackActivation(ACTIVATION.SIGNUP, {
              method: session.user.app_metadata?.provider || 'email',
              ...attr,
            })
            // The guest sandbox comes WITH them. Deferred until the member
            // workspace id exists, otherwise the claim would persist straight
            // back into the unprefixed guest keys it just read from.
            adoptGuestWorkAfterWorkspaceReady()
            // Gästens delningslänkar följer med till kontot (adopt-guest-share-link).
            // Oberoende av arbetsclaimen: en gäst kan ha delat en demokatalog utan
            // att ha importerat något eget. Adressen ändras inte.
            claimGuestShares().then((n) => {
              if (n > 0) { try { window.posthog?.capture?.('guest_share_claimed', { links: n }) } catch { /* consent off */ } }
            }).catch(() => {})
          }
        }
      }
    )
    return () => subscription.unsubscribe()
  }, [])

  async function handleSubmit({ email, password, isSignUp }) {
    setError('')
    const { error } = isSignUp
      ? await supabase.auth.signUp({ email, password })
      : await supabase.auth.signInWithPassword({ email, password })
    if (error) setError(error.message)
  }

  async function handleForgotPassword(email) {
    setError('')
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/profile`,
    })
    if (error) setError(error.message)
  }

  async function handleGoogleLogin() {
    setError('')
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: window.location.origin },
    })
    if (error) setError(error.message)
  }

  if (loading) {
    return (
      // Samma mörka bakgrund som startsidan, så att det inte blinkar vitt före den.
      <div className="h-screen flex items-center justify-center" style={{ background: 'var(--bg)' }}>
        <div className="animate-spin w-8 h-8 border-4 rounded-full" style={{ borderColor: 'var(--rule)', borderTopColor: 'var(--fg-3)' }} />
      </div>
    )
  }

  if (!session) {
    return (
      <LandingPage
        onGoogleLogin={handleGoogleLogin}
        onSubmit={handleSubmit}
        onForgotPassword={handleForgotPassword}
        error={error}
      />
    )
  }

  return children
}
