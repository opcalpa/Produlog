import React from 'react';
import Logo from './Logo';

// Top-level safety net: a render-time throw anywhere below this boundary would
// otherwise white-screen the whole SPA with no recovery. Instead we catch it,
// report it (PostHog if present + console), and show a friendly recover UI.
export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error, info) {
    // Report so a real user's crash isn't invisible.
    try {
      if (typeof window !== 'undefined' && window.posthog?.captureException) {
        window.posthog.captureException(error, { componentStack: info?.componentStack });
      }
    } catch { /* reporting must never throw */ }
    console.error('[ErrorBoundary]', error, info?.componentStack);
  }

  render() {
    if (!this.state.hasError) return this.props.children;
    return (
      <div
        className="min-h-screen flex items-center justify-center px-6"
        style={{ background: 'var(--bg)', color: 'var(--fg)' }}
      >
        <div className="max-w-md w-full text-center">
          <div className="flex justify-center mb-8">
            <Logo height={28} style={{ color: 'var(--fg)' }} />
          </div>
          <h1 className="text-2xl font-semibold tracking-tight mb-3">
            Something went wrong
          </h1>
          <p className="text-sm mb-8 leading-relaxed" style={{ color: 'var(--fg-3)' }}>
            The app hit an unexpected error. Your saved work is safe — reloading
            usually fixes it. If it keeps happening, let us know.
          </p>
          <div className="flex items-center justify-center gap-3">
            <button
              onClick={() => window.location.reload()}
              className="px-5 h-11 rounded-lg text-sm font-medium"
              style={{ background: 'var(--fg)', color: 'var(--bg)' }}
            >
              Reload
            </button>
            <a
              href="mailto:hello@getprodulog.com"
              className="px-5 h-11 rounded-lg text-sm font-medium inline-flex items-center"
              style={{ border: '1px solid var(--rule)', color: 'var(--fg-2)' }}
            >
              Contact support
            </a>
          </div>
        </div>
      </div>
    );
  }
}
