import { makeTable, uniqueName } from './table.mjs';
import { themes } from './slides.mjs';

// The Builder's project: tables, slides and media. Slide positions are inches on a 13.333 x 7.5 slide.
export const WIDTH = 13.333, HEIGHT = 7.5;
export const FORMAT = 'open-knots-presentation';
export const MAX_IMAGE = 15e6, MAX_VIDEO = 80e6, MAX_MEDIA = 120e6, MAX_PROJECT = 180e6;
export const CHART_ROWS = 40, SLIDE_ROWS = 12, MAX_SERIES = 3;
// Arial and Times New Roman have same-width stand-ins on Linux, so lines break in the same places.
export const FONTS = ['Arial', 'Times New Roman'];
export const EFFECTS = { none: 'Plain', glow: 'Glow', outline: 'Outline', box: 'Filled box' };
export const CHARTS = { column: 'Columns', bar: 'Bars', line: 'Line' };
export const COLORS = { ink: 'Main', accent: 'Accent', second: 'Second' };
export const TEXT_STYLES = {
  Headline: { text: 'Your headline', size: 40, bold: true, w: 11.9, h: 1 },
  'Big number': { text: '243', size: 115, bold: true, color: 'accent', effect: 'glow', w: 6, h: 2 },
  Quote: { text: '“Add a quotation here.”', size: 32, italic: true, font: 'Times New Roman', w: 9, h: 1.8 },
  Body: { text: 'Add your text here.', size: 22, w: 6, h: 2 },
  Label: { text: 'LABEL', size: 16, bold: true, color: 'accent', effect: 'box', w: 2.4, h: .5, align: 'center' },
};

// Chart colours checked for colour blindness and contrast against each background.
export function palette(theme) {
  const [bg, , accent, second, ink] = themes[theme];
  return { bg, ink, accent, second, series: theme === 'Paper' ? ['#257de0', '#f47230', '#00b894'] : ['#338ced', '#e76624', '#00a888'] };
}

let last = 0;
export const newId = () => 'i' + (++last).toString(36) + Math.random().toString(36).slice(2, 7);
export function textItem(style, place = {}) {
  return { id: newId(), type: 'text', x: .7, y: .6, font: 'Arial', color: 'ink', effect: 'none', align: 'left',
    bold: false, italic: false, ...TEXT_STYLES[style], ...place };
}
export function dataItem(type, table, place = {}) {
  const numeric = table.columns.filter((_, i) => table.rows.some(row => typeof row[i] === 'number'));
  const label = table.columns.find(name => !numeric.includes(name)) ?? table.columns[0];
  const base = { id: newId(), type, table: table.name, x: .7, y: 1.8, w: 11.9, h: 4.9, ...place };
  return type === 'chart' ? { ...base, kind: 'column', title: '', label, values: numeric.filter(name => name !== label).slice(0, 1) } : base;
}

// Starting points for a new slide. A layout that needs figures is offered only when there is a table.
export const LAYOUTS = {
  Title: () => [textItem('Headline', { text: 'Presentation title', size: 60, y: 2.5, h: 1.3 }), textItem('Body', { text: 'Church, date or speaker', y: 4, w: 11.9, h: .8, color: 'accent' })],
  Statement: () => [textItem('Headline', { text: 'One clear idea your audience should remember.', size: 54, y: 2.2, h: 3, align: 'center' })],
  'Big number': () => [textItem('Label', { text: 'WHAT WE COUNTED', y: 1.5, w: 3.4 }), textItem('Big number', { text: '000', y: 2.2, w: 11.9 }), textItem('Body', { text: 'Say in one line what this number means.', y: 4.7, w: 11.9, h: 1, size: 28 })],
  Quote: () => [textItem('Quote', { text: '“Add a quotation here.”', x: 1.6, y: 2.3, w: 10.1, h: 2.2, size: 44, align: 'center' }), textItem('Body', { text: 'Name of the speaker', x: 1.6, y: 5, w: 10.1, h: .6, align: 'center', color: 'accent' })],
  Chart: table => table && [textItem('Headline', { text: 'What the chart shows' }), dataItem('chart', table)],
  'Words and chart': table => table && [textItem('Headline', { text: 'What changed' }), textItem('Body', { text: 'Explain the change in one or two sentences.', y: 2.2, w: 4.2, h: 3.5, size: 24 }), dataItem('chart', table, { x: 5.4, w: 7.2 })],
  Blank: () => [],
};

export function sampleProject() {
  const table = makeTable('Sample attendance', [['Church', 'Sabbath School', 'Worship service'],
    ['Hope', 64, 118], ['Grace', 41, 86], ['Riverside', 77, 143], ['Hillview', 35, 62]]);
  return { title: 'Sample presentation', theme: 'Aurora', tables: [table], media: {}, slides: [
    { notes: '', items: [textItem('Label', { text: 'FICTIONAL DATA', y: 1.8 }),
      textItem('Headline', { text: 'A story worth sharing', size: 60, y: 2.6, h: 1.3, effect: 'glow' }),
      textItem('Body', { text: 'Replace this sample with your own words, pictures and figures.', y: 4.2, w: 10, h: 1 })] },
    { notes: '', items: [textItem('Headline', { text: 'Riverside welcomes the most people' }),
      { ...dataItem('chart', table), values: ['Sabbath School', 'Worship service'] }] },
  ] };
}

