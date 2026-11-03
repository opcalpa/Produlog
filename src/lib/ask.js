// App-themed replacements for window.confirm / window.prompt. Any module can
// `await askConfirm({...})` (→ true/false) or `await askText({...})`
// (→ trimmed string, or null when she cancels); the one DialogHost mounted in
// each React tree shows the dialog. Without a host (unit tests, a tree that
// forgot to mount it) the question resolves as cancelled instead of hanging.
let host = null;

export function setDialogHost(fn) {
  host = fn;
  return () => { if (host === fn) host = null; };
}

function ask(kind, opts) {
  if (!host) return Promise.resolve(kind === 'text' ? null : false);
  return new Promise((resolve) => host({ kind, ...opts, resolve }));
}

// { title, message, confirmLabel, danger }
export const askConfirm = (opts) => ask('confirm', opts);

// { title, message, value, placeholder, confirmLabel }
export const askText = (opts) => ask('text', opts);
