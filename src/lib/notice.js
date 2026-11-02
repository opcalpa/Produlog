// A short line at the bottom of the screen for results that aren't worth a
// dialog ("2 images were too large…"). Any module can call notice(); the one
// NoticeHost mounted in App shows it. Replaces window.alert for results, so a
// grey system box never interrupts her mid-task.
export const NOTICE_EVENT = 'produlog:notice';

export function notice(text) {
  if (!text) return;
  window.dispatchEvent(new CustomEvent(NOTICE_EVENT, { detail: { text: String(text) } }));
}
