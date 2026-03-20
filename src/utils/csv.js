export function parseCSV(text) {
  const lines = text.split(/\r?\n/).filter((l) => l.trim());
  if (lines.length === 0) return { headers: [], rows: [] };

  const parse = (line) => {
    const cells = [];
    let current = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (inQuotes) {
        if (ch === '"' && line[i + 1] === '"') {
          current += '"';
          i++;
        } else if (ch === '"') {
          inQuotes = false;
        } else {
          current += ch;
        }
      } else {
        if (ch === '"') {
          inQuotes = true;
        } else if (ch === ',') {
          cells.push(current);
          current = '';
        } else {
          current += ch;
        }
      }
    }
    cells.push(current);
    return cells;
  };

  const headerCells = parse(lines[0]);
  let nextId = 1;
  const headers = headerCells.map((name) => ({
    id: String(nextId++),
    name: name.trim(),
    type: 'text',
  }));

  const rows = lines.slice(1).map((line) => {
    const cells = parse(line);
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
