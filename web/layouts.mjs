// Ready compositions for a slide, other arrangements of a slide that is already filled, and sentences worked out from its figures.
import { makeTable } from './table.mjs';
import { WIDTH, HEIGHT, CHART_ROWS, PEOPLE_ROWS, TEXT_STYLES, adds, artItem, chartData, dataItem, newId, show, textItem } from './project.mjs';
import { MEASURES, inYear, periodName, periodOf, shift, sizeable, step } from './history.mjs';
import { fairly, usual, usualInWords } from './usual.mjs';
import { GROUPS, grouped, inHundred, toVisit, trendTable, DONE, firstYear } from './flock.mjs';

// The width of a line in ems, close enough to Arial to know where it breaks.
const wide = (text, bold) => [...text].reduce((sum, c) => sum + (/[iljtfrI.,:;'|!()[\] ]/.test(c) ? .31 : /[mwMW@%—]/.test(c) ? .87 : /[A-Z]/.test(c) ? .7 : .55), 0) * (bold ? 1.06 : 1);
export function linesOf(text, size, w, bold) {
  const room = w * 72 / size;
  let lines = 0;
  for (const part of text.split('\n')) {
    let line = 0;
    lines++;
    for (const word of part.split(' ')) {
      const long = wide(word, bold);
      if (line && line + .31 + long > room) { lines++; line = long; } else line += (line ? .31 : 0) + long;
      if (long > room) return Infinity;
    }
  }
  return lines;
}
export const tall = (text, size, w, bold) => linesOf(text, size, w, bold) * size * 1.17 / 72;
// The largest size at which these texts fit under each other, or 0.
function fit(texts, w, h, most, gap) {
  for (let size = most; size >= 12; size -= size > 40 ? 4 : 2) if (texts.reduce((sum, t) => sum + tall(t.text, size, w, t.bold), gap * (texts.length - 1)) <= h) return size;
  return 0;
}

// Where the drawing of the presentation stands: down the right side, or along the foot. Every drawing fits both places.
const side = (look, ground) => artItem(look, { x: 9, y: 0, w: WIDTH - 9, h: HEIGHT }, 'accent', ground);
const foot = (look, ground) => artItem(look, { x: 0, y: 5.95, w: WIDTH, h: HEIGHT - 5.95 }, 'accent', ground);
const block = (color, x, y, w, h) => artItem('block', { x, y, w, h }, color);
export const words = (text, x, y, w, h, size, more) => textItem('Body', { text, x, y, w, h, size, ...more });
const strong = (text, x, y, w, h, size, more) => words(text, x, y, w, h, size, { bold: true, ...more });

// A long title gets smaller before it breaks into a second line.
export const heading = line => strong(line, .7, .6, 11.9, 1.2, [44, 40, 36, 32].find(size => linesOf(line, size, 11.8, true) === 1) ?? [36, 32, 28, 24].find(size => tall(line, size, 11.8, true) <= 1.2) ?? 20);

const timed = table => table.rows.length > 1 && table.rows.every(row => periodOf(row[0]));
// A new chart brings its highest figure forward and says so, because that is true of every table.
function told(table, place) {
  const item = dataItem('chart', table, place), data = item.values.length && chartData({ tables: [table] }, item);
  if (!data) return [item, ''];
  if (timed(table)) item.kind = 'line'; else item.mark = highest(data) ?? undefined;
  return [item, headlines(chartData({ tables: [table] }, item))[0] ?? ''];
}
function highest(data) {
  // Only the first rows of a long table are drawn, so the highest one may be missing.
  if (data.table.rows.length > CHART_ROWS) return null;
  const { labels, series: [{ values }] } = data, top = Math.max(...values.filter(v => v !== null)), at = values.indexOf(top);
  return values.length > 1 && at >= 0 && values.lastIndexOf(top) === at && labels[at] && labels.indexOf(labels[at]) === at ? labels[at] : null;
}

// Sentences that the figures themselves prove. Nothing is guessed, and none is written on a slide until someone chooses it.
export function headlines(data) {
  if (!data || data.series.length > 1 || data.table.rows.length > CHART_ROWS) return [];
  const { labels, series: [{ name, values }] } = data, known = values.map((v, i) => [labels[i], v]).filter(([label, v]) => v !== null && label);
  if (known.length < 2) return [];
  const [first, last] = [known[0], known.at(-1)], net = Math.round((last[1] - first[1]) * 1e6) / 1e6, way = net > 0 ? ' rose from ' : ' fell from ';
  if (data.bridge || known.every(([label]) => periodOf(label))) {
    const from = data.bridge ? show(first[1]) : show(first[1]) + ' in ' + first[0], to = data.bridge ? show(last[1]) : show(last[1]) + ' in ' + last[0];
    return [net ? name + way + from + ' to ' + to : name + ': ' + show(first[1]) + ' at the start and at the end', ...(net ? [name + (net > 0 ? ': up by ' : ': down by ') + show(Math.abs(net))] : [])];
  }
  const sorted = [...known].sort((a, b) => b[1] - a[1]), found = [], ahead = Math.round((sorted[0][1] - sorted[1][1]) * 1e6) / 1e6;
  if (ahead) found.push(sorted[0][0] + ' is highest in ' + name + ' with ' + show(sorted[0][1]), sorted[0][0] + ' is ' + show(ahead) + ' ahead of ' + sorted[1][0]);
  if (sorted.at(-1)[1] !== sorted[0][1]) found.push(name + ': from ' + show(sorted.at(-1)[1]) + ' in ' + sorted.at(-1)[0] + ' to ' + show(sorted[0][1]) + ' in ' + sorted[0][0]);
  if (adds(name) && known.length === values.length && values.every(v => Number.isInteger(v) && v >= 0)) found.push(name + ': ' + show(values.reduce((sum, v) => sum + v, 0)) + ' in total');
  return found;
}

// The newest figure of one row of periods, beside what is usual. Null when the past is too short or has a gap.
export function usualOfData(data) {
  if (!data || data.bridge || data.series.length !== 1 || data.table.rows.length > CHART_ROWS || !adds(data.series[0].name) || /\bmembers(hip)?\b/i.test(data.series[0].name)) return null;
  // A table from the Union board says which totals still wait for reports. They are low because of that.
  const when = data.labels.map(label => periodOf(label)), cover = data.table.columns.indexOf('Coverage'), waits = i => cover >= 0 && !/^(Complete|Draft)$/.test(data.table.rows[i]?.[cover]), { name, values } = data.series[0], last = values.findLastIndex(v => v !== null), list = [];
  for (let i = last; i >= 0 && when[i] && values[i] !== null && !waits(i) && (i === last || step(when[i], 1) === when[i + 1]); i--) list.unshift(values[i]);
  const around = list.length ? inYear(when[last]) : 0, found = usual(list, around === 4 || around === 12 ? around : 0);
  return found && { ...found, around, at: last, words: usualInWords(found, show, around), line: `${name} in ${data.labels[last]}: ${show(values[last])}, ${usualInWords(found, show, around, true).toLowerCase()}` };
}

// One column of organizations beside each other, when the same table holds their members. Only columns this app knows by name are compared.
export function fairOfData(data) {
  if (!data || data.bridge || data.series.length !== 1 || data.labels.some(label => !label || periodOf(label) || /\btotals?\b/i.test(label))) return null;
  const { name } = data.series[0], key = Object.keys(MEASURES).find(m => MEASURES[m].label.toLowerCase() === name.toLowerCase()), size = data.table.columns.findIndex(c => /^members(hip)?$/i.test(c));
  if (size < 0 || !key || !sizeable(key) || data.table.rows.length > CHART_ROWS) return null;
  const rows = fairly(data.table.rows.flatMap((row, i) => typeof row[size] === 'number' && data.series[0].values[i] !== null ? [{ name: data.labels[i], value: data.series[0].values[i], size: row[size] }] : []));
  return rows && rows.sort((a, b) => b.value - a.value).map(x => ({ ...x, line: `${name} in ${x.name}: ${show(x.value)}, ${{ fits: 'as expected', more: 'more than expected', fewer: 'fewer than expected' }[x.verdict]} for ${show(x.size)} members` }));
}

const panel = look => [block('second', 0, 0, 4.4, HEIGHT), ...(look === 'plain' ? [] : [artItem(look, { x: .55, y: 0, w: 3.3, h: HEIGHT }, 'accent', 'second')])];
// A layout that needs figures is offered only when there is a table with some.
const withFigures = make => (table, look) => table && dataItem('chart', table).values.length ? make(table, look) : null;
export const LAYOUTS = {
  Title: (_, look) => [side(look), strong('Your title,\nin a few words', .7, 2.6, 7.8, 2.6, 66), words('Church, date or speaker', .7, 6.2, 7.8, .5, 22, { color: 'accent' })],
  Statement: (_, look) => [block('accent', 0, 0, WIDTH, HEIGHT), foot(look, 'accent'), strong('One clear idea your audience should remember.', .7, 1, 11, 4, 66, { color: 'bg' })],
  'Big number': (_, look) => [foot(look), strong('000', .6, .4, 12, 3.3, 200, { color: 'accent' }), strong('Say in one line what this number means.', .7, 4.1, 11.9, 1.4, 36)],
  Quote: (_, look) => [...panel(look), textItem('Quote', { text: '“Add a quotation here.”', x: 5.2, y: 1.6, w: 7.4, h: 3.6, size: 44 }), words('Name of the speaker', 5.2, 5.8, 7.4, .6, 22, { color: 'accent' })],
  Chart: withFigures(table => { const [item, line] = told(table, { x: .7, y: 2.1, w: 8.4, h: 4.8 }); return [heading(line || item.values[0]), item, words('Say why it matters in one or two sentences.', 9.6, 2.7, 3, 3.4, 22)]; }),
  'Words and chart': withFigures(table => { const [item] = told(table, { x: 5.4, y: .7, w: 7.2, h: 6.1 }); return [block('accent', 0, 0, 4.7, HEIGHT), strong('What changed', .7, .8, 3.5, 2.4, 44, { color: 'bg' }), words('Explain the change in one or two sentences.', .7, 3.6, 3.5, 3.2, 22, { color: 'bg' }), item]; }),
  Dashboard: withFigures(table => {
    const from = dataItem('chart', table), numeric = table.columns.filter((name, i) => name !== from.label && table.rows.some(row => typeof row[i] === 'number')).slice(0, 3), n = numeric.length, w = (11.9 - (n - 1) * .4) / n;
    const charts = numeric.slice(0, 2), wide = (11.9 - (charts.length - 1) * .4) / charts.length;
    return [heading(table.name), ...numeric.map((name, i) => ({ ...dataItem('chart', table, { x: .7 + i * (w + .4), y: 1.75, w, h: 1.55 }), kind: 'number', values: [name] })),
      ...charts.map((name, i) => ({ ...dataItem('chart', table, { x: .7 + i * (wide + .4), y: 3.6, w: wide, h: 3.5 }), values: [name], ...(timed(table) && { kind: 'line' }) }))];
  }),
  'Counted dots': withFigures(table => { const item = { ...dataItem('chart', table, { x: .7, y: 1.9, w: 11.9, h: 5 }), kind: 'people' }, data = chartData({ tables: [table] }, item); return data && [heading(headlines(data).at(-1) ?? data.series[0].name), item]; }),
  'Moving to a goal': withFigures(table => { const item = { ...dataItem('chart', table, { x: .7, y: 1.8, w: 11.9, h: 5.3 }), kind: 'road', thing: 'dot' }; return chartData({ tables: [table] }, item) && [heading(item.values[0]), item]; }),
  '3D and 2D': withFigures(table => {
    const from = dataItem('chart', table), values = table.columns.filter(name => name !== from.label && table.rows.some(row => typeof row[table.columns.indexOf(name)] === 'number')).slice(0, 3), item = { ...from, x: .7, y: 1.7, w: 11.9, h: 5.4, kind: 'depth', values, title: ' ' };
    return chartData({ tables: [table] }, item) && [heading(table.name), item];
  }),
  'Then and now': withFigures(table => {
    if (!timed(table)) return null;
    const [item, line] = told(table, { x: 3.5, y: 2.1, w: 6.3, h: 4.7 }), { labels, series: [{ values }] } = chartData({ tables: [table] }, item), end = (at, x) => [strong(show(values.at(at)), x, 3, 3, 1.1, 60, { color: 'accent' }), words(labels.at(at), x, 4.2, 3, .5, 22)];
    return values[0] === null || values.at(-1) === null ? null : [heading(line), ...end(0, .7), item, ...end(-1, 10)];
  }),
  'Next step': () => [strong('What the figures ask of us', .7, 1, 11.9, 3, 66), block('accent', 0, 5, WIDTH, 2.5), strong('One thing to do this week.', .7, 5.75, 11.9, 1, 40, { color: 'bg' })],
  Blank: () => [],
};

// Sample words that were never replaced. They help while editing and are left out of the show and of every file for others.
const SAMPLE = new Set([...Object.values(TEXT_STYLES).map(style => style.text), ...Object.entries(LAYOUTS).filter(([name]) => name !== 'Next step').flatMap(([, make]) => make(makeTable('', [['a', 'b'], ['c', 1], ['d', 2]]), 'cord') ?? []).filter(x => x.type === 'text' && !/[bc12]\b|^What changed$/.test(x.text)).map(x => x.text), 'One thing to do this week.']);
export const isSample = item => item.type === 'text' && SAMPLE.has(item.text);
export const finished = project => ({ ...project, slides: project.slides.map(slide => ({ ...slide, items: slide.items.filter(item => !isSample(item)) })) });

// The first of these places that covers the least of what is on the slide already.
export function clearest(items, places) {
  const covered = p => items.reduce((sum, i) => sum + Math.max(0, Math.min(p.x + p.w, i.x + i.w) - Math.max(p.x, i.x)) * Math.max(0, Math.min(p.y + p.h, i.y + i.h) - Math.max(p.y, i.y)), 0);
  return places.map(p => [p, covered(p)]).reduce((best, next) => next[1] < best[1] - 1e-6 ? next : best)[0];
}
export function freeSpot(items, w, h) {
  const places = [];
  for (let y = .6; y + h <= HEIGHT - .3; y += .3) for (let x = .7; x + w <= WIDTH - .5; x += .4) places.push({ x: +x.toFixed(2), y: +y.toFixed(2), w, h });
  const { x, y } = clearest(items, places.length ? places : [{ x: .7, y: .6, w, h }]);
  return { x, y };
}
// The first of these places that nothing stands on yet, then any free place for a smaller size. Null when the slide is full.
const CHART_SIZES = [[11.9, 4.9], [11.9, 3.6], [7.4, 4.9], [5.8, 4.9], [7.4, 3.6], [5.8, 3.4], [4.6, 3]];
export function openPlace(items, it, sizes = it.type === 'chart' || it.type === 'table' ? CHART_SIZES : [1, .8, .6, .45].map(k => [it.w * k, it.h * k])) {
  const free = p => items.every(i => Math.min(p.x + p.w, i.x + i.w) - Math.max(p.x, i.x) < .02 || Math.min(p.y + p.h, i.y + i.h) - Math.max(p.y, i.y) < .02);
  if (free(it)) return it;
  for (const [w, h] of sizes) { const next = { ...it, w, h, ...freeSpot(items, w, h) }; if (free(next)) return next; }
  return null;
}
// New words at a free place. When they start on a color block they stay inside it, in the color that can be read there.
export function settled(items, it) {
  const next = { ...it, ...freeSpot(items, it.w, it.h) }, x = next.x + .1, y = next.y + next.h / 2;
  const under = items.findLast(i => i.type === 'art' && x > i.x && x < i.x + i.w && y > i.y && y < i.y + i.h);
  if (!under || (under.kind === 'block' ? under.color : under.ground) === 'bg') return next;
  next.w = Math.max(2, Math.min(next.w, under.x + under.w - .4 - next.x)); next.color = 'bg';
  return { ...next, size: sizeFor(items, next) };
}
// The size at which typed words end above the next thing below them, or at the foot of the slide.
export function sizeFor(items, it) {
  const below = items.filter(i => i.id !== it.id && i.y >= it.y + it.h - .05 && i.x < it.x + it.w && i.x + i.w > it.x).map(i => i.y), room = Math.min(HEIGHT - .2, ...below) - it.y;
  return tall(it.text, it.size, it.w, it.bold) <= room ? it.size : fit([it], it.w, room, it.size, 0) || it.size;
}

// A first presentation from one table: a title, the figure that stands out, one chart for each column, the dots and a last slide to finish by hand.
export function deckFrom(project, table) {
  const look = project.look, columns = dataItem('chart', table).label, numeric = table.columns.filter((name, i) => name !== columns && table.rows.some(row => typeof row[i] === 'number')).slice(0, 5);
  if (!numeric.length) return [];
  const view = name => { const at = table.columns.indexOf(columns), n = table.columns.indexOf(name); return { ...table, columns: [columns, name], rows: table.rows.map(row => [row[at], row[n]]) }; };
  const slides = [[side(look), strong(table.name, .7, 1.6, 7.8, 3.4, fit([{ text: table.name, bold: true }], 7.8, 3.4, 72, 0) || 40), words('Church, date or speaker', .7, 6.2, 7.8, .5, 22, { color: 'accent' })]];
  const first = view(numeric[0]), data = chartData({ tables: [first] }, dataItem('chart', first)), top = data && (timed(first) ? data.labels.at(-1) : highest(data)), value = top && data.series[0].values[data.labels.indexOf(top)];
  if (typeof value === 'number' && show(value).length <= 9 && data.table.rows.length <= CHART_ROWS) slides.push([foot(look), strong(show(value), .6, .4, 12, 3.3, 200 - Math.max(0, show(value).length - 6) * 20, { color: 'accent' }), strong(numeric[0] + (timed(first) ? ' in ' : ', the highest: ') + top, .7, 4.1, 11.9, 1.4, 36)]);
  for (const name of numeric) slides.push(LAYOUTS[timed(table) ? 'Then and now' : 'Chart'](view(name), look) ?? LAYOUTS.Chart(view(name), look));
  // Many names, or long ones, are easier to read beside lying bars.
  for (const item of slides.flat()) if (item.kind === 'column' && (table.rows.length > 8 || Math.max(...table.rows.map(row => show(row[table.columns.indexOf(columns)]).length)) > 14)) item.kind = 'bar';
  if (!timed(table) && adds(numeric[0]) && !/[₱$€£]/.test(numeric[0]) && table.rows.length > 1 && table.rows.length <= PEOPLE_ROWS) slides.push(LAYOUTS['Counted dots'](first, look));
  slides.push(LAYOUTS['Next step'](null, look));
  return slides.filter(Boolean).map(items => ({ notes: '', items }));
}

// The quarter of a church as slides. The board sees the whole flock. The church sees only what everyone may see: no groups, no giving, no records.
// Slides for the board and slides for everyone must not stand in one presentation, because a saved file or the Back key would show them.
export const BOARD_TITLE = 'Do we know the state of our flock?', OPEN_TITLE = 'What God is doing among us';
export function churchDeck(book, period, look, open) {
  const q = book.quarters[period] ?? {}, tables = [], slides = [], add = (notes, ...items) => slides.push({ notes, items: items.filter(Boolean) }), away = toVisit(q), rate = inHundred(q);
  const use = (name, grid) => { const table = makeTable(name, grid); tables.push(table); return table; }, under = (line, y = 6.4) => words(line, .7, y, 11.9, .7, 22);
  const name = book.church || 'Our church', fits = (text, w, h, most) => fit([{ text, bold: true }], w, h, most, 0) || 28;
  add('', side(look), strong(open ? OPEN_TITLE : BOARD_TITLE, .7, 1.4, 7.8, 3.8, 60), words(name + '\n' + periodName(period), .7, 5.7, 7.8, 1, 22, { color: 'accent' }));
  // One baptism or two visitors can point to a person, so the whole church sees no count of 1 to 4.
  const few = n => open && n > 0 && n < 5;
  if (q.attendance != null && !few(q.attendance)) add('', foot(look), strong(show(q.attendance), .6, .4, 12, 3.3, 200, { color: 'accent' }), strong('people worship with us on a usual Sabbath', .7, 4.1, 11.9, .9, 36), !open && rate !== null && words('That is ' + show(rate) + ' for every 100 names in our book, visitors and children included.', .7, 5.1, 11.9, .6, 22));
  const trend = trendTable(book, 'attendance', 'People at worship', period);
  if (trend && !trend.rows.some(row => few(row[1]))) { tables.push(trend); const item = { ...dataItem('chart', trend, { x: .7, y: 1.9, w: 11.9, h: 4.9 }), kind: 'line' }; add('', heading(headlines(chartData({ tables: [trend] }, item))[0] ?? 'People at worship'), item); }
  if (open) {
    const joys = [['baptism', 'Baptized'], ['visitors', 'First visit']].filter(([key]) => q[key] && !few(q[key]));
    if (few(q.baptism)) add('', strong('Someone new belongs to this family', .7, 1.4, 11.9, 3.2, 72), words('Thank God, and make them feel at home.', .7, 5, 11.9, .8, 28));
    if (joys.length) { const table = use('Welcome', [['Who', 'People'], ...joys.map(([key, label]) => [label, q[key]])]); add('', heading('Thank God for every one of them'), { ...dataItem('chart', table, { x: .7, y: 1.9, w: 11.9, h: 4.9 }), kind: 'people' }); }
    add('', strong('Who will you invite next Sabbath?', .7, 1, 11.9, 3, 80), block('accent', 0, 5, WIDTH, 2.5), strong('“Be not forgetful to entertain strangers.” Hebrews 13:2', .7, 5.75, 11.9, 1, 34, { color: 'bg' }));
    return { title: name + ' ' + period, tables, slides, apart: BOARD_TITLE };
  }
  const planned = book.quarters[shift(period, -3)]?.what;
  if (planned && DONE[q.done]) add('', strong('Last quarter we said', .7, .8, 11.9, .8, 36), strong(planned, .7, 1.7, 11.9, 3, fits(planned, 11.9, 3, 60)), block('accent', 0, 5, WIDTH, 2.5), strong(DONE[q.done], .7, 5.75, 11.9, 1, 48, { color: 'bg' }));
  const asked = firstYear(book, period).filter(x => x.stay !== null && x.stay <= x.joined), joined = asked.reduce((n, x) => n + x.joined, 0), stay = asked.reduce((n, x) => n + x.stay, 0);
  if (joined) {
    const table = use('The first year', [['Who', 'People'], ['Still with us', stay], ['To visit', joined - stay]]);
    add('Speak about people by name only in private.', heading(show(stay) + ' of ' + show(joined) + ' new members are still with us'), { ...dataItem('chart', table, { x: .7, y: 1.9, w: 11.9, h: 3.9 }), kind: 'people' }, under('Baptized in ' + asked.map(x => x.from).join(', ') + '. “With us” means here or in another church.', 6.2));
  }
  if (grouped(q)) {
    const table = use('Our flock', [['Group', 'Members'], ...Object.entries(GROUPS).map(([key, [label]]) => [label, q[key] ?? 0])]);
    add('Each dot is a person someone here knows. Speak about people by name only in private.', heading(away ? show(away) + (away === 1 ? ' person is' : ' people are') + ' not with us' : 'Every dot is a person'), { ...dataItem('chart', table, { x: .7, y: 1.8, w: 11.9, h: 5.2 }), kind: 'people' });
  }
  if (away) {
    const pace = (q.pairs ?? 0) * (q.homes ?? 0), months = Math.ceil(away / pace);
    add('Luke 15:4', strong('“…and go after that which is lost, until he find it.”', .7, .9, 11.9, 2.6, 54, { italic: true, bold: false, font: 'Times New Roman' }), words('Luke 15:4, KJV', .7, 3.6, 11.9, .5, 20, { color: 'accent' }),
      ...(pace ? [strong(q.pairs + (q.pairs === 1 ? ' pair, ' : ' pairs, ') + q.homes + (q.homes === 1 ? ' home' : ' homes') + ' a month', .7, 4.8, 11.9, .9, 40), under('Everyone can be reached in ' + months + (months === 1 ? ' month.' : ' months.'), 5.8)] : []));
  }
  if (q.members != null && q.acms != null) {
    const gap = q.members - q.acms, table = use('Our records', [['Where', 'Members'], ['Church book', q.members], ['ACMS', q.acms]]);
    add('', heading(gap ? show(Math.abs(gap)) + (Math.abs(gap) === 1 ? ' name' : ' names') + (gap > 0 ? ' to enter in ACMS' : ' in ACMS and not in our book') : 'Our book and ACMS agree'), { ...dataItem('chart', table, { x: .7, y: 2, w: 11.9, h: 4 }), kind: 'bar' }, gap && under('Behind each name is a person who may have moved, died or been counted twice.'));
  }
  const promise = q.what || 'One thing we will do for them.', by = [q.who, q.when].filter(Boolean).join(' · ');
  add('', strong('This quarter we will', .7, .8, 11.9, .8, 36), strong(promise, .7, 1.7, 11.9, 3, fits(promise, 11.9, 3, 66)), block('accent', 0, 5, WIDTH, 2.5), strong(by || 'Which team, and by when?', .7, 5.75, 11.9, 1, fits(by || 'Which team, and by when?', 11.9, 1, 34), { color: 'bg' }));
  return { title: name + ' ' + period, tables, slides, apart: OPEN_TITLE };
}

// One slide for each decision: what was decided, the figure then, the figure now, and what that says. "found" comes from inOrder in decide.mjs.
export function decisionsDeck(h, id, found, table, look, sample) {
  const slides = [], fits = (text, w, high, most) => fit([{ text, bold: true }], w, high, most, 0) || 20, add = (...items) => slides.push({ notes: '', items: items.filter(Boolean) }), name = h.orgs.get(id).name;
  add(side(look), strong('What became of what we decided?', .7, 1.4, 7.8, 3.8, 60), words(name, .7, 5.7, 7.8, .6, 22, { color: 'accent' }));
  for (const { d, r } of found) {
    const at = (figure, period, x) => [strong(show(figure), x, 4.45, 5.6, 1.35, fits(show(figure), 5.6, 1.35, 80), { color: 'bg' }), words(periodName(period), x, 5.75, 5.6, .5, 20, { color: 'bg' })], line = r.meaning ?? r.words, both = r.state === 'ready' && r.then.value !== undefined;
    add(words(h.orgs.get(d.org).name + ', ' + h.measures[d.measure].label, .7, .6, 11.9, .5, 20, { color: 'accent' }), strong(d.what, .7, 1.2, 11.9, 2.1, fits(d.what, 11.9, 2.1, 46)), words([d.who, DONE[d.done]].filter(Boolean).join(' · '), .7, 3.4, 11.9, .5, 20), block('accent', 0, 4.1, WIDTH, HEIGHT - 4.1),
      ...(both ? [...at(r.then.value, d.period, .7), ...at(r.now.value, d.check, 6.9)] : r.state === 'ready' ? at(r.now.value, d.check, .7) : []), words(line, .7, r.state === 'ready' ? 6.35 : 4.9, 11.9, r.state === 'ready' ? .9 : 1.6, r.state === 'ready' ? 20 : 30, { color: 'bg' }));
  }
  add(strong('What do we decide today?', .7, 1, 11.9, 3, 80), block('accent', 0, 5, WIDTH, 2.5), strong('Who looks after it, and when do we look again?', .7, 5.75, 11.9, 1, 34, { color: 'bg' }));
  for (const slide of slides) { slide.items = slide.items.filter(x => x.type !== 'text' || x.text); if (sample) slide.items.push(textItem('Label', { text: 'MADE-UP DATA', x: .7, y: .08 })); }
  return { title: 'Decisions of ' + name, tables: [makeTable(table.name, [table.columns, ...table.rows])], slides };
}

// What a territory looks like, with the towns that nobody has answered for said out loud.
export function territoryDeck(name, sum, look, map) {
  const slides = [], tables = [], add = (...items) => slides.push({ notes: '', items: items.filter(Boolean) }), top = sum.largest.slice(0, 8), said = sum.total - sum.count.unsaid, towns = n => show(n) + (n === 1 ? ' town' : ' towns');
  add(side(look), strong('Whom have we not reached yet?', .7, 1.4, 7.8, 3.8, 60), words(name, .7, 5.7, 7.8, .6, 22, { color: 'accent' }));
  add(foot(look), strong(show(sum.count.church), .6, .4, 12, 3.3, 200, { color: 'accent' }), strong('of ' + towns(said) + ' that answered have a church or company', .7, 4.1, 11.9, .9, 32), sum.count.unsaid && words(towns(sum.count.unsaid) + ' have not answered yet, so this is not the whole picture.', .7, 5.3, 11.9, .6, 22));
  const high = 6.3, wide = map.w / map.h * high;
  add({ id: newId(), type: 'image', media: 'map', alt: 'Map of the towns of ' + name, x: WIDTH - .4 - wide, y: .6, w: wide, h: high }, strong(name, .7, 1, Math.max(3, WIDTH - wide - 1.6), 2.4, 40), words('Full dot: church or company\nHalf dot: care group only\nRing: none that we know of\nSmall point: not answered', .7, 3.7, 5, 2.4, 20));
  if (top.length) {
    const table = makeTable('Largest without a group', [['Town', 'People living there'], ...top.map(p => [p.name + ', ' + p.province, p.people])]); tables.push(table);
    add(heading(show(sum.people.none) + ' people live in ' + towns(sum.count.none) + ' where we know of no group'), { ...dataItem('chart', table, { x: .7, y: 2.1, w: 11.9, h: 4.6 }), kind: 'bar' }, words('Population: 2024 census. Largest towns first.', .7, 6.8, 11.9, .4, 16));
  }
  add(strong('“How shall they hear without a preacher?”', .7, .8, 11.9, 2.6, 60, { bold: false, italic: true, font: 'Times New Roman' }), words('Romans 10:14, KJV', .7, 3.8, 11.9, .5, 20, { color: 'accent' }), block('accent', 0, 5, WIDTH, 2.5), strong('Which town will we go to first?', .7, 5.75, 11.9, 1, 40, { color: 'bg' }));
  // Real towns with made-up answers must never pass for a report.
  if (/\(sample/.test(name)) for (const slide of slides) slide.items.push(textItem('Label', { text: 'MADE-UP DATA', x: .7, y: .08 }));
  return { title: name, tables, slides };
}

// The same words and figures in other places. Each arrangement says where the title, the other words and the picture or chart go.
const WITH = {
  'Headline on top': { title: [.7, .6, 11.9, 1.4, 44], words: [9.6, 2.5, 3, 4.3, 24], alone: [.7, 2.2, 11.9, 4.7], show: [.7, 2.2, 8.4, 4.7] },
  'Color at the side': { back: () => [block('accent', 0, 0, 4.7, HEIGHT)], on: 'bg', title: [.7, .8, 3.5, 3.2, 44], words: [.7, 4.3, 3.5, 2.6, 22], show: [5.4, .7, 7.2, 6.1] },
  'Color below': { back: () => [block('accent', 0, 5.2, WIDTH, 2.3)], on: 'bg', title: [.7, 5.5, 7.4, 1.7, 40], words: [8.8, 5.55, 3.8, 1.6, 20], show: [.7, .5, 11.9, 4.4] },
  'Chart or picture first': { title: [.7, .45, 11.9, .7, 26], words: [.7, 6.55, 11.9, .6, 18], show: [.7, 1.3, 11.9, 5.1] },
};
const WITHOUT = {
  'Drawing at the side': { back: look => [side(look)], title: [.7, 1.1, 7.8, 4, 72], words: [.7, 5.3, 7.8, 1.6, 24] },
  'Full color': { back: look => [block('accent', 0, 0, WIDTH, HEIGHT), foot(look, 'accent')], on: 'bg', title: [.7, .8, 11, 3.2, 72], words: [.7, 4.2, 10, 1.5, 26] },
  'Color panel': { back: look => [...panel(look)], title: [5.2, 1, 7.4, 3.4, 60], words: [5.2, 4.7, 7.4, 2.1, 24] },
  'Color below': { back: () => [block('accent', 0, 5, WIDTH, 2.5)], title: [.7, .8, 11.9, 3.8, 80], words: [.7, 5.4, 11.9, 1.7, 34], wordsOn: 'bg' },
};
const pinned = new Set(['image', 'video']);
export function arrangements(project, slide) {
  const texts = slide.items.filter(x => x.type === 'text' && x.text.trim()), shows = slide.items.filter(x => !['text', 'art'].includes(x.type));
  if (!texts.length || shows.length > 3) return [];
  const title = texts.reduce((best, x) => x.size > best.size ? x : best), rest = texts.filter(x => x !== title), count = /^[\d.,%+−-]{1,9}$/.test(title.text.trim());
  const found = [];
  for (const [name, plan] of Object.entries(shows.length ? WITH : WITHOUT)) {
    const set = (list, [x, y, w, h, most], color, gap = .16) => {
      const size = fit(list, w, h, most, gap);
      let top = y;
      return size ? list.map(t => { const high = tall(t.text, size, w, t.bold), item = { ...t, id: newId(), x, y: top, w, h: Math.max(high, .3), size, color: color ?? (t.color === 'bg' ? 'ink' : t.color), align: 'left', effect: 'none' }; top += high + gap; return item; }) : null;
    };
    const [x, y, w, h, most] = plan.title, head = set([{ ...title, bold: title.bold || !title.italic }], [x, y, w, h, count ? 200 : most], plan.on), others = rest.length ? set(rest, plan.words, plan.wordsOn ?? plan.on) : [];
    if (!head || !others) continue;
    const [sx, sy, sw, sh] = !rest.length && plan.alone || plan.show || [], part = sw / shows.length;
    const seen = shows.map((item, i) => {
      const room = { x: sx + i * part, y: sy, w: part - (shows.length > 1 ? .2 : 0), h: sh };
      if (!pinned.has(item.type)) return { ...item, id: newId(), ...room };
      const media = project.media[item.media], scale = Math.min(room.w / media.w, room.h / media.h), mw = media.w * scale, mh = media.h * scale;
      return { ...item, id: newId(), x: room.x + (room.w - mw) / 2, y: room.y + (room.h - mh) / 2, w: mw, h: mh };
    });
    found.push({ name, items: [...(plan.back?.(project.look ?? 'plain') ?? []), ...seen, ...head, ...others] });
  }
  return found;
}

export function sampleProject() {
  const table = makeTable('Sample attendance', [['Church', 'Sabbath School', 'Worship service'], ['Hope', 64, 118], ['Grace', 41, 86], ['Riverside', 77, 143], ['Hillview', 35, 62]]);
  const visits = makeTable('Sample home visits', [['Church', 'Homes visited', 'Goal'], ['Hope', 18, 30], ['Grace', 21, 24], ['Riverside', 26, 40], ['Hillview', 6, 15]]);
  const chart = place => ({ ...dataItem('chart', table, place), values: ['Worship service'] });
  return { title: 'Sample presentation', theme: 'Dawn', look: 'plain', tables: [table, visits], media: {}, slides: [
    { notes: '', items: [side('gathering'), textItem('Label', { text: 'FICTIONAL DATA', y: .7 }), strong('Many churches, one story', .7, 2.3, 7.8, 3.3, 72), words('Replace this sample with your own words, pictures and figures.', .7, 5.9, 7.2, 1, 22)] },
    { notes: '', items: [foot('plain'), strong('409', .6, .4, 12, 3.3, 200, { color: 'accent' }), strong('people came to worship in four churches', .7, 4.1, 11.9, .9, 36)] },
    { notes: '', items: [strong('Riverside welcomes the most people', .7, .6, 11.9, .9, 44), { ...chart({ x: .7, y: 1.9, w: 8.4, h: 5 }), mark: 'Riverside' }, words('143 came to the worship service. That is 25 more than in Hope.', 9.6, 2.6, 3, 3, 24)] },
    { notes: '', items: [strong('Every dot is a person', .7, .6, 11.9, .9, 44), { ...chart({ x: .7, y: 1.7, w: 11.9, h: 5.3 }), kind: 'people' }] },
    { notes: '', items: [strong('Every church walks to its own goal', .7, .6, 11.9, .9, 44), { ...dataItem('chart', visits, { x: .7, y: 1.7, w: 11.9, h: 5.4 }), kind: 'road', goal: 'Goal', thing: 'dot' }] },
    { notes: '', items: [strong('Who will welcome them next Sabbath?', .7, 1, 11.9, 3, 80), block('accent', 0, 5, WIDTH, 2.5), strong('Ask one friend to stand at the door with you.', .7, 5.75, 11.9, 1, 40, { color: 'bg' })] },
  ] };
}
