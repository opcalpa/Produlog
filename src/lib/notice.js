// A short line at the bottom of the screen for results that aren't worth a
// dialog ("2 images were too large…"). Any module can call notice(); the one
// NoticeHost mounted in App shows it. Replaces window.alert for results, so a
// grey system box never interrupts her mid-task.
export const NOTICE_EVENT = 'produlog:notice';

// `action` = { label, run }: one button in the line ("Visa igen"), e.g. the
// receipt after a part of the page is hidden (kort find-the-setting-anywhere).
export function notice(text, action = null) {
  if (!text) return;
  window.dispatchEvent(new CustomEvent(NOTICE_EVENT, { detail: { text: String(text), action } }));
}
