import { clip, cut, makeTable, uniqueName } from './table.mjs';
import { themes } from './slides.mjs';
import { ARTS, SIGNATURES, artPaths, peopleParts } from './art.mjs';
import { periodOf } from './history.mjs';
import { angles, depthParts } from './depth.mjs';
import { ROAD_ROWS, THINGS, readRoad, roadParts, roundUp } from './road.mjs';

// The Builder's project: tables, slides and media. Slide positions are inches on a 13.333 x 7.5 slide.
export const WIDTH = 13.333, HEIGHT = 7.5;
export const FORMAT = 'open-knots-presentation';
export const MAX_IMAGE = 15e6, MAX_VIDEO = 80e6, MAX_MEDIA = 120e6, MAX_PROJECT = 180e6;
export const MAX_CAPTIONS = 300000;
export const CHART_ROWS = 40, SLIDE_ROWS = 12, PEOPLE_ROWS = 12, MAX_SERIES = 3, MAX_ITEMS = 100;
// Arial and Times New Roman have same-width stand-ins on Linux, so lines break in the same places.
export const FONTS = ['Arial', 'Times New Roman'];
export const EFFECTS = { none: 'Plain', glow: 'Glow', outline: 'Outline', box: 'Filled box' };
export const CHARTS = { column: 'Columns', bar: 'Bars', line: 'Line', bridge: 'Start to end', people: 'Dots to count', road: 'Things that move', depth: '3D and 2D', number: 'One figure' };
// How a chart can come in. The first two hold for everything on a slide.
export const BUILDS = { '': 'On the next click', each: 'One at a time, click by click', light: 'First plain, then the highlight' };
export const COLORS = { ink: 'Main', accent: 'Accent', second: 'Second', bg: 'Background' };
export const TEXT_STYLES = {
  Headline: { text: 'Your headline', size: 40, bold: true, w: 11.9, h: 1 },
  'Big number': { text: '000', size: 115, bold: true, color: 'accent', w: 6, h: 2 },
  Quote: { text: '“Add a quotation here.”', size: 32, italic: true, font: 'Times New Roman', w: 9, h: 1.8 },
  Body: { text: 'Add your text here.', size: 22, w: 6, h: 2 },
  Label: { text: 'LABEL', size: 16, bold: true, color: 'accent', effect: 'box', w: 2.4, h: .5, align: 'center' },
};

// Background, accent, second, main. The first four belong to the Builder, the others are shared with Studio.
export const LOOKS = {
  Palm: ['#16382f', '#efcd86', '#eba27c', '#f6f3ea'], Marigold: ['#f7dfa9', '#8a3512', '#23528f', '#2a2014'],
  Lagoon: ['#e2eeee', '#a5401f', '#12616b', '#12292d'], Dawn: ['#faf5ec', '#1f4e8f', '#c2532f', '#1c1b1a'],
  ...Object.fromEntries(Object.entries(themes).map(([name, [bg, , ...rest]]) => [name, [bg, ...rest]])),
};
// Chart colours checked for colour blindness and contrast against each background.
const SERIES = { Palm: ['#5a97e6', '#e07f45', '#ab84d8'], Marigold: ['#2560ad', '#b1431f', '#7d3c98'], Lagoon: ['#2568b4', '#c4512b', '#0c8567'],
  Dawn: ['#2a66b0', '#c8532a', '#108768'], Paper: ['#2a6fc4', '#d1602f', '#1f9478'] };
// One column of figures wears a color of the slide. Several columns need colors that stay apart for everyone.
// What was stands back, and what is now comes forward.
export const chartColors = (colors, data) => data.series.length === 1 ? [colors.second] : data.series.length === 2 && data.series[0].name === 'Before' && data.series[1].name === 'Now' ? [colors.mute, colors.second] : colors.series;
export function palette(theme) {
  const [bg, accent, second, ink] = LOOKS[theme], part = (color, i) => parseInt(color.slice(i, i + 2), 16);
  // Bars around a highlighted one stand back, between the background and the main color.
  const mute = '#' + [1, 3, 5].map(i => Math.round(part(bg, i) * .58 + part(ink, i) * .42).toString(16).padStart(2, '0')).join('');
  return { bg, ink, accent, second, mute, series: SERIES[theme] ?? ['#5b8fe0', '#dc7a45', '#3aa58f'] };
}

