// En katalog öppnas med hela första sidan synlig (Calle 2026-11-05).
//
// Chrome skriver PDF:en utan startvy, så mottagarens läsare väljer själv, och
// i ett brett fönster blir det ofta sidbredd: bara översta tredjedelen av en
// stående A4 syns. InDesign-kataloger exporteras med "Initial view: Fit page";
// det här är samma sak, /OpenAction [första sidan /Fit] i dokumentkatalogen.
//
// Förlustfritt: inget i filen skrivs om. Vi lägger en inkrementell uppdatering
// SIST i filen (en ny version av katalogobjektet + en xref-sektion med /Prev),
// precis som en PDF-redigerare gör när den sparar en ändring. Allt vi inte
// känner igen (xref-strömmar, redan satt startvy, trasig struktur) ger tillbaka
// originalet orört. Ren funktion, inga beroenden: körs i Pages Functions
// (render-pdf) och i Node (befintliga filer, enhetstest).

function toBinaryString(bytes) {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) {
    s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  }
  return s;
}

function fromBinaryString(s) {
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i) & 0xff;
  return out;
}

// Slutet på en dict som börjar vid `start` (pekar på "<<"), med nästlade dicts.
function dictEnd(s, start) {
  let depth = 0;
  for (let i = start; i < s.length - 1; i++) {
    if (s[i] === '<' && s[i + 1] === '<') { depth++; i++; continue; }
    if (s[i] === '>' && s[i + 1] === '>') { depth--; i++; if (depth === 0) return i + 1; }
  }
  return -1;
}

function objectDict(s, num) {
  const re = new RegExp(`(?:^|[\\r\\n])${num} 0 obj\\s*<<`, 'g');
  let m;
  let last = null;
  // Senaste definitionen vinner (en fil kan redan ha inkrementella uppdateringar).
  while ((m = re.exec(s))) last = m;
  if (!last) return null;
  const start = last.index + last[0].length - 2;
  const end = dictEnd(s, start);
  return end < 0 ? null : s.slice(start, end);
}

export function withFitPageOpenAction(input) {
  const bytes = input instanceof Uint8Array ? input : new Uint8Array(input);
  try {
    const s = toBinaryString(bytes);
    const tail = s.slice(-2048);
    const trailerAt = tail.lastIndexOf('trailer');
    const sxAt = tail.lastIndexOf('startxref');
    if (trailerAt < 0 || sxAt < 0 || sxAt < trailerAt) return bytes;

    const trailer = tail.slice(trailerAt, sxAt);
    const root = trailer.match(/\/Root\s+(\d+)\s+0\s+R/);
    const size = trailer.match(/\/Size\s+(\d+)/);
    const info = trailer.match(/\/Info\s+(\d+\s+\d+\s+R)/);
    const prev = tail.slice(sxAt).match(/startxref\s+(\d+)/);
    if (!root || !size || !prev) return bytes;

    const catalog = objectDict(s, root[1]);
    if (!catalog || /\/OpenAction\b/.test(catalog)) return bytes;
    const pagesRef = catalog.match(/\/Pages\s+(\d+)\s+0\s+R/);
    if (!pagesRef) return bytes;
    const pages = objectDict(s, pagesRef[1]);
    const firstKid = pages && pages.match(/\/Kids\s*\[\s*(\d+)\s+0\s+R/);
    if (!firstKid) return bytes;

    const newCatalog = `<</OpenAction [${firstKid[1]} 0 R /Fit]\n${catalog.slice(2)}`;
    const lead = s.endsWith('\n') ? '' : '\n';
    const objOffset = s.length + lead.length;
    const obj = `${root[1]} 0 obj\n${newCatalog}\nendobj\n`;
    const xrefOffset = objOffset + obj.length;
    const xref =
      'xref\n0 1\n0000000000 65535 f \n' +
      `${root[1]} 1\n${String(objOffset).padStart(10, '0')} 00000 n \n` +
      `trailer\n<</Size ${size[1]}\n/Root ${root[1]} 0 R${info ? `\n/Info ${info[1]}` : ''}\n/Prev ${prev[1]}>>\n` +
      `startxref\n${xrefOffset}\n%%EOF\n`;

    const patch = fromBinaryString(lead + obj + xref);
    const out = new Uint8Array(bytes.length + patch.length);
    out.set(bytes, 0);
    out.set(patch, bytes.length);
    return out;
  } catch {
    return bytes;
  }
}
