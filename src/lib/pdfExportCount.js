// Varje PDF som render-pdf tar ut räknas anonymt i pdf_exports
// (kort `share-stats-pdf-downloads`, 2026-12-16). Rena hjälpare här så att de
// går att testa utan Cloudflares webbläsare.

/** Var PDF:en kom ifrån: läsrummet, demot eller appen. */
export function pdfSource(pathname) {
  const p = String(pathname || '');
  if (/^\/share\//.test(p)) return 'share';
  if (p === '/demo' || p.startsWith('/demo/')) return 'demo';
  return 'app';
}

/** Felets art i ett ord, för felvakten. Inget av felmeddelandet sparas. */
export function pdfFailReason(message, busyRe) {
  const m = String(message || '');
  if (busyRe && busyRe.test(m)) return 'busy';
  if (/waitForFunction|timeout/i.test(m)) return 'timeout';
  return 'error';
}

/** Kroppen till log_pdf_export: ingen IP, inget id, bara om någon var inloggad. */
export function pdfExportBody({ source, signedIn, ok, reason, bytes, ms }) {
  return {
    p_source: source,
    p_signed_in: !!signedIn,
    p_ok: !!ok,
    p_reason: reason || null,
    p_bytes: Math.max(0, Math.round(Number(bytes) || 0)),
    p_ms: Math.max(0, Math.round(Number(ms) || 0)),
  };
}
