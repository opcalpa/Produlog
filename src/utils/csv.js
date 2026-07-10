// Svensk/nordisk Excel exporterar semikolonseparerad CSV (locale-standard),
// och TSV förekommer från copy-paste. Detektera avgränsaren ur headerraden
// (utanför citattecken); komma vinner vid lika så gamla komma-filer beter
// sig exakt som förut.
function detectDelimiter(line) {
  const counts = { ',': 0, ';': 0, '\t': 0 };
  let inQuotes = false;
  for (const ch of line) {
    if (ch === '"') inQuotes = !inQuotes;
    else if (!inQuotes && ch in counts) counts[ch] += 1;
  }
  return [',', ';', '\t'].reduce((best, d) => (counts[d] > counts[best] ? d : best), ',');
}

export function parseCSV(text) {
  const raw = String(text ?? '').replace(/^\uFEFF/, '');
  if (!raw.trim()) return { headers: [], rows: [] };

  // Avgränsaren detekteras ur första LOGISKA raden (fram till första
  // radbrytningen utanför citattecken).
  let firstLineEnd = raw.length;
  {
    let inQ = false;
    for (let i = 0; i < raw.length; i++) {
      const ch = raw[i];
      if (ch === '"') inQ = !inQ;
      else if (!inQ && (ch === '\n' || ch === '\r')) { firstLineEnd = i; break; }
    }
  }
  const delim = detectDelimiter(raw.slice(0, firstLineEnd));

  // RFC 4180-tokenisering över HELA texten i ett svep — radbrytningar INUTI
  // citerade fält är fältinnehåll, inte radslut. Den gamla split-per-rad-
  // varianten gjorde spökrader av Excels Alt+Enter-fält (cowork R4 fynd 2).
  const records = [];
  let cells = [];
  let current = '';
  let inQuotes = false;
  const pushCell = () => { cells.push(current); current = ''; };
  const pushRecord = () => {
    pushCell();
    // Hoppa över helt tomma rader (paritet med gamla `l.trim()`-filtret).
    if (cells.length > 1 || cells[0].trim() !== '') records.push(cells);
    cells = [];
  };
  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i];
    if (inQuotes) {
      if (ch === '"' && raw[i + 1] === '"') {
        current += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else if (ch === '\r' && raw[i + 1] === '\n') {
        current += '\n';
        i++;
      } else {
        current += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === delim) {
      pushCell();
    } else if (ch === '\n') {
      pushRecord();
    } else if (ch === '\r') {
      if (raw[i + 1] === '\n') i++;
      pushRecord();
    } else {
      current += ch;
    }
  }
  if (current !== '' || cells.length > 0) pushRecord();

  if (records.length === 0) return { headers: [], rows: [] };

  let nextId = 1;
  const headers = records[0].map((name) => ({
    id: String(nextId++),
    name: name.trim(),
    type: 'text',
  }));

  const rows = records.slice(1).map((rec) => {
    const cells = [...rec];
    while (cells.length < headers.length) cells.push('');
    return { id: String(nextId++), cells: cells.slice(0, headers.length) };
  });

  return { headers, rows };
}

export function generateCSV(headers, rows) {
  const escape = (val) => {
    const s = String(val ?? '');
    if (s.includes(',') || s.includes('"') || s.includes('\n')) {
      return `"${s.replace(/"/g, '""')}"`;
    }
    return s;
  };

  const headerLine = headers.map((h) => escape(h.name)).join(',');
  const dataLines = rows.map((r) => r.cells.map(escape).join(','));
  return [headerLine, ...dataLines].join('\n');
}
