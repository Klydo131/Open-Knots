// Reads the words on each slide against the figures behind them. People remember the title of a chart more often than the chart
// (Kong, Liu and Karahalios, CHI 2019), so a wrong title is the worst mistake a slide can make.
// Plain rules, no guessing and nothing sent anywhere. A rule that cannot say why it speaks stays silent.
import { chartData, palette, adds, show, textItem, CHART_ROWS, SLIDE_ROWS } from './project.mjs';
import { fairOfData, usualOfData, headlines, isSample, settled, sizeFor, tall } from './layouts.mjs';
import { personColumns } from './private.mjs';
import { periodOf } from './history.mjs';

export const LEVELS = { wrong: 'Looks wrong', look: 'Look again', better: 'Could be better' };
export const SMALLEST = 14, MANY = 60;
export const plain = text => String(text ?? '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[’‘]/g, "'");
const near = (a, b, room = 1e-9) => Math.abs(a - b) <= room + Math.abs(b) * 1e-12;
const NUMBER = /(?<![\p{L}\p{N}_.,:/#-])((?:[₱$€£]|[Pp][Hh][Pp]|P)\s?)?(\d{1,3}(?:,\d{3})+(?:\.\d+)?|\d+(?:\.\d+)?)(\s?%| percent\b| per cent\b| ?(?:million|thousand)\b|[kKmM]\b)?(?![\p{L}\p{N}_:/]|[.,-]\d)/gu;
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const MONTH = '(?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\\.?';
const DATED = new RegExp(`\\b${MONTH}\\s+(?:3[01]|[12]?\\d)(?:\\s*[-–]\\s*\\d{1,2})?(?!\\d| na\\b)|\\b\\d{1,2}(?:\\s*[-–]\\s*\\d{1,2})?\\s+(?:of\\s+)?${MONTH}(?![a-z])`, 'gi');
// Things that hold a number but are not a figure: a telephone, a verse, a time, a date, a page, a year of age.
const NOT_FIGURES = [/\(\d{2,3}\)\s?\d{3,4}[\s-]?\d{4}(?!\d)/g, /\b(?:every|each|per)\s(?:₱|PHP|P)?\s?1(?:0|,0)00?0?\b/gi, /(?<!\d)(?:\+\d{1,3}[\s-]?)?0?\d{2,4}[\s-]\d{3}[\s-]\d{4}(?!\d)|(?<![\d.,])0\d{3,}/g, /(?<!\p{L})(?:[1-3]\s)?\p{L}+\s\d+:\d+(?:\s*[-–,]\s*\d+)*/gu, /\b\d{1,2}:\d{2}\b/g, DATED, /\b(?:slide|page|psalms?|chapter|verse|article|section|room|no\.|number|phase|part|step|week|day|quarter|age|aged|ages)\s+\d+\b/gi];
const ABOUT = /\b(about|around|roughly|nearly|almost|some|over|more than|under|less than|at least|below|above|beyond|up to|crossed|passed|past|halos|mga|higit|mahigit)\s*$/;

const TURN = { first: 1, second: 2, third: 3, fourth: 4, last: 4, '1st': 1, '2nd': 2, '3rd': 3, '4th': 4, unang: 1, ikalawang: 2, ikatlong: 3, 'ikaapat na': 4 };
const QUARTER = /\b(first|second|third|fourth|last|1st|2nd|3rd|4th|unang|ikalawang|ikatlong|ikaapat na) quarter(?:,| of| ng)? ((?:19|20)\d\d)\b/g;
// "The first quarter of 2026" and "Q1 2026" are the row 2026 Q1.
// A month is written with a capital, so that the word "may" is not one. "May 12" is a day.
const SHORT = new RegExp('\\b(?:' + MONTHS.map(name => name.slice(0, 3)).join('|') + ')t?\\.?(?= (?:19|20)\\d\\d)', 'g');
export const read = sentence => plain(sentence.replace(SHORT, name => MONTHS.find(x => x.startsWith(name.slice(0, 3)))).replace(new RegExp('\\b(' + MONTHS.join('|') + ')\\b(?! \\d{1,2}(?!\\d))', 'g'), name => name + ' month' + String(MONTHS.indexOf(name) + 1).padStart(2, '0'))).replace(/\bq([1-4])(?:,| of| ng)? ?((?:19|20)\d\d)\b/g, '$2 q$1').replace(QUARTER, (_, n, year) => year + ' q' + TURN[n]);
export const sentences = text => String(text ?? '').split(/\n+|(?<=[.!?])(?<!\b(?:Mt|St|Sta|Sto|Dr|Ptr|Pr|Mr|Mrs|Ms|Bro|Sis|Rev|Eld|No)\.)\s+(?=[\p{Lu}\d“"])/u).map(x => x.trim()).filter(Boolean);
export function figuresIn(sentence) {
  let text = sentence;
  for (const rule of NOT_FIGURES) text = text.replace(rule, found => ' '.repeat(found.length));
  return [...text.matchAll(NUMBER)].flatMap(m => {
    const unit = (m[3] ?? '').trim().toLowerCase(), raw = m[2], n = Number(raw.replaceAll(',', '')), places = raw.split('.')[1]?.length ?? 0, percent = /^(%|per)/.test(unit);
    const times = /^(m|million)$/.test(unit) ? 1e6 : /^(k|thousand)$/.test(unit) ? 1e3 : 1;
    // A bare year is a date, not a count.
    if (!m[1] && !unit && !raw.includes(',') && !places && n >= 1800 && n <= 2100) return [];
    return [{ raw, value: n * times, percent, unit: times, step: times / 10 ** places, about: ABOUT.exec(plain(text.slice(0, m.index)))?.[1], at: m.index + m[0].indexOf(raw) }];
  });
}

// Every figure that a table can prove, with the words that say where it stands.
// What needs two columns is in "across": kept here, the largest table would fill the memory of the browser.
export function provenBy(table) {
  const { columns, rows } = table, cells = [], sums = [], worked = [], shares = [], nameOf = row => String(row[0] ?? '');
  const numeric = columns.flatMap((name, c) => rows.some(row => typeof row[c] === 'number') ? [c] : []);
  for (const c of numeric) {
    const known = rows.flatMap((row, r) => typeof row[c] === 'number' ? [[row[c], r]] : []), total = known.reduce((sum, [v]) => sum + v, 0), name = columns[c];
    for (const [v, r] of known) cells.push({ value: v, row: r, column: c, where: c ? nameOf(rows[r]) + ', ' + name : name });
    if (known.length > 1) {
      // Half a year, or any run of periods.
      if (adds(name) && rows.length <= 24 && rows.every(row => periodOf(row[0]))) for (let i = 0; i < known.length; i++) for (let j = i + 1, sum = known[i][0]; j < known.length; j++) worked.push({ value: sum += known[j][0], loose: true });
      if (adds(name)) sums.push({ value: total, column: c, where: name + ' in total' });
      worked.push({ value: total / known.length, loose: true });
      // Every pair in a short table. In a long one only neighbors, the two ends and the leaders, or any small figure would find a pair.
      const order = [...known].sort((a, b) => b[0] - a[0]), pairs = known.length <= 12 ? known.flatMap((a, i) => known.slice(i + 1).map(b => [a, b])) : [...known.slice(1).map((b, i) => [known[i], b]), [known[0], known.at(-1)], [order[0], order[1]], [order[0], order.at(-1)]];
      for (const [[a, i], [b, j]] of pairs) worked.push({ value: Math.abs(a - b), rows: [i, j] });
      // Growth from one period to the next, or one church compared with another.
      for (const [[a, i], [b, j]] of pairs) for (const [from, to] of [[a, b], [b, a]]) if (from) shares.push({ value: Math.abs(to - from) / Math.abs(from) * 100, rows: [i, j] });
      if (total && adds(name)) for (const [v, r] of known) shares.push({ value: v / total * 100, rows: [r] });
      for (let n = 1; n < known.length; n++) worked.push({ value: n, loose: true });
    }
  }
  worked.push({ value: rows.length, loose: true });
  // Figures written inside a word, such as a goal in the name of a column, are on the slide's side.
  for (const word of [...columns, ...rows.flat().filter(v => typeof v === 'string')]) for (const f of figuresIn(word)) worked.push({ value: f.value });
  return { cells, sums, worked, shares };
}
export const holds = (figure, value) => {
  if (near(figure.value, value, figure.step === 1 ? .5 : figure.step / 2)) return figure.step !== 1 || Number.isInteger(value) || Math.round(value) === figure.value || Math.floor(value) === figure.value;
  if (!figure.about || !value) return false;
  const way = /over|more|least|higit|crossed|pass|past/.test(figure.about) ? 1 : /nearly|almost|under|less|up to|halos/.test(figure.about) ? -1 : 0, gap = (value - figure.value) / figure.value;
  return Math.abs(gap) <= .1 && (!way || Math.sign(gap) === way);
};
// "Hope and Grace together welcomed 204."
const together = (figure, table, text) => { const who = named(text, table.rows.map(row => String(row[0] ?? ''))); return who.length > 1 && table.columns.some((name, c) => c && adds(name) && holds(figure, table.rows.reduce((sum, row) => sum + (who.includes(String(row[0])) && typeof row[c] === 'number' ? row[c] : 0), 0))); };
// Only the numbers, in order, so that a figure is found without reading them all.
const sorted = list => Float64Array.from(list, x => x.value).sort();
const inside = (figure, list) => {
  const [low, high] = reach(figure); let a = 0, b = list.length;
  while (a < b) { const m = a + b >> 1; if (list[m] < low) a = m + 1; else b = m; }
  for (; a < list.length && list[a] <= high; a++) if (holds(figure, list[a])) return true;
  return false;
};
// A little wider than "holds", which decides.
const reach = figure => { const room = figure.step + figure.value * (figure.about ? .11 : 1e-9); return [figure.value - room, figure.value + room]; };
// Two columns of one row, or of all rows together: a share ("shares"), a sum or a difference ("worked"), a rate ("rates").
// Every column is compared with every other one for each figure, and nothing is kept but the totals. "only" says which rows count.
const pairs = new WeakMap();
function pairsOf(table) {
  if (pairs.has(table)) return pairs.get(table);
  const { columns, rows } = table, numeric = columns.flatMap((_, c) => rows.some(row => typeof row[c] === 'number') ? [c] : []), n = numeric.length, grid = new Float64Array(rows.length * n).fill(NaN), totals = new Float64Array(n * n);
  rows.forEach((row, r) => { for (let i = 0; i < n; i++) if (typeof row[numeric[i]] === 'number') { grid[r * n + i] = row[numeric[i]]; for (let j = 0; j < n; j++) if (i !== j && typeof row[numeric[j]] === 'number') totals[i * n + j] += row[numeric[i]]; } });
  const made = { n, grid, totals, goal: numeric.map(c => /goal|target|last|before|previous|\d/i.test(columns[c])) };
  pairs.set(table, made);
  return made;
}
// An empty cell is NaN and a share of nothing is NaN or endless, so neither is ever between low and high.
export function across(figure, table, what, only) {
  const { n, grid, totals, goal } = pairsOf(table), [low, high] = reach(figure), fits = v => v >= low && v <= high && holds(figure, v);
  const row = r => {
    const end = r * n + n;
    for (let i = r * n; i < end; i++) {
      const a = grid[i];
      if (what === 'worked') { for (let j = i + 1; j < end; j++) { const b = grid[j], sum = a + b, gap = a > b ? a - b : b - a; if (sum >= low && sum <= high && fits(sum) || gap >= low && gap <= high && fits(gap)) return true; } continue; }
      const times = what === 'shares' ? 100 : 1;
      for (let j = r * n; j < end; j++) if (i !== j) { const b = grid[j], part = a / b * times; if (part >= low && part <= high && fits(part) || times === 100 && goal[j - r * n] && fits(Math.abs(a - b) / Math.abs(b) * 100)) return true; }
    }
    return false;
  };
  if (only) return only.some(row);
  for (let r = 0; r < table.rows.length; r++) if (row(r)) return true;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (i !== j) {
    const a = totals[i * n + j], b = totals[j * n + i];
    if (what === 'worked' ? fits(Math.abs(a - b)) || fits(a + b) : what === 'rates' ? fits(a / b) : fits(a / b * 100) || goal[j] && fits(Math.abs(a - b) / Math.abs(b) * 100)) return true;
  }
  return false;
}
const values = new WeakMap(), proofs = new WeakMap(), proven = table => proofs.get(table) ?? proofs.set(table, provenBy(table)).get(table);
function valuesOf(table) {
  if (!values.has(table)) { const { cells, sums, worked, shares } = proofs.get(table) ?? provenBy(table); values.set(table, { cells: sorted(cells), single: sorted([...cells, ...sums, ...worked]), shares: sorted(shares) }); }
  return values.get(table);
}
const provenIn = (figure, table, each) => { const { cells, single, shares } = valuesOf(table); return figure.percent ? inside(figure, shares) || cells.some(v => holds(figure, v) || holds(figure, v * 100)) || across(figure, table, 'shares')
  : inside(figure, single) || across(figure, table, 'worked') || each && across(figure, table, 'rates'); };
// One wrong, missing, extra or swapped digit: 134 for 143.
export function slip(a, b) {
  const x = String(a), y = String(b);
  if (x === y || Math.max(x.length, y.length) < 2 || Math.abs(x.length - y.length) > 1) return false;
  if (x.length !== y.length) { const [short, long] = x.length < y.length ? [x, y] : [y, x]; return short.length > 1 && [...long].some((_, i) => long.slice(0, i) + long.slice(i + 1) === short); }
  const off = [...x].flatMap((c, i) => c === y[i] ? [] : [i]);
  return off.length === 1 && x.length > 2 || off.length === 2 && off[1] === off[0] + 1 && x[off[0]] === y[off[1]] && x[off[1]] === y[off[0]];
}

export const NOT = /\b(not|no|never|without|isn't|aren't|wasn't|didn't|hindi|if|would|could|should|may(?! month| \d| mga)|might|goals?|targets?|pray\w*|plans?|hope to|want|let us|let's)\b|\?/;
export const PLAN = /\b(vision|plans?|goals?|targets?|prayers?|needs|next steps?|what we will do|plano)\b/;
export const HIGH = /\b(highest|largest|biggest|greatest|busiest|leads|tops|the most|best(?= (?:quarter|year|month|week))|nanguna|nangunguna|than (?:in |on )?any|than all others|pinakamataas|pinakamarami(?:ng)?|pinakamalaki(?:ng)?)\b/, LOW = /\b(lowest|smallest|the fewest|the least|pinakamababa|pinakamaliit|pinakakaunti(?:ng)?)\b/;
// "The highest hill" is not about a column. What follows has to be a column, people, or the end of the thought.
const ABOUT_FIGURES = /^(?:$|[.,;:!]| (?:in|with|at|of|for|on|this|last|by|again|number|total|count|figure|score|share|average|attendance|people|quarter|year|month|week|members|visitors|guests|baptisms|growth)\b)/, LEADER = new RegExp(HIGH.source + '|' + LOW.source);
const COMPARED = /\b(then|jumped|dipped|dropped|from|more|less|fewer|ahead|behind|than|short|left|need|needs|gap|grew|rose|fell|gained|lost|up|down|by|and|both|together|total|average|remaining|difference|added|increase|decrease|kulang|dagdag)\b/;
export const HEDGE = /\b(second(?! quarter)|third(?! quarter)|among|one of|most of|at most|at least|except|after|than(?! (?:in |on )?(?:any|all other))|next to|since|yet|so far|ever)\b/;
export const UP = /\b(rose|risen|grew|grown|increased|climbed|went up|goes up|is up|are up|up by|up from|tumaas|dumami|lumago)\b/, DOWN = /\b(fell|fallen|dropped|declined|decreased|shrank|went down|goes down|is down|are down|down by|down from|bumaba|kumaunti)\b/;
const plainNames = new Map();
const quick = name => { let n = plainNames.get(name); if (n === undefined) { if (plainNames.size > 20000) plainNames.clear(); plainNames.set(name, n = (/q[1-4]|quarter|^[a-z]{3,9}\.? \d{4}$/i.test(name) && periodOf(name)?.toLowerCase() || plain(name).trim()).replace(/^(?:19|20)\d\d-(\d\d)$/, 'month$1')); } return n; };
const has = (text, name) => { const n = quick(name); return n.length > 1 && text.includes(n) && new RegExp('(?<![\\p{L}\\p{N}])' + n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?![\\p{L}\\p{N}])', 'u').test(text); };
// "Hope" inside "New Hope" is not a second church.
export const named = (text, names) => { const found = [...new Set(names.filter(name => has(text, name)))]; return found.filter(a => !found.some(b => quick(b) !== quick(a) && quick(b).includes(quick(a)) && !has(text.replaceAll(quick(b), ' '), a))); };

// "Our goal is 500" is a plan. "Hope reached 60% of its goal" is a claim, when the table has the goals and the name.
export const planned = (text, tables) => NOT.test(tables.some(t => t.columns.some(name => /\b(goal|target)s?\b/i.test(name)) && t.rows.some(row => has(text, String(row[0] ?? '')))) ? text.replace(/\b(goal|target)s?\b/g, '') : text);
export const leads = (text, table) => { const word = LEADER.exec(text), rest = word && text.slice(word.index + word[0].length); return Boolean(word) && (/leads|tops|nang|than/.test(word[0]) || ABOUT_FIGURES.test(rest) || table.columns.some(name => plain(name).split(/\s+/).some(w => rest.startsWith(' ' + w)))); };
export function againstTable(sentence, table, drawn = []) {
  const text = read(sentence), labels = table.rows.map(row => String(row[0] ?? '')), numeric = table.columns.flatMap((name, c) => c && table.rows.some(row => typeof row[c] === 'number') ? [c] : []);
  if (NOT.test(text) || !numeric.length || typeof table.rows[0]?.[0] === 'number' && !periodOf(table.rows[0][0])) return null;
  const spoken = numeric.filter(c => has(text, table.columns[c])), columns = spoken.length ? spoken : [...numeric].sort((a, b) => drawn.includes(table.columns[b]) - drawn.includes(table.columns[a])), who = named(text, labels), at = c => table.rows.map(row => row[c]);
  const high = HIGH.test(text), low = LOW.test(text), up = UP.test(text), down = DOWN.test(text);
  const fits = leads(text, table);
  if (high !== low && fits && !HEDGE.test(text) && who.length === 1 && labels.indexOf(who[0]) === labels.lastIndexOf(who[0])) {
    const r = labels.indexOf(who[0]), best = c => { const known = at(c).filter(v => typeof v === 'number'); return high ? Math.max(...known) : Math.min(...known); };
    if (columns.every(c => typeof table.rows[r][c] === 'number' && table.rows[r][c] !== best(c))) {
      const c = columns[0], top = best(c), leader = labels[at(c).indexOf(top)];
      return { kind: 'leader', say: `${who[0]} is not the ${high ? 'highest' : 'lowest'}${columns.length > 1 ? '. In ' + table.columns[c] : ' in ' + table.columns[c] + '.'}${columns.length > 1 ? ',' : ''} ${leader} has ${show(top)} and ${who[0]} has ${show(table.rows[r][c])}.` };
    }
  }
  if (up !== down && labels.length > 1 && labels.every(periodOf)) {
    const span = who.length === 2 ? who.map(x => labels.indexOf(x)).sort((a, b) => a - b) : null;
    const agrees = c => { const v = at(c), known = v.filter(x => typeof x === 'number'), here = labels.indexOf(who[0]); if (known.length < 2) return true;
      const steps = span ? [v[span[1]] - v[span[0]]] : who.length ? /\b(since|from)\b/.test(text) ? [known.at(-1) - v[here]] : [v[here] - v[here - 1], ...(/\b(over|than|on|versus|vs|compared|against)\b/.test(text) ? [known.at(-1) - v[here]] : []), ...(here === v.length - 1 ? [v[here] - known[0]] : [])] : [known.at(-1) - known[0], known.at(-1) - known.at(-2)]; if (/\b(every|each) (year|quarter|month|week)\b|\bbawat (taon|buwan)\b/.test(text)) return known.slice(1).every((x, i) => up ? x > known[i] : x < known[i]);
      const sure = steps.filter(step => !Number.isNaN(step)); return !sure.length || sure.some(step => up ? step > 0 : step < 0); };
    if (!columns.some(agrees)) {
      const c = columns[0], v = at(c), one = who.length === 1 && labels.indexOf(who[0]), broken = v.findIndex((x, i) => i && typeof x === 'number' && typeof v[i - 1] === 'number' && (up ? x <= v[i - 1] : x >= v[i - 1])), every = /\b(every|each) (year|quarter|month|week)\b|\bbawat (taon|buwan)\b/.test(text);
      const [i, j] = every ? [broken - 1, broken] : span ?? (one > 0 && !/\b(since|from)\b/.test(text) ? [one - 1, one] : null) ?? [v.findIndex(x => typeof x === 'number'), v.findLastIndex(x => typeof x === 'number')];
      return { kind: 'direction', say: `The words say it went ${up ? 'up' : 'down'}. ${table.columns[c]} went from ${show(v[i])} in ${labels[i]} to ${show(v[j])} in ${labels[j]}.` };
    }
  }
  return null;
}

const light = hex => { const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255).map(v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * r + .7152 * g + .0722 * b; };
export const contrast = (a, b) => { const [low, high] = [light(a), light(b)].sort((x, y) => x - y); return (high + .05) / (low + .05); };

// "It is right" is kept as a short mark. The words themselves would stay in the file after the table is gone.
function mark(text) {
  let a = 5381, b = 52711;
  for (const c of text) { const n = c.codePointAt(0); a = a * 33 ^ n; b = b * 31 ^ n; a >>>= 0; b >>>= 0; }
  return a.toString(36) + b.toString(36);
}
// All findings of one slide. "key" stays the same until the words change, so that "It is right" is remembered.
export function proofSlide(project, slide) {
  const found = [], colors = palette(project.theme), add = (level, item, kind, say, more) => { const key = mark(kind + '|' + say); if (!slide.fine?.includes(key) && !found.some(x => x.key === key)) found.push({ level, item: item?.id, kind, say, key, ...more }); };
  const shown = slide.items.filter(x => x.type === 'chart' || x.type === 'table'), tables = [...new Set(shown.map(x => project.tables.find(t => t.name === x.table)).filter(Boolean))], texts = slide.items.filter(x => x.type === 'text' && x.text.trim() && !isSample(x)), titles = shown.flatMap(x => x.title?.trim() ? [{ id: x.id, type: 'title', text: x.title }] : []);
  const others = project.tables.filter(t => !tables.includes(t));
  for (const item of [...texts, ...titles]) {
    for (const sentence of sentences(item.text)) {
      const text = read(sentence), figures = figuresIn(sentence);
      for (const figure of figures) {
        if (tables.some(t => provenIn(figure, t, /\b(per|each|every|average|bawat)\b/.test(text)))) {
          // The figure is in the table, but in the row of another church.
          if (figure.about || planned(text, tables) || tables.length !== 1) continue;
          const { cells, sums, worked, shares } = proven(tables[0]), rows = tables[0].rows, who = named(text, rows.map(row => String(row[0] ?? '')));
          if (who.length > 1 && /\b(together|combined|pinagsama)\b/.test(text) && !figure.percent && figures.length === 1 && !together(figure, tables[0], text)) { add('look', item, 'together', `${who.join(' and ')} together do not make ${figure.raw} in any column. How was it worked out?`); continue; }
          if (who.length !== 1 || figures.length !== 1 && (COMPARED.test(text) || HIGH.test(text) || LOW.test(text))) continue;
          const mine = rows.flatMap((row, r) => String(row[0]) === who[0] ? [r] : []), same = cells.filter(x => holds(figure, x.value));
          if (figure.percent) { if (!same.length && !shares.some(x => holds(figure, x.value) && x.rows?.some(r => mine.includes(r)) && (x.rows.length === 1 || periodOf(who[0]))) && !across(figure, tables[0], 'shares', mine)) add('look', item, 'percent', `${figure.raw}% does not follow from the figures of ${who[0]}. How was it worked out?`); continue; }
          if (!same.length && COMPARED.test(text) && figures.length === 1 && !sums.some(x => holds(figure, x.value)) && !worked.some(x => holds(figure, x.value) && (x.loose && !(figure.value > rows.length && mine.length) || x.rows?.some(r => mine.includes(r)))) && !across(figure, tables[0], 'worked', mine)) { add('look', item, 'gap', `${figure.raw} does not follow from the figures of ${who[0]}. How was it worked out?`); continue; }
          if (!same.length && !COMPARED.test(text) && !sums.some(x => holds(figure, x.value))) {
            const meant = mine.length === 1 && cells.find(x => x.row === mine[0] && slip(figure.value, x.value));
            if (meant) add('look', item, 'slip', `The slide says ${figure.raw}. ${who[0]} has ${show(meant.value)} in ${tables[0].columns[meant.column]}. Is one of them a typing mistake?`, { fix: change(item, sentence, figure, meant.value) });
            continue;
          }
          // "It dipped in the third quarter, then jumped to 1.5 million" speaks of two periods and names one.
          if (!same.length || figure.value < 5 || periodOf(who[0]) && COMPARED.test(text) || same.some(x => mine.includes(x.row)) || sums.some(x => holds(figure, x.value)) || worked.some(x => holds(figure, x.value) && (x.loose || !x.rows || x.rows.some(r => mine.includes(r)))) || across(figure, tables[0], 'worked', mine)) continue;
          const own = rows[mine[0]][same[0].column];
          if (typeof own === 'number') add(figures.length > 1 ? 'look' : 'wrong', item, 'row', `${figure.raw} belongs to ${String(rows[same[0].row][0])}. ${who[0]} has ${show(own)} in ${tables[0].columns[same[0].column]}.`, { fix: change(item, sentence, figure, own) });
          continue;
        }
        if (!project.tables.length || figure.value <= 12 && !figure.percent && figure.step === 1 || /below|above|beyond/.test(figure.about) || planned(text, tables) || PLAN.test(plain(item.text).split('\n')[0]) || others.some(t => provenIn(figure, t, /\b(per|each|every|average|bawat)\b/.test(text))) || tables.some(t => together(figure, t, text))) continue;
        const away = x => Math.abs(x.value - figure.value); let close = null;
        if (!figure.percent && figure.step === 1) for (const t of tables) for (const list of [proven(t).cells, proven(t).sums]) for (const x of list) if ((!close || away(x) < away(close)) && slip(figure.value, x.value)) close = x;
        if (close) add('wrong', item, 'slip', `The slide says ${figure.raw}. The table says ${show(close.value)} (${close.where}).`, { fix: change(item, sentence, figure, close.value) });
        else if (tables.length) add('look', item, 'unknown', `${figure.raw}${figure.percent ? '%' : ''} cannot be found or worked out from your tables. Where does it come from?`);
      }
      for (const table of tables) { const wrong = againstTable(sentence, table, shown.flatMap(x => x.table === table.name ? x.values ?? [] : [])); if (wrong) add('wrong', item, wrong.kind, wrong.say); }
    }
    if (item.type === 'title') continue;
    const ground = slide.items.slice(0, slide.items.indexOf(item)).findLast(x => x.type !== 'text' && x.x <= item.x + item.w / 2 && x.x + x.w >= item.x + item.w / 2 && x.y <= item.y + item.h / 2 && x.y + x.h >= item.y + item.h / 2);
    if (item.size < SMALLEST) add('look', item, 'small', `“${item.text.trim().slice(0, 40)}” is written at ${item.size} points. People at the back need ${SMALLEST} or more.`, { fix: { say: `Use ${SMALLEST + 2} points`, item: item.id, size: SMALLEST + 2 } });
    // Only a plain ground has one color to compare with.
    if ((!ground || ground.type === 'art' && ground.kind === 'block') && item.effect !== 'box' && item.effect !== 'outline') {
      const back = ground ? colors[ground.color] : colors.bg, enough = item.size >= 24 || item.bold && item.size >= 19 ? 3 : 4.5;
      if (contrast(colors[item.color], back) < enough) { const best = Object.keys({ ink: 1, bg: 1, accent: 1 }).sort((a, b) => contrast(colors[b], back) - contrast(colors[a], back))[0]; add('look', item, 'faint', `“${item.text.trim().slice(0, 40)}” is hard to read on its background.`, { fix: { say: 'Use a clear color', item: item.id, color: best } }); }
    }
  }
  for (const item of slide.items) {
    if (item.type === 'image' && !item.alt?.trim()) add('look', item, 'alt', 'A picture has no description for people who cannot see it.');
    if (item.type === 'video' && !item.captions) add('look', item, 'captions', 'A video has no captions for people who cannot hear it.');
    if (item.type !== 'chart' && item.type !== 'table') continue;
    const table = project.tables.find(t => t.name === item.table);
    if (!table) { add('wrong', item, 'gone', `The table “${item.table}” is not here any more.`); continue; }
    const seen = item.type === 'table' ? table.columns.map((_, i) => i) : [table.columns.indexOf(item.label)], people = personColumns(table).filter(x => seen.includes(x.i) && (x.sure || x.why === 'the heading'));
    if (people.length) add('wrong', item, 'people', `“${table.columns[people[0].i]}” can point to a person. Show totals to the public, not names.`);
    const limit = item.type === 'table' ? SLIDE_ROWS : CHART_ROWS;
    if (table.rows.length > limit) add('look', item, 'cut', `Only the first ${limit} of ${table.rows.length} rows of ${table.name} are shown.`);
  }
  const chart = slide.items.find(x => x.type === 'chart' && x.kind !== 'number'), title = [...texts].sort((a, b) => b.size - a.size)[0];
  if (chart) {
    const line = headlines(chartData(project, chart))[0];
    if (line && !title) add('better', chart, 'title', 'This slide has no headline. A full sentence is remembered better than a topic.', { fix: { say: `Write “${line}”`, headline: line } });
    else if (line && title.text.trim().split(/\s+/).length <= 3 && !/\d/.test(title.text)) add('better', title, 'title', `“${title.text.trim()}” names a topic. A full sentence is remembered better.`, { fix: { say: `Write “${line}”`, item: title.id, text: line } });
  }
  // "It rose" can be true and still be nothing but chance.
  const fair = chart && usualOfData(chartData(project, chart));
  if (fair?.verdict === 'usual') {
    // Growth over many years is another matter. This is about one step: from the period before, or from a year ago.
    const rows = tables.find(t => t.name === chart.table)?.rows.map(row => String(row[0] ?? '')) ?? [], newest = rows[fair.at] ?? '', steps = [newest, rows[fair.at - 1], rows[fair.at - fair.around]];
    const claim = texts.find(item => sentences(item.text).some(s => { const said = read(s); return (UP.test(said) || DOWN.test(said)) && !planned(said, tables) && !/\b(usual|chance)\b/.test(said) && named(said, [newest]).length && named(said, rows).every(name => steps.includes(name)); }));
    if (claim) add('better', claim, 'chance', `The words are right, but ${newest} is ${fair.words[0].toLowerCase() + fair.words.slice(1)} Say so if people will decide something from it.`, { fix: { say: `Write “${fair.line}”`, item: claim.id, text: fair.line } });
  }
  // "Hope is highest" can be true only because Hope is large, and a small church can lead or trail by chance.
  const sizes = chart && fairOfData(chartData(project, chart));
  if (sizes) for (const item of texts) for (const sentence of sentences(item.text)) {
    const text = read(sentence), who = named(text, sizes.map(x => x.name)), one = who.length === 1 && sizes.find(x => x.name === who[0]), high = HIGH.test(text);
    if (!one || one.verdict !== 'fits' || high === LOW.test(text) || NOT.test(text) || planned(text, tables) || /\b(size|per|for every|expected)\b/.test(text) || !(sizes[high ? 0 : sizes.length - 1] === one)) continue;
    add('better', item, 'size', `The words are right, but ${one.name} has ${show(one.value)} with ${show(one.size)} members, and that fits its size. Say so if people will compare.`, { fix: sentences(item.text).length === 1 ? { say: `Write “${one.line}”`, item: item.id, text: one.line } : undefined });
  }
  const count = texts.reduce((sum, x) => sum + x.text.trim().split(/\s+/).length, 0);
  if (count > MANY) add('better', title, 'long', `${count} words on one slide. People cannot read and listen at the same time: move some to the presenter notes.`);
  return found;
}
const change = (item, sentence, figure, value) => { const start = item.text.indexOf(sentence); return start < 0 ? undefined : { say: 'Change to ' + show(value), item: item.id, [item.type === 'title' ? 'title' : 'text']: item.text.slice(0, start + figure.at) + show(value) + item.text.slice(start + figure.at + figure.raw.length) }; };
const RANK = Object.keys(LEVELS);
// A slide that did not change is not read again.
const known = new WeakMap();
function once(project, slide) {
  const last = known.get(slide);
  if (last?.tables === project.tables && last.theme === project.theme) return last.found;
  const found = proofSlide(project, slide);
  known.set(slide, { tables: project.tables, theme: project.theme, found });
  return found;
}
export function proof(project) {
  return project.slides.flatMap((slide, i) => once(project, slide).map(x => ({ ...x, slide: i }))).sort((a, b) => RANK.indexOf(a.level) - RANK.indexOf(b.level) || a.slide - b.slide);
}
// The words, size or color of one thing changed, and nothing else. Longer words are made to fit where they stand.
export function mended(slide, { say, item, headline, ...next }) {
  if (headline) return { ...slide, items: [...slide.items, settled(slide.items, { ...textItem('Headline', { text: headline }), size: 32 })] };
  return { ...slide, items: slide.items.map(x => { if (x.id !== item) return x; const made = { ...x, ...next }; if (made.type !== 'text' || next.color) return made; made.h = Math.max(made.h, tall(made.text, made.size, made.w, made.bold)); return next.text ? { ...x, ...next, size: sizeFor(slide.items, { ...x, ...next }) } : made; }) };
}
