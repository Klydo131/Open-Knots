// Tables for the Builder. Every operation returns a new table and leaves its input alone.
// A table is { name, columns: [unique text], rows: [[number | text | null]] }.
export const MAX_ROWS = 5000, MAX_COLUMNS = 50, MAX_CELL = 32000;

// Turns "1,234" into 1234. Codes such as 007, very long digits, dates and percentages stay as written.
export function cellValue(raw) {
  if (raw === null || raw === undefined) return null;
  if (typeof raw === 'number') return Number.isFinite(raw) ? raw : null;
  const s = String(raw).trim();
  if (s === '') return null;
  if (/^'[=+\-@]/.test(s)) return s.slice(1); // The mark our own CSV puts before text that looks like a formula.
  if (/^-?(0|[1-9]\d*|[1-9]\d{0,2}(,\d{3})+)(\.\d+)?$/.test(s) && s.replace(/\D/g, '').length <= 15) return Number(s.replaceAll(',', ''));
  return s;
}

// Cuts long text without leaving half an emoji, which would damage an Office file.
// A name that is too long ends with a sign that says so.
export const clip = (text, max) => text.length > max ? cut(text, Math.max(1, max - 1)).trimEnd() + '…' : text;
export const cut = (value, max) => value.slice(0, max).replace(/[\uD800-\uDBFF]$/, '');
export function uniqueName(wanted, taken, fallback, max = 255) {
  const base = cut(String(wanted ?? '').replace(/\s+/g, ' ').trim(), max) || fallback;
  const used = new Set(taken.map(name => name.toLowerCase()));
  let name = base;
  for (let n = 2; used.has(name.toLowerCase()); n++) name = cut(base, max - String(n).length - 1) + ' ' + n;
  return name;
}

// Empty lines are dropped, except from a saved table ("exact"), where they are rows someone added on purpose.
// Power BI and many reports put a title or a note above the headings: rows with one filled cell over a wider table. Gives the row where the table begins.
export function headingRow(grid) {
  const lines = grid.slice(0, 20).map(line => line.map(cellValue).filter(value => value !== null)), filled = lines.map(line => line.length), at = filled.findIndex(n => n > 1);
  return at > 0 && lines[at].every(value => typeof value === 'string') && filled[at + 1] > 1 && filled[at] >= Math.max(...filled) / 2 ? at : 0;
}
export function makeTable(name, grid, exact = false) {
  const kept = exact ? grid : grid.filter(line => line.some(value => cellValue(value) !== null)), lines = kept.map(line => line.map(cellValue));
  if (!lines.length) throw new Error('There is no data in that table.');
  const width = lines.reduce((most, line) => Math.max(most, line.findLastIndex(value => value !== null) + 1), 0);
  if (width > MAX_COLUMNS) throw new Error('A table can have up to ' + MAX_COLUMNS + ' columns.');
  if (lines.length - 1 > MAX_ROWS) throw new Error('A table can have up to ' + MAX_ROWS + ' rows.');
  if (lines.some(line => line.some(value => String(value ?? '').length > MAX_CELL))) throw new Error('One cell holds too much text.');
  const columns = [];
  for (let i = 0; i < width; i++) columns.push(uniqueName(kept[0][i], columns, 'Column ' + (i + 1)));
  return { name, columns, rows: lines.slice(1).map(line => columns.map((_, i) => line[i] ?? null)) };
}

// A column written as 25%, ₱1,200 or +12 holds figures. The sign moves into the column's name, so 25% is 25 and never 0.25.
// One value that does not fit leaves the whole column as it was written, because half a column would give a wrong chart.
export function figured(table) {
  const columns = [...table.columns], rows = table.rows.map(row => [...row]);
  columns.forEach((name, i) => {
    const seen = rows.map(row => row[i]).filter(value => value !== null);
    if (!seen.some(value => typeof value === 'string')) return;
    const signs = new Set(), read = seen.map(value => {
      const [, minus = '', mark = '', sign = '', figure, percent = ''] = /^([-−]?)(?:(₱|PHP|\$|€|£)\s?)?([+\-−]?)(\d[\d,]*(?:\.\d+)?)\s?(%?)$/i.exec(String(value)) ?? [];
      const number = figure && !(minus && sign) && !(mark && percent) ? cellValue(figure) : null;
      // A long number after a plus is a telephone number.
      if (typeof number !== 'number' || (sign === '+' && figure.replace(/\D/g, '').length > 9)) return null;
      if (mark || percent || number) signs.add(/^php$/i.test(mark) ? '₱' : mark || percent);
      return minus || /[-−]/.test(sign) ? -number : number;
    });
    if (read.includes(null) || signs.size > 1) return;
    const sign = [...signs][0];
    if (sign && !name.includes(sign)) columns[i] = uniqueName(name + ' (' + sign + ')', columns.toSpliced(i, 1), name);
    let at = 0;
    for (const row of rows) if (row[i] !== null) row[i] = read[at++];
  });
  return { ...table, columns, rows };
}

// Reads text copied from a spreadsheet (tabs) or a CSV file (commas or semicolons), with quoted cells.
export function parseDelimited(input) {
  const text = input.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
  const first = text.replace(/(^|[\t\n,;])"(?:[^"]|"")*"/g, '$1').split('\n', 1)[0];
  const mark = first.includes('\t') ? '\t' : first.split(';').length > first.split(',').length ? ';' : ',';
  // One copied column of formatted figures, such as 1,234, looks like a CSV but its commas only group digits.
  const grouped = text.split('\n').filter(line => line.includes(','));
  if (mark === ',' && grouped.length && grouped.every(line => typeof cellValue(line) === 'number')) return text.split('\n').map(line => [line]);
  const grid = [[]];
  let cell = '', quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c !== '"') cell += c;
      else if (text[i + 1] === '"') { cell += '"'; i++; }
      else quoted = false;
    } else if (c === '"' && cell === '') quoted = true;
    else if (c === mark || c === '\n') {
      grid.at(-1).push(cell);
      cell = '';
      if (c === '\n') grid.push([]);
    } else cell += c;
  }
  if (quoted) throw new Error('A quoted cell is never closed. Check the quotation marks.');
  grid.at(-1).push(cell);
  return grid;
}