// Words in a filled box take the color of the slide, unless the box already has it.
export const onBox = (colors, item) => item.color === 'bg' ? colors.ink : colors.bg;

let last = 0;
export const newId = () => 'i' + (++last).toString(36) + Math.random().toString(36).slice(2, 7);
export function textItem(style, place = {}) {
  return { id: newId(), type: 'text', x: .7, y: .6, font: 'Arial', color: 'ink', effect: 'none', align: 'left',
    bold: false, italic: false, ...TEXT_STYLES[style], ...place };
}
export const artItem = (kind, place, color = 'accent', ground = 'bg') => ({ id: newId(), type: 'art', kind, color, ground, ...place });
export function dataItem(type, table, place = {}) {
  const numeric = table.columns.filter((_, i) => table.rows.some(row => typeof row[i] === 'number'));
  const label = table.columns.find(name => !numeric.includes(name)) ?? table.columns[0];
  const base = { id: newId(), type, table: table.name, x: .7, y: 1.8, w: 11.9, h: 4.9, ...place };
  return type === 'chart' ? { ...base, kind: 'column', title: '', label, values: numeric.filter(name => name !== label).slice(0, 1), ...place } : base;
}

// Membership lines in the order the Church reports them. Losses are typed as plain numbers and stored below zero.
export const MEMBERSHIP = { opening: ['Opening', 'Opening membership'], baptism: ['Baptisms', 'Baptisms', 1],
  former: ['Former members baptized', 'Baptisms of former members', 1], faith: ['Profession of faith', 'Professions of faith', 1],
  in: ['Letters in', 'Letters in (transfers received)', 1], out: ['Letters out', 'Letters out (transfers granted)', -1],
  death: ['Deaths', 'Deaths', -1], dropped: ['Dropped', 'Dropped', -1], missing: ['Missing', 'Missing', -1],
  records: ['Record corrections', 'Record corrections (use a minus sign to take away)', 0],
  closing: ['Closing', 'Closing membership in your report (optional)'] };
const UNEXPLAINED = 'Not explained';
const signed = n => (n > 0 ? '+' : n < 0 ? '-' : '') + show(Math.abs(n));
const flows = Object.entries(MEMBERSHIP).filter(([, line]) => line.length > 2);

// Works out the closing figure. When the report gives another one, the gap gets its own bar instead of being hidden.
export function membership(values) {
  for (const [key, line] of Object.entries(MEMBERSHIP)) {
    const n = values[key] ?? 0;
    if (!Number.isInteger(n) || (key !== 'records' && n < 0)) throw new Error(line[0] + ': type a whole number' + (key === 'records' ? '.' : ' without a minus sign.'));
  }
  if (values.opening == null) throw new Error('Type the opening membership.');
  const change = ([key, line]) => (values[key] ?? 0) * (line[2] || 1), sum = way => flows.filter(([, line]) => line[2] === way).reduce((n, line) => n + change(line), 0);
  const added = sum(1), removed = 0 - sum(-1), records = sum(0), worked = values.opening + added - removed + records;
  const closing = values.closing ?? worked, gap = closing - worked, net = closing - values.opening;
  const rows = [['Opening', values.opening], ...flows.map(line => [line[1][0], change(line)]), [UNEXPLAINED, gap]].filter(([, n], i) => !i || n);
  if (rows.length === 1) throw new Error('Type at least one change.');
  if (rows.some((_, i) => rows.slice(0, i + 1).reduce((n, row) => n + row[1], 0) < 0) || closing < 0) throw new Error('These changes take membership below zero. Check the figures.');
  return { grid: [['Line', 'Members'], ...rows, ['Closing', closing]], gap,
    headline: net ? 'Membership ' + (net > 0 ? 'rose' : 'fell') + ' by ' + show(Math.abs(net)) + ' to ' + show(closing) : 'Membership stayed at ' + show(closing),
    summary: 'Added ' + show(added) + '. Removed ' + show(removed) + '. ' + (records ? 'Record corrections ' + signed(records) + ', which are not people joining or leaving. ' : '') +
      (gap ? signed(gap) + ' is not explained by these figures.' : '') };
}
// The typed values behind a membership table, or null for any other table.
export function membershipValues(table) {
  if (table?.columns.length !== 2 || table.rows[0]?.[0] !== 'Opening' || table.rows.at(-1)[0] !== 'Closing') return null;
  const values = {};
  for (const [name, n] of table.rows) {
    if (name === UNEXPLAINED) continue;
    const found = Object.entries(MEMBERSHIP).find(([, line]) => line[0] === name);
    if (!found || typeof n !== 'number') return null;
    values[found[0]] = n * (found[1][2] || 1);
  }
  // A closing figure that follows from the others is worked out again. Any other one was typed, so it stays.
  if (table.rows.slice(0, -1).reduce((sum, [name, n]) => sum + (name === UNEXPLAINED ? 0 : n), 0) === values.closing) delete values.closing;
  return values;
}

