import { describe, it, expect } from 'vitest';
import { withFitPageOpenAction } from '../../src/lib/pdfInitialView.js';

// En minimal PDF i samma form som Chrome/Skia skriver: klassisk xref-tabell,
// katalog med nästlad dict, sidträd med Kids.
function minimalPdf() {
  const objs = [
    '1 0 obj\n<</Producer (Skia/PDF)>>\nendobj\n',
    '2 0 obj\n<</Type /Page\n/Parent 3 0 R\n/MediaBox [0 0 595 842]>>\nendobj\n',
    '3 0 obj\n<</Type /Pages\n/Count 1\n/Kids [2 0 R]>>\nendobj\n',
    '4 0 obj\n<</Type /Catalog\n/Pages 3 0 R\n/MarkInfo <</Type /MarkInfo\n/Marked true>>\n/Lang (en)>>\nendobj\n',
  ];
  let s = '%PDF-1.4\n';
  const offsets = [];
  for (const o of objs) { offsets.push(s.length); s += o; }
  const xrefAt = s.length;
  s += `xref\n0 5\n0000000000 65535 f \n${offsets.map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('')}`;
  s += `trailer\n<</Size 5\n/Root 4 0 R\n/Info 1 0 R>>\nstartxref\n${xrefAt}\n%%EOF`;
  return new TextEncoder().encode(s);
}

const text = (b) => new TextDecoder('latin1').decode(b);

describe('withFitPageOpenAction', () => {
  it('lägger startvyn "hela sidan" på första sidan, utan att röra originalet', () => {
    const src = minimalPdf();
    const out = withFitPageOpenAction(src);
    const s = text(out);
    expect(s.startsWith(text(src))).toBe(true);
    expect(s).toMatch(/4 0 obj\n<<\/OpenAction \[2 0 R \/Fit\]\n\/Type \/Catalog/);
    expect(s).toMatch(/\/MarkInfo <<\/Type \/MarkInfo\n\/Marked true>>\n\/Lang \(en\)>>\nendobj/);
  });

  it('skriver en giltig inkrementell uppdatering: /Prev och offset pekar rätt', () => {
    const src = minimalPdf();
    const s = text(withFitPageOpenAction(src));
    const oldStart = Number(text(src).match(/startxref\n(\d+)/)[1]);
    const startxref = Number(s.match(/startxref\n(\d+)\n%%EOF\n$/)[1]);
    expect(s.slice(startxref, startxref + 4)).toBe('xref');
    expect(s).toContain(`/Prev ${oldStart}>>`);
    expect(s).toContain('/Info 1 0 R');
    const objOffset = Number(s.slice(startxref).match(/4 1\n(\d{10}) 00000 n/)[1]);
    expect(s.slice(objOffset, objOffset + 8)).toBe('4 0 obj\n');
  });

  it('är idempotent: en fil som redan har en startvy lämnas orörd', () => {
    const once = withFitPageOpenAction(minimalPdf());
    const twice = withFitPageOpenAction(once);
    expect(twice.length).toBe(once.length);
  });

  it('ger tillbaka originalet för det den inte känner igen', () => {
    const junk = new TextEncoder().encode('%PDF-1.5\nno trailer here');
    expect(withFitPageOpenAction(junk)).toBe(junk);
  });
});