// What a chart shows, taken from the current table. Null when its table or columns are gone.
export function chartData(project, item) {
  const table = project.tables.find(t => t.name === item.table);
  const label = table?.columns.indexOf(item.label) ?? -1;
  const picked = (item.values ?? []).filter(name => table?.columns.includes(name));
  if (label < 0 || !picked.length || !table.rows.length) return null;
  const rows = table.rows.slice(0, CHART_ROWS);
  const more = table.rows.length > rows.length ? ' (first ' + rows.length + ' of ' + table.rows.length + ' rows)' : '';
  const series = picked.map(name => {
    const at = table.columns.indexOf(name);
    return { name, at, values: rows.map(row => typeof row[at] === 'number' ? row[at] : null) };
  });
  return { table, labelAt: label, labels: rows.map(row => String(row[label] ?? '')), series,
    title: (item.title || picked.join(' and ')) + more };
}
export const show = value => typeof value === 'number' ? value.toLocaleString('en', { maximumFractionDigits: 2 }) : String(value ?? '');
export function slideTable(project, item) {
  const table = project.tables.find(t => t.name === item.table);
  if (!table) return null;
  const rows = table.rows.slice(0, SLIDE_ROWS).map(row => row.map(show));
  if (table.rows.length > rows.length) rows.push(table.columns.map((_, i) => i ? '' : '+ ' + (table.rows.length - rows.length) + ' more rows'));
  return { columns: table.columns, rows, right: table.columns.map((_, i) => table.rows.some(row => typeof row[i] === 'number')) };
}
export function describe(project, item) {
  if (item.type === 'text') return item.text;
  if (item.type === 'chart') {
    const data = chartData(project, item);
    return data ? data.title + '. ' + data.labels.map((label, i) => label + ': ' +
      data.series.map(s => (data.series.length > 1 ? s.name + ' ' : '') + (s.values[i] ?? 'no figure')).join(', ')).join('; ') : 'Chart without data';
  }
  if (item.type === 'table') return 'Table: ' + item.table;
  return item.alt || (item.type === 'video' ? 'Video' : 'Picture');
}

export function renameColumn(project, name, from, to) {
  const swap = value => value === from ? to : value;
  return { ...project,
    tables: project.tables.map(t => t.name === name ? { ...t, columns: t.columns.map(swap) } : t),
    slides: project.slides.map(slide => ({ ...slide, items: slide.items.map(item => item.type === 'chart' && item.table === name
      ? { ...item, label: swap(item.label), values: item.values.map(swap) } : item) })) };
}

export function saveProject(project) {
  const used = new Set(project.slides.flatMap(slide => slide.items.map(item => item.media)));
  const media = Object.fromEntries(Object.entries(project.media).filter(([id]) => used.has(id)));
  return JSON.stringify({ format: FORMAT, version: 1, ...project, media });
}

// A project file may come from someone else, so every field is checked and rebuilt.
export function openProject(input) {
  const bad = () => { throw new Error('This file is not an Open Knots presentation, or it is damaged.'); };
  let data;
  try { data = JSON.parse(input); } catch { bad(); }
  if (data?.format !== FORMAT || data.version !== 1 || !Array.isArray(data.tables) || !Array.isArray(data.slides) ||
      !data.slides.length || data.slides.length > 200 || data.tables.length > 50 || typeof data.theme !== 'string' || !Object.hasOwn(themes, data.theme)) bad();
  const text = (value, max = 5000) => typeof value === 'string' ? value.slice(0, max) : '';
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
    if (!Array.isArray(t?.columns) || !t.columns.length || !Array.isArray(t.rows) || !t.rows.every(Array.isArray)) bad();
    const table = makeTable('', [t.columns, ...t.rows]);
    tables.push({ ...table, name: uniqueName(text(t.name), tables.map(x => x.name), 'Table', 31) });
  }
  const slides = data.slides.map(slide => {
    if (!Array.isArray(slide?.items) || slide.items.length > 100) bad();
    return { notes: text(slide.notes), items: slide.items.map(item => {
      const base = { id: newId(), type: item?.type, x: size(item?.x, -WIDTH, WIDTH), y: size(item.y, -HEIGHT, HEIGHT),
        w: size(item.w, .2, WIDTH * 2), h: size(item.h, .2, HEIGHT * 2) };
      if (item.type === 'text') return { ...base, text: text(item.text), size: size(item.size, 8, 200), bold: item.bold === true,
        italic: item.italic === true, font: FONTS.includes(item.font) ? item.font : FONTS[0], color: pick(item.color, COLORS, 'ink'),
        effect: pick(item.effect, EFFECTS, 'none'), align: ['left', 'center', 'right'].includes(item.align) ? item.align : 'left' };
      if (item.type === 'chart') return { ...base, table: text(item.table), kind: pick(item.kind, CHARTS, 'column'), title: text(item.title, 200),
        label: text(item.label), values: Array.isArray(item.values) ? item.values.slice(0, MAX_SERIES).map(v => text(v)) : [] };
      if (item.type === 'table') return { ...base, table: text(item.table) };
      if ((item.type === 'image' || item.type === 'video') && Object.hasOwn(media, item.media) &&
          media[item.media].type.startsWith(item.type)) return { ...base, media: item.media, alt: text(item.alt, 500) };
      return bad();
    }) };
  });
  return { title: text(data.title, 80), theme: data.theme, tables, slides, media };
}
