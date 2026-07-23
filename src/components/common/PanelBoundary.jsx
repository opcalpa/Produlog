import React from 'react';
import { reportError } from '../../lib/errorReporting';

// Route/panel-level boundary: a crash inside one surface (editor, table,
// image library, assistant) shows a compact recover card in place instead of
// taking down the whole app shell with it. "Try again" remounts the subtree.
export default class PanelBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, attempt: 0 };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error, info) {
    reportError(error, {
      source: 'PanelBoundary',
      panel: this.props.label || 'unknown',
      componentStack: info?.componentStack,
    });
  }

  render() {
    if (!this.state.hasError) {
      return (
        <React.Fragment key={this.state.attempt}>
          {this.props.children}
        </React.Fragment>
      );
    }
    // Floating widgets (assistant) disappear on crash instead of showing a card.
    if (this.props.silent) return null;
    return (
      <div className="h-full min-h-[240px] flex items-center justify-center px-6" style={{ background: 'var(--bg)', color: 'var(--fg)' }}>
        <div className="max-w-sm w-full text-center">
          <h2 className="text-base font-semibold tracking-tight mb-2">
            This panel hit an error
          </h2>
          <p className="text-sm mb-5 leading-relaxed" style={{ color: 'var(--fg-3)' }}>
            Your saved work is safe. The rest of the app keeps working — you can
            retry this panel or reload the page.
          </p>
          <div className="flex items-center justify-center gap-3">
            <button
              onClick={() => this.setState((s) => ({ hasError: false, attempt: s.attempt + 1 }))}
              className="px-4 h-10 rounded-lg text-sm font-medium"
              style={{ background: 'var(--fg)', color: 'var(--bg)' }}
            >
              Try again
            </button>
            <button
              onClick={() => window.location.reload()}
              className="px-4 h-10 rounded-lg text-sm font-medium"
              style={{ border: '1px solid var(--rule)', color: 'var(--fg-2)' }}
            >
              Reload
            </button>
          </div>
        </div>
      </div>
    );
  }
}
