import { useEffect } from 'react';
import useCatalogSelectionStore from './useCatalogSelection';
import useCatalogPageStore from '../store/useCatalogPageStore';
import { rowAnchorPageId } from '../lib/rowAnchorPages';

// Keyboard commands for FREE overlay objects (text / shape / image):
//   Backspace / Delete  → delete the selected object(s)
//   Cmd/Ctrl + C / X / V → copy / cut / paste (duplicate, offset +20px), selected
//   Cmd/Ctrl + A         → select all free objects on the page in view
//   Arrows (Shift = 10)  → nudge the whole selection
// All no-ops while typing in a field (input / textarea / contentEditable) so
// normal text editing + the inspector keep their native shortcuts. Template
// objects use the offset-based useCoverNudge instead; the two don't overlap.

const FREE_ROLES = ['freeText', 'freeShape', 'freeImage'];
const ARROWS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
const roleFor = (type) => (type === 'text' ? 'freeText' : type === 'image' ? 'freeImage' : 'freeShape');
let CLIPBOARD = [];

function pageOfElement(specialPages, id) {
  for (const pid of Object.keys(specialPages || {})) {
    if ((specialPages[pid].elements || []).some((e) => e.id === id)) return pid;
  }
  return null;
}

// The page whose centre is closest to the viewport centre — the page the user
// is looking at (target for Cmd+A select-all and paste). Scans ALL pages, not
// just special ones: en produktsida representeras av sitt RADANKARE, annars
// klistrades ett objekt tyst in på närmaste specialsida.
function viewportPageId() {
  const nodes = [...document.querySelectorAll('[data-page]')];
  if (!nodes.length) return null;
  const midY = window.innerHeight / 2;
  let best = Infinity, node = null;
  nodes.forEach((n) => {
    const r = n.getBoundingClientRect();
    const d = Math.abs((r.top + r.height / 2) - midY);
    if (d < best) { best = d; node = n; }
  });
  if (!node) return null;
  const special = node.getAttribute('data-special-page-id');
  if (special) return special;
  const rowNode = node.querySelector('[data-element-id^="row-"]');
  const m = rowNode ? /^row-(.+?)::/.exec(rowNode.getAttribute('data-element-id') || '') : null;
  return m ? rowAnchorPageId(m[1]) : null;
}

export default function useFreeObjectKeys(active) {
  useEffect(() => {
    if (!active) return undefined;
    function onKey(e) {
      const tag = (e.target?.tagName || '').toLowerCase();
      if (tag === 'input' || tag === 'textarea' || e.target?.isContentEditable) return;
      const sel = useCatalogSelectionStore.getState();
      const store = useCatalogPageStore.getState();
      const freeSel = sel.selected.filter((s) => FREE_ROLES.includes(s.role));
      const meta = e.metaKey || e.ctrlKey;

      // Cmd/Ctrl + A — select all free objects on the page in view.
      if (meta && (e.key === 'a' || e.key === 'A')) {
        const pid = viewportPageId();
        const els = pid ? (store.specialPages[pid]?.elements || []).filter((el) => !el.hidden) : [];
        if (els.length) {
          e.preventDefault();
          sel.setSelected(els.map((el) => ({ id: el.id, role: roleFor(el.type) })));
        }
        return;
      }

      // Cmd/Ctrl + C — copy selected free objects (strip ids).
      if (meta && (e.key === 'c' || e.key === 'C')) {
        if (!freeSel.length) return;
        CLIPBOARD = freeSel.map((s) => {
          const pid = pageOfElement(store.specialPages, s.id);
          const el = pid && store.specialPages[pid].elements.find((x) => x.id === s.id);
          if (!el) return null;
          const copy = { ...el }; delete copy.id; return copy;
        }).filter(Boolean);
        return;
      }

      // Cmd/Ctrl + X — cut: copy the selection to the clipboard, then remove it.
      if (meta && (e.key === 'x' || e.key === 'X')) {
        if (!freeSel.length) return;
        e.preventDefault();
        CLIPBOARD = freeSel.map((s) => {
          const pid = pageOfElement(store.specialPages, s.id);
          const el = pid && store.specialPages[pid].elements.find((x) => x.id === s.id);
          if (!el) return null;
          const copy = { ...el }; delete copy.id; return copy;
        }).filter(Boolean);
        store.snapshot();
        freeSel.forEach((s) => {
          const pid = pageOfElement(store.specialPages, s.id);
          if (pid) store.removeElement(pid, s.id);
        });
        sel.clear();
        return;
      }

      // Cmd/Ctrl + V — paste duplicates onto the page in view, selected.
      if (meta && (e.key === 'v' || e.key === 'V')) {
        if (!CLIPBOARD.length) return;
        e.preventDefault();
        const pid = viewportPageId() || 'page_front';
        store.snapshot();
        const next = [];
        CLIPBOARD.forEach((data) => {
          const newId = store.addElement(pid, { ...data, x: (data.x || 0) + 20, y: (data.y || 0) + 20 });
          if (newId) next.push({ id: newId, role: roleFor(data.type) });
        });
        if (next.length) sel.setSelected(next);
        return;
      }

      // Backspace / Delete — remove the selected free objects.
      if (e.key === 'Backspace' || e.key === 'Delete') {
        if (!freeSel.length) return;
        e.preventDefault();
        store.snapshot();
        freeSel.forEach((s) => {
          const pid = pageOfElement(store.specialPages, s.id);
          if (pid) store.removeElement(pid, s.id);
        });
        sel.clear();
        return;
      }

      // Arrows — nudge the whole free selection together.
      const step = ARROWS[e.key];
      if (step && freeSel.length) {
        e.preventDefault();
        const m = e.shiftKey ? 10 : 1;
        store.snapshot();
        freeSel.forEach((s) => {
          const pid = pageOfElement(store.specialPages, s.id);
          const el = pid && store.specialPages[pid].elements.find((x) => x.id === s.id);
          if (el) store.updateElement(pid, s.id, { x: (el.x || 0) + step[0] * m, y: (el.y || 0) + step[1] * m });
        });
      }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [active]);
}