// Steps from the first figure to the last. Small changes on a large total need a scale that does not start at zero, and the title says so.
export function bridge(values) {
  if (values.length < 3 || values.length > 20 || values.includes(null)) return null;
  const tidy = n => Number(n.toPrecision(15)), last = values.length - 1;
  let run = values[0];
  const bars = values.map((v, i) => {
    if (i === 0 || i === last) return { from: 0, to: v, total: true };
    const from = run;
    run = tidy(run + v);
    return { from, to: run };
  });
  const ends = bars.map(bar => bar.to), low = Math.min(...ends), span = Math.max(...ends) - low;
  if (low < 0) return null;
  const unit = 10 ** Math.floor(Math.log10(span || 1));
  return { bars, gap: tidy(values[last] - run), floor: span && low > 2 * span ? Math.max(0, tidy(Math.floor((low - span / 2) / unit) * unit)) : 0,
    marks: values.map((v, i) => bars[i].total ? show(v) : signed(v)) };
}

// What a chart shows, taken from the current table. Null when its table or columns are gone.
export function chartData(project, item) {
  const table = project.tables.find(t => t.name === item.table);
  const label = table?.columns.indexOf(item.label) ?? -1;
  const picked = (item.values ?? []).filter(name => table?.columns.includes(name)).slice(0, ['bridge', 'people', 'number', 'road'].includes(item.kind) ? 1 : MAX_SERIES);
  if (label < 0 || !picked.length || !table.rows.length) return null;
  const rows = table.rows.slice(0, CHART_ROWS);
  const more = table.rows.length > rows.length ? ' (first ' + rows.length + ' of ' + table.rows.length + ' rows)' : '';
  const series = picked.map(name => {
    const at = table.columns.indexOf(name);
    return { name, at, values: rows.map(row => typeof row[at] === 'number' ? row[at] : null) };
  });
  if (item.kind === 'depth' && series.some(s => s.values.some(v => v < 0))) return null;
  const steps = item.kind === 'bridge' ? bridge(series[0].values) : undefined;
  if (steps === null || (steps && more)) return null;
  if (item.kind === 'people' && (table.rows.length > PEOPLE_ROWS || series[0].values.some(v => v !== null && (v < 0 || !Number.isInteger(v))))) return null;
  if (item.kind === 'road' && table.rows.length > ROAD_ROWS) return null;
  // One row can be brought forward. A line or several columns have no single thing to bring forward.
  const labels = rows.map(row => String(row[label] ?? '')), mark = item.mark && series.length === 1 && ['column', 'bar', 'people', 'number', 'road', 'depth'].includes(item.kind) ? labels.indexOf(item.mark) : -1;
  return { table, labelAt: label, labels, mark, series, ...(steps && { bridge: steps }),
    title: (item.title || picked.join(' and ')) + (item.kind === 'number' ? '' : more) + (steps?.floor ? ' (scale starts at ' + show(steps.floor) + ')' : '') +
      (steps?.gap ? ' (last figure is off by ' + show(Math.abs(steps.gap)) + ')' : '') };
}
const written = new Intl.NumberFormat('en', { maximumFractionDigits: 2 }); // Made once: every figure on every slide passes here.
export const show = value => typeof value === 'number' ? written.format(value) : String(value ?? '');
export function slideTable(project, item) {
  const table = project.tables.find(t => t.name === item.table);
  if (!table) return null;
  const rows = table.rows.slice(0, SLIDE_ROWS).map(row => row.map(show));
  if (table.rows.length > rows.length) rows.push(table.columns.map((_, i) => i ? '' : '+ ' + (table.rows.length - rows.length) + ' more rows'));
  return { columns: table.columns, rows, right: table.columns.map((_, i) => table.rows.some(row => typeof row[i] === 'number')) };
}
// Percentages and averages cannot be added up. Only the name of the column tells which it holds.
export const adds = name => !/%|percent|average|mean|rate\b|ratio|\bper\b/i.test(name);
// The one figure a tile shows: the highlighted row, the latest period, the highest of a column of rates, or the total of the whole table.
export function figureOf(data) {
  const { labels, mark, table, series: [{ name, at, values }] } = data;
  if (mark >= 0) return { value: values[mark], note: labels[mark] };
  if (labels.length > 1 && labels.every(periodOf)) return { value: values.at(-1), note: labels.at(-1) };
  const all = table.rows.map(row => row[at]), known = all.filter(v => typeof v === 'number');
  if (!known.length) return { value: null, note: '' };
  if (labels.length === 1) return { value: values[0], note: labels[0] };
  if (!adds(name)) { const top = Math.max(...known); return { value: top, note: 'Highest: ' + show(table.rows[all.indexOf(top)][data.labelAt]) }; }
  return { value: Number(known.reduce((sum, v) => sum + v, 0).toPrecision(15)), note: 'Total of ' + known.length + (known.length < all.length ? ' of ' + all.length : '') + ' rows' };
}
// How far each road goes: a column of goals, one number for all, or the next round number.
export function goalOf(data, item) {
  const { table } = data, numeric = i => i >= 0 && table.rows.some(row => typeof row[i] === 'number');
  const at = item.goal === undefined ? table.columns.findIndex((name, i) => i !== data.series[0].at && /\b(goals?|targets?)\b/i.test(name) && numeric(i)) : table.columns.indexOf(item.goal);
  return at >= 0 ? { column: table.columns[at], goals: table.rows.map(row => row[at]) } : { goals: table.rows.map(() => item.full > 0 ? item.full : roundUp(Math.max(0, ...data.series[0].values))) };
}
const mixed = (a, b, t) => '#' + [1, 3, 5].map(i => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t).toString(16).padStart(2, '0')).join('');
// What a drawing consists of, in inches from its own corner: shapes with a color, and words. The screen, PowerPoint and Excel all draw this list.
export function drawing(project, item) {
  const colors = palette(project.theme);
  if (item.type === 'art') return { paths: artPaths(item).map(p => ({ ...p, color: colors[p.color] })), texts: [] };
  const data = chartData(project, item);
  if (item.kind === 'depth') return depthParts({ rows: data.series.map(s => s.name), columns: data.labels, cells: data.series.map(s => s.values), ...angles(item.turn, item.tilt), w: item.w, h: item.h, title: data.title, mark: data.mark, show, cut: clip,
    colors: { low: mixed(colors.bg, colors.accent, .34), high: colors.accent, line: mixed(colors.bg, colors.ink, .3), shade: mixed(colors.bg, '#000000', .55) } });
  if (item.kind === 'number') {
    const { value, note } = figureOf(data), words = value === null ? 'no figure' : show(value), small = Math.min(18, Math.max(11, item.h * 9)), size = Math.min(200, Math.max(14, Math.min((item.h - small / 28) * 60, item.w * 72 / words.length / .58)));
    const line = (text, y, size, bold, more) => ({ text: clip(text, Math.max(3, Math.floor(item.w * 72 / size / .56))), x: 0, y, w: item.w, size, bold, align: 'left', ...more });
    return { paths: [], texts: [line(data.title, 0, small, true), line(words, small / 58, size, true, { color: colors.accent }), line(note, small / 58 + size / 62, small, false)] };
  }
  if (item.kind === 'road') {
    const picture = item.media && project.media?.[item.media], made = roadParts({ labels: data.labels, values: data.series[0].values, goals: goalOf(data, item).goals, mark: data.mark, title: data.title, road: item.road, thing: item.thing, picture, body: item.body, w: item.w, h: item.h, show, cut: clip });
    return { ...made, paths: made.paths.map(p => ({ ...p, color: colors[p.color] })), pictures: made.pictures.map(p => ({ ...p, media: item.media })) };
  }
  const { rows, name, band, size, each, foot } = peopleParts(data, item.w, item.h), middle = r => r.y + band / 2 - size / 120;
  const paths = [], texts = [{ text: data.title, x: 0, y: .04, w: item.w, size: 18, bold: true, align: 'center' }];
  rows.forEach((r, i) => {
    const on = i === data.mark;
    if (r.d.length) paths.push({ color: data.mark < 0 || on ? colors.accent : colors.mute, d: r.d, row: i });
    texts.push({ text: clip(r.label, Math.max(3, Math.floor(name * 72 / size / .56))), x: 0, y: middle(r), w: name, size, bold: on, align: 'left' },
      { text: r.value === null ? 'no figure' : show(r.value), x: r.end, y: middle(r), w: size * .055, size, bold: on, align: 'left', row: i });
  });
  texts.push({ text: 'Each dot stands for ' + show(each), x: 0, y: foot + .1, w: item.w, size: 12, bold: false, align: 'left' });
  return { paths, texts };
}
export function describe(project, item) {
  if (item.type === 'text') return item.text;
  if (item.type === 'chart') {
    const data = chartData(project, item);
    if (data && item.kind === 'number') { const { value, note } = figureOf(data); return data.title + ': ' + (value === null ? 'no figure' : show(value)) + (note ? '. ' + note : ''); }
    const goals = data && item.kind === 'road' && goalOf(data, item).goals;
    return data ? data.title + '. ' + data.labels.map((label, i) => label + ': ' +
      data.series.map(s => (data.series.length > 1 ? s.name + ' ' : '') + (s.values[i] ?? 'no figure') + (goals && s.values[i] !== null ? typeof goals[i] === 'number' && goals[i] > 0 ? ' of ' + goals[i] : ', no goal' : '')).join(', ')).join('; ') + (data.mark < 0 ? '' : '. Highlighted: ' + data.labels[data.mark]) : 'Chart without data';
  }
  if (item.type === 'art') return ARTS[item.kind];
  if (item.type === 'table') return 'Table: ' + item.table;
  return item.alt || (item.type === 'video' ? 'Video' : 'Picture');
}

