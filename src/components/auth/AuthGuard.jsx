import { useState, useEffect } from 'react'
import { supabase } from '../../lib/supabase'
import LandingPage from './LandingPage'
import { trackActivation, ACTIVATION } from '../../lib/activation'
import { captureAttribution, readAttribution } from '../../lib/attribution'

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
      <div className="h-screen flex items-center justify-center bg-white">
        <div className="animate-spin w-8 h-8 border-4 border-blue-200 border-t-blue-600 rounded-full" />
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
