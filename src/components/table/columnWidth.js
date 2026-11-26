// Förvald bredd för en kolumn som ännu inte har någon (kort
// tbl-select-no-layout-shift). Mäts EN gång när kolumnen först syns och
// sparas sedan, så att bredden står still medan man skriver.
//
// Samma mått som dubbelklick på kanten (autoFitColumn), men utan att läsa
// DOM:en: rubriken i versaler + glyf och meny, cellerna med luft, inom ett tak
// så att en lång beskrivning inte äter hela tabellen.

// Mätt i DOM:en 2026-11-26: cellerna 12 px systemtypsnitt med 12 px luft på
// var sida; rubriken JetBrains Mono 14 px, 0,7 px teckenavstånd, typglyf
// framför och ⋯-meny efter.
const CELL_FONT = '400 12px ui-sans-serif, system-ui, sans-serif';
const HEAD_FONT = '500 14px "JetBrains Mono", ui-monospace, monospace';
const MIN = 80;
const MAX = 280;
const IMAGE_W = 120;

let ctx = null;
function textWidth(font, text) {
  if (ctx === null) {
    try { ctx = document.createElement('canvas').getContext('2d') || false; } catch { ctx = false; }
  }
  if (!ctx) return String(text).length * 7.2; // utan canvas (tester): ungefärlig teckenbredd
  ctx.font = font;
  return ctx.measureText(String(text)).width;
}

export function defaultColumnWidth(header, rows, ci) {
  const type = header?.type || 'text';
  if (type === 'image' || type === 'image-library') return IMAGE_W;
  const name = String(header?.name || '');
  let w = textWidth(HEAD_FONT, name) + name.length * 0.7 + 76;
  for (const r of rows || []) {
    const v = r?.cells?.[ci];
    if (v != null && v !== '') w = Math.max(w, textWidth(CELL_FONT, v) + 34);
  }
  return Math.round(Math.min(Math.max(w, MIN), MAX));
}