export function renameColumn(project, name, from, to) {
  const swap = value => value === from ? to : value;
  return { ...project,
    tables: project.tables.map(t => t.name === name ? { ...t, columns: t.columns.map(swap) } : t),
    slides: project.slides.map(slide => ({ ...slide, items: slide.items.map(item => item.type === 'chart' && item.table === name
      ? { ...item, label: swap(item.label), values: item.values.map(swap), ...(item.goal && { goal: swap(item.goal) }) } : item) })) };
}

// Browsers play WebVTT captions. The older SRT form differs in its heading and its decimal commas.
export function readCaptions(input) {
  const words = input.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').trim();
  if (!/^(\d+:)?\d\d:\d\d[.,]\d{3} +--> +(\d+:)?\d\d:\d\d[.,]\d{3}/m.test(words)) throw new Error('This is not a caption file. Choose a .vtt or .srt file.');
  if (words.length > MAX_CAPTIONS - 10) throw new Error('This caption file is too large.');
  return words.startsWith('WEBVTT') ? words : 'WEBVTT\n\n' + words.split('\n').map(line => line.includes('-->') ? line.replaceAll(',', '.') : line).join('\n');
}

// Columns a chart uses that are gone, or no longer hold numbers, in the new figures.
export function lostColumns(project, name, next) {
  const old = project.tables.find(t => t.name === name), lost = new Set();
  const numbers = (table, column) => { const i = table.columns.indexOf(column); return i >= 0 && table.rows.some(row => typeof row[i] === 'number'); };
  for (const item of project.slides.flatMap(slide => slide.items)) if (item.type === 'chart' && item.table === name) {
    if (!next.columns.includes(item.label)) lost.add(item.label);
    for (const value of [...item.values, ...(item.kind === 'road' && item.goal ? [item.goal] : [])]) if (numbers(old, value) && !numbers(next, value)) lost.add(value);
  }
  return [...lost];
}
// Puts new figures under the same design. Typed words cannot follow the figures, so slides that may now be wrong are marked.
export function replaceTable(project, name, next, renamed = {}) {
  const swap = column => Object.hasOwn(renamed, column) ? renamed[column] : column;
  const slides = project.slides.map(slide => {
    const shown = slide.items.some(item => item.table === name);
    const items = slide.items.map(item => item.type === 'chart' && item.table === name ? { ...item, label: swap(item.label), values: [...new Set(item.values.map(swap))], ...(item.goal && { goal: swap(item.goal) }) } : item);
    const typed = /\d/.test([slide.notes, ...items.map(item => item.type === 'text' ? item.text : item.title ?? '')].join(' '));
    // New figures: what was accepted before is looked at again.
    return { ...slide, items, ...((shown || typed) && { check: true, fine: undefined }) };
  });
  return { ...project, slides, tables: project.tables.map(t => t.name === name ? { ...next, name, ...(t.link && { link: t.link }) } : t) };
}

