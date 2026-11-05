// Kvittoraden för vad en inklistrad butiksadress lästes som (kort
// `ingest-pasted-path-all-doors`). Ren funktion: `t` skickas in, så den går att
// testa utan i18n-storen.

/** Kvittoraden för vad den inklistrade adressen lästes som, eller ''. */
export function scopeText(scope, t) {
  if (!scope || scope.kind === 'root') return '';
  if (scope.kind === 'product') return t('reviewScopeProduct');
  if (!scope.applied) return t('reviewScopeMissed');
  if (scope.handle) return t('reviewScopeFrom', scope.handle.replace(/[-_]+/g, ' '));
  return t('reviewScopePage');
}
