import { useEffect, useRef } from 'react';

// Riktig miniatyr av en datasida i sidremsan (kort template-journey-preview-revert,
// tillägg 2 punkt 3): en nedskalad KOPIA av sidan som redan står på duken, ingen
// andra renderare, så den kan inte visa något annat än katalogen. Mätt 2026-12-03
// (demot, 6 sidor): kopiera alla 23 ms + rita 57 ms. Kopian uppdateras 300 ms
// efter att duken slutat ändras (mallbyte, prov, titt, redigering).
//
// Kopian bär inga data-*/id-attribut: tester och redigeraren letar efter
// `[data-page]`, `data-element-id` och `data-role`, och en miniatyr får aldrig
// vara en träff. Rutan är inert och osynlig för skärmläsare.

const listeners = new Set();
let observer = null;
let timer = null;
function isInRail(node) {
  const el = node?.nodeType === 1 ? node : node?.parentElement;
  return !!el?.closest?.('[data-page-clone]');
}
function ensureObserver() {
  if (observer || typeof MutationObserver === 'undefined') return;
  observer = new MutationObserver((records) => {
    if (records.every((r) => isInRail(r.target))) return; // våra egna kopior
    clearTimeout(timer);
    timer = setTimeout(() => listeners.forEach((fn) => fn()), 300);
  });
  observer.observe(document.body, { subtree: true, childList: true, attributes: true, characterData: true });
}
function subscribe(fn) {
  listeners.add(fn);
  ensureObserver();
  return () => {
    listeners.delete(fn);
    if (!listeners.size && observer) { observer.disconnect(); observer = null; clearTimeout(timer); }
  };
}

function findPage(index) {
  for (const el of document.querySelectorAll(`[data-page="${index}"]`)) {
    if (!isInRail(el)) return el;
  }
  return null;
}

function scrub(root) {
  const all = [root, ...root.querySelectorAll('*')];
  for (const el of all) {
    for (const a of [...el.attributes]) {
      if (a.name === 'id' || a.name.startsWith('data-') || a.name === 'contenteditable' || a.name === 'tabindex') el.removeAttribute(a.name);
    }
  }
  return root;
}

export default function PageClone({ index, width, pageWidthPx, pageHeightPx, onReady }) {
  const box = useRef(null);
  useEffect(() => {
    const draw = () => {
      const host = box.current;
      if (!host) return;
      const src = findPage(index);
      if (!src) { host.replaceChildren(); onReady?.(false); return; }
      const copy = scrub(src.cloneNode(true));
      const w = pageWidthPx || src.offsetWidth || 794;
      copy.style.transform = `scale(${width / w})`;
      copy.style.transformOrigin = 'top left';
      copy.style.boxShadow = 'none';
      copy.style.margin = '0';
      host.replaceChildren(copy);
      onReady?.(true);
    };
    draw();
    return subscribe(draw);
  }, [index, width, pageWidthPx]); // eslint-disable-line react-hooks/exhaustive-deps
  const h = pageHeightPx && pageWidthPx ? Math.round(pageHeightPx * (width / pageWidthPx)) : Math.round(width * 1.414);
  return (
    <div
      ref={box}
      data-page-clone=""
      aria-hidden="true"
      inert=""
      style={{ position: 'absolute', inset: 0, width, height: h, overflow: 'hidden', pointerEvents: 'none' }}
    />
  );
}