export function saveProject(project) {
  const used = new Set(project.slides.flatMap(slide => slide.items.map(item => item.media)));
  const media = Object.fromEntries(Object.entries(project.media).filter(([id]) => used.has(id)));
  return JSON.stringify({ format: FORMAT, version: 1, ...project, media });
}

// A project file may come from someone else, so every field is checked and rebuilt.
// A phone writes the place, the date and its own name into a video. This empties those parts of an MP4 and leaves every other byte where it was, because the file points at them.
export function plainVideo(bytes) {
  const out = bytes.slice(), view = new DataView(out.buffer);
  const walk = (from, end) => {
    for (let at = from; at + 8 <= end;) {
      let size = view.getUint32(at), head = 8;
      const kind = String.fromCharCode(...out.subarray(at + 4, at + 8));
      if (size === 1 && at + 16 <= end) { size = Number(view.getBigUint64(at + 8)); head = 16; } else if (size === 0) size = end - at;
      if (size < head || at + size > end) return;
      if (kind === 'moov' || kind === 'trak' || kind === 'mdia') walk(at + head, at + size);
      else if (kind === 'udta' || kind === 'meta' || kind === 'uuid') { out.set([102, 114, 101, 101], at + 4); out.fill(0, at + head, at + size); } // “free” is the name for unused room.
      else if (/^(mvhd|tkhd|mdhd)$/.test(kind) && size >= head + 20) out.fill(0, at + head + 4, at + head + (out[at + head] === 1 ? 20 : 12));
      at += size;
    }
  };
  walk(0, out.length);
  return out;
}