// Text that a spreadsheet would run as a formula gets a leading apostrophe.
const FORMULA = /^\s*[=+\-@]|^\t/;
export function toCsv(table) {
  const field = value => {
    let s = String(value ?? '');
    if (typeof value === 'string' && FORMULA.test(s)) s = "'" + s;
    return /[",;\t\r\n]/.test(s) ? '"' + s.replaceAll('"', '""') + '"' : s;
  };
  return '\uFEFF' + [table.columns, ...table.rows].map(line => line.map(field).join(',')).join('\r\n') + '\r\n';
}

// The two forms a spreadsheet or slide app looks for when someone pastes.
export function toClipboard(table) {
  const safe = value => typeof value === 'string' && FORMULA.test(value) ? "'" + value : String(value ?? '');
  const html = value => safe(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('\n', '<br>');
  const lines = [table.columns, ...table.rows];
  return { text: lines.map(line => line.map(value => safe(value).replace(/[\t\r\n]+/g, ' ')).join('\t')).join('\n'),
    html: '<table>' + lines.map((line, r) => '<tr>' + line.map(value => r ? '<td>' + html(value) + '</td>' : '<th>' + html(value) + '</th>').join('') + '</tr>').join('') + '</table>' };
}

const column = (table, name) => {
  const i = table.columns.indexOf(name);
  if (i < 0) throw new Error('Choose a column first.');
  return i;
};

// Numbers come before text, and empty cells always go last.
export function sortRows(table, name, descending = false) {
  const i = column(table, name), sign = descending ? -1 : 1;
  return { ...table, rows: [...table.rows].sort((x, y) => {
    const a = x[i], b = y[i];
    if (a === null || b === null) return (a === null) - (b === null);
    if (typeof a !== typeof b) return typeof a === 'number' ? -1 : 1;
    return sign * (typeof a === 'number' ? a - b : a.localeCompare(b, 'en', { numeric: true }));
  }) };
}

export const FILTERS = { is: 'is', not: 'is not', contains: 'contains', over: 'is more than', under: 'is less than' };
export function filterRows(table, name, test, wanted) {
  const i = column(table, name), target = cellValue(wanted);
  const same = value => String(value ?? '').toLowerCase() === String(target ?? '').toLowerCase();
  if ((test === 'over' || test === 'under') && typeof target !== 'number') throw new Error('Type a number to compare with.');
  const keep = {
    is: same, not: value => !same(value),
    contains: value => String(value ?? '').toLowerCase().includes(String(target ?? '').toLowerCase()),
    over: value => typeof value === 'number' && value > target,
    under: value => typeof value === 'number' && value < target,
  }[test];
  return { ...table, rows: table.rows.filter(line => keep(line[i])) };
}

export const TOTALS = { sum: 'Total', average: 'Average', count: 'Number of rows' };
export function groupRows(table, by, how, of) {
  const i = column(table, by), j = how === 'count' ? -1 : column(table, of);
  const groups = new Map();
  for (const line of table.rows) {
    if (!groups.has(line[i])) groups.set(line[i], []);
    groups.get(line[i]).push(line);
  }
  const rows = [...groups].map(([key, lines]) => {
    if (how === 'count') return [key, lines.length];
    const values = lines.map(line => line[j]).filter(value => typeof value === 'number');
    const sum = Number(values.reduce((a, b) => a + b, 0).toPrecision(15));
    return [key, !values.length ? null : how === 'sum' ? sum : Math.round(sum / values.length * 100) / 100];
  });
  return { ...table, columns: [by, uniqueName(how === 'count' ? TOTALS.count : TOTALS[how] + ' ' + of, [by], 'Value')], rows };
}

// Cells a total has to leave out, because they hold words where a number belongs.
export const notNumbers = (table, name) => table.rows.filter(line => typeof line[column(table, name)] === 'string').length;

// One row per figure: the shape Power BI and pivot tables expect.
export function columnsToRows(table, keep) {
  const k = column(table, keep);
  const others = table.columns.map((_, i) => i).filter(i => i !== k);
  if (!others.length) throw new Error('This needs at least two columns.');
  if (table.rows.length * others.length > MAX_ROWS) throw new Error('That would make more than ' + MAX_ROWS + ' rows.');
  return { ...table, columns: [keep, uniqueName('Measure', [keep], 'Measure'), uniqueName('Value', [keep], 'Value')],
    rows: table.rows.flatMap(line => others.map(i => [line[k], table.columns[i], line[i]])) };
}

export function move(list, from, to) {
  const next = [...list];
  if (to >= 0 && to < next.length) next.splice(to, 0, ...next.splice(from, 1));
  return next;
}