export function openProject(input) {
  const bad = () => { throw new Error('This file is not an Open Knots presentation, or it is damaged.'); };
  let data;
  try { data = JSON.parse(input); } catch { bad(); }
  if (data?.format !== FORMAT || data.version !== 1 || !Array.isArray(data.tables) || !Array.isArray(data.slides) ||
      !data.slides.length || data.slides.length > 200 || data.tables.length > 50 || typeof data.theme !== 'string' || !Object.hasOwn(LOOKS, data.theme)) bad();
  const text = (value, max = 5000) => typeof value === 'string' ? cut(value, max) : '';
  const pick = (value, options, fallback) => Object.hasOwn(options, value) ? value : fallback;
  const size = (value, low, high) => Number.isFinite(value) ? Math.min(high, Math.max(low, value)) : bad();
  const base64 = value => typeof value === 'string' && value.length % 4 === 0 && /^[A-Za-z0-9+/]+={0,2}$/.test(value);
  const media = {};
  for (const [id, m] of Object.entries(data.media ?? {})) {
    if (!/^i[a-z0-9]{1,20}$/.test(id) || !['image/png', 'image/jpeg', 'image/gif', 'video/mp4'].includes(m?.type) || !base64(m.data)) bad();
    media[id] = { name: text(m.name, 200), type: m.type, data: m.data, w: size(m.w, 1, 1e5), h: size(m.h, 1, 1e5),
      ...(base64(m.poster) ? { poster: m.poster } : {}) };
  }
  const tables = [];
  for (const t of data.tables) {
    if (!Array.isArray(t?.columns) || !t.columns.length || !Array.isArray(t.rows) || !t.rows.every(row => Array.isArray(row) && row.every(v => v === null || ['string', 'number'].includes(typeof v)))) bad();
    const table = makeTable('', [t.columns, ...t.rows], true);
    tables.push({ ...table, name: uniqueName(text(t.name), tables.map(x => x.name), 'Table', 31), ...(/^i[a-z0-9]{1,20}$/.test(t.link) && { link: t.link }) });
  }
  const slides = data.slides.map(slide => {
    if (!Array.isArray(slide?.items) || slide.items.length > MAX_ITEMS) bad();
    return { notes: text(slide.notes), ...(slide.check === true && { check: true }), ...(Array.isArray(slide.fine) && { fine: slide.fine.slice(-60).filter(x => typeof x === 'string' && /^[a-z0-9]{2,16}$/.test(x)) }), items: slide.items.map(item => {
      const base = { id: newId(), type: item?.type, x: size(item?.x, -WIDTH, WIDTH), y: size(item.y, -HEIGHT, HEIGHT),
        w: size(item.w, .02, WIDTH * 2), h: size(item.h, .02, HEIGHT * 2),
        ...(Number.isInteger(item?.step) && item.step > 0 && item.step <= MAX_ITEMS && { step: item.step, ...(item.type === 'chart' && item.build && Object.hasOwn(BUILDS, item.build) && { build: item.build }) }) };
      if (item.type === 'text') return { ...base, text: text(item.text), size: size(item.size, 8, 200), bold: item.bold === true,
        italic: item.italic === true, font: FONTS.includes(item.font) ? item.font : FONTS[0], color: pick(item.color, COLORS, 'ink'),
        effect: pick(item.effect, EFFECTS, 'none'), align: ['left', 'center', 'right'].includes(item.align) ? item.align : 'left' };
      if (item.type === 'chart') return { ...base, table: text(item.table), kind: pick(item.kind, CHARTS, 'column'), title: text(item.title, 200),
        label: text(item.label), ...(item.mark && { mark: text(item.mark) }), values: Array.isArray(item.values) ? item.values.slice(0, MAX_SERIES).map(v => text(v)) : [],
        ...(item.road !== undefined && { road: readRoad(item.road) }), ...(Object.hasOwn(THINGS, item.thing) && { thing: item.thing }), ...(item.kind === 'depth' && Number.isFinite(item.turn) && Number.isFinite(item.tilt) && angles(item.turn, item.tilt)), ...(typeof item.goal === 'string' && { goal: text(item.goal) }), ...(Number.isFinite(item.full) && item.full > 0 && { full: item.full }),
        ...(Object.hasOwn(media, item.media) && media[item.media].type.startsWith('image') && { media: item.media }) };
      if (item.type === 'table') return { ...base, table: text(item.table) };
      if (item.type === 'art' && Object.hasOwn(ARTS, item.kind)) return { ...base, kind: item.kind, color: pick(item.color, COLORS, 'accent'), ground: pick(item.ground, COLORS, 'bg') };
      if ((item.type === 'image' || item.type === 'video') && Object.hasOwn(media, item.media) &&
          media[item.media].type.startsWith(item.type)) return { ...base, media: item.media, alt: text(item.alt, 500),
        ...(typeof item.captions === 'string' && item.captions.startsWith('WEBVTT') && { captions: item.captions.slice(0, MAX_CAPTIONS) }) };
      return bad();
    }) };
  });
  return { title: text(data.title, 80), theme: data.theme, look: SIGNATURES.includes(data.look) ? data.look : SIGNATURES[0], ...(data.motion === 'still' && { motion: 'still' }), tables, slides, media };
}
