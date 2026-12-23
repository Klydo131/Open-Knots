// Ready compositions for a slide, other arrangements of a slide that is already filled, and sentences worked out from its figures.
import { makeTable } from './table.mjs';
import { WIDTH, HEIGHT, CHART_ROWS, artItem, chartData, dataItem, newId, show, textItem } from './project.mjs';
import { periodOf } from './history.mjs';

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
const words = (text, x, y, w, h, size, more) => textItem('Body', { text, x, y, w, h, size, ...more });
const strong = (text, x, y, w, h, size, more) => words(text, x, y, w, h, size, { bold: true, ...more });

const timed = table => table.rows.length > 1 && table.rows.every(row => periodOf(row[0]));
// A new chart brings its highest figure forward and says so, because that is true of every table.
function told(table, place) {
  const item = dataItem('chart', table, place), data = item.values.length && chartData({ tables: [table] }, item);
  if (!data) return [item, ''];
  if (timed(table)) item.kind = 'line'; else item.mark = highest(data) ?? undefined;
  return [item, headlines(chartData({ tables: [table] }, item))[0] ?? ''];
}
function highest(data) {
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
  if (known.length === values.length && values.every(v => Number.isInteger(v) && v >= 0)) found.push(name + ': ' + show(values.reduce((sum, v) => sum + v, 0)) + ' in total');
  return found;
}

// A layout that needs figures is offered only when there is a table with some.
const withFigures = make => (table, look) => table && dataItem('chart', table).values.length ? make(table, look) : null;
export const LAYOUTS = {
  Title: (_, look) => [side(look), strong('Your title,\nin a few words', .7, 2.6, 7.8, 2.6, 66), words('Church, date or speaker', .7, 6.2, 7.8, .5, 22, { color: 'accent' })],
  Statement: (_, look) => [block('accent', 0, 0, WIDTH, HEIGHT), foot(look, 'accent'), strong('One clear idea your audience should remember.', .7, 1, 11, 4, 66, { color: 'bg' })],
  'Big number': (_, look) => [foot(look), strong('000', .6, .4, 12, 3.3, 200, { color: 'accent' }), strong('Say in one line what this number means.', .7, 4.1, 11.9, 1.4, 36)],
  Quote: (_, look) => [block('second', 0, 0, 4.4, HEIGHT), artItem(look, { x: .55, y: 0, w: 3.3, h: HEIGHT }, 'accent', 'second'), textItem('Quote', { text: '“Add a quotation here.”', x: 5.2, y: 1.6, w: 7.4, h: 3.6, size: 44 }), words('Name of the speaker', 5.2, 5.8, 7.4, .6, 22, { color: 'accent' })],
  Chart: withFigures(table => { const [item, line] = told(table, { x: .7, y: 2.1, w: 8.4, h: 4.8 }); return [strong(line || 'What the chart shows', .7, .6, 11.9, 1.3, 40), item, words('Say why it matters in one or two sentences.', 9.6, 2.7, 3, 3.4, 22)]; }),
  'Words and chart': withFigures(table => { const [item] = told(table, { x: 5.4, y: .7, w: 7.2, h: 6.1 }); return [block('accent', 0, 0, 4.7, HEIGHT), strong('What changed', .7, .8, 3.5, 2.4, 44, { color: 'bg' }), words('Explain the change in one or two sentences.', .7, 3.6, 3.5, 3.2, 22, { color: 'bg' }), item]; }),
  'Counted dots': withFigures(table => { const item = dataItem('chart', table, { kind: 'people', x: .7, y: 1.9, w: 11.9, h: 5 }), data = chartData({ tables: [table] }, item); return data && [strong(headlines(data).at(-1) ?? 'What the dots show', .7, .6, 11.9, 1, 40), item]; }),
  'Then and now': withFigures(table => {
    if (!timed(table)) return null;
    const [item, line] = told(table, { x: 3.5, y: 2.1, w: 6.3, h: 4.7 }), { labels, series: [{ values }] } = chartData({ tables: [table] }, item), end = (at, x) => [strong(show(values.at(at)), x, 3, 3, 1.1, 60, { color: 'accent' }), words(labels.at(at), x, 4.2, 3, .5, 22)];
    return values[0] === null || values.at(-1) === null ? null : [strong(line, .7, .6, 11.9, 1.3, 40), ...end(0, .7), item, ...end(-1, 10)];
  }),
  'Next step': () => [strong('What the figures ask of us', .7, 1, 11.9, 3, 66), block('accent', 0, 5, WIDTH, 2.5), strong('One thing to do this week.', .7, 5.75, 11.9, 1, 40, { color: 'bg' })],
  Blank: () => [],
};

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
  'Color panel': { back: look => [block('second', 0, 0, 4.4, HEIGHT), artItem(look, { x: .55, y: 0, w: 3.3, h: HEIGHT }, 'accent', 'second')], title: [5.2, 1, 7.4, 3.4, 60], words: [5.2, 4.7, 7.4, 2.1, 24] },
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
    found.push({ name, items: [...(plan.back?.(project.look ?? 'cord') ?? []), ...seen, ...head, ...others] });
  }
  return found;
}

export function sampleProject() {
  const table = makeTable('Sample attendance', [['Church', 'Sabbath School', 'Worship service'], ['Hope', 64, 118], ['Grace', 41, 86], ['Riverside', 77, 143], ['Hillview', 35, 62]]);
  const chart = place => ({ ...dataItem('chart', table, place), values: ['Worship service'] });
  return { title: 'Sample presentation', theme: 'Palm', look: 'cord', tables: [table], media: {}, slides: [
    { notes: '', items: [side('cord'), textItem('Label', { text: 'FICTIONAL DATA', y: .7 }), strong('Many churches, one story', .7, 2.3, 7.8, 3.3, 72), words('Replace this sample with your own words, pictures and figures.', .7, 5.9, 7.2, 1, 22)] },
    { notes: '', items: [foot('cord'), strong('409', .6, .4, 12, 3.3, 200, { color: 'accent' }), strong('people came to worship in four churches', .7, 4.1, 11.9, .9, 36)] },
    { notes: '', items: [strong('Riverside welcomes the most people', .7, .6, 11.9, .9, 44), { ...chart({ x: .7, y: 1.9, w: 8.4, h: 5 }), mark: 'Riverside' }, words('143 came to the worship service. That is 25 more than in Hope.', 9.6, 2.6, 3, 3, 24)] },
    { notes: '', items: [strong('Every dot is a person', .7, .6, 11.9, .9, 44), { ...chart({ x: .7, y: 1.7, w: 11.9, h: 5.3 }), kind: 'people' }] },
    { notes: '', items: [strong('Who will welcome them next Sabbath?', .7, 1, 11.9, 3, 80), block('accent', 0, 5, WIDTH, 2.5), strong('Ask one friend to stand at the door with you.', .7, 5.75, 11.9, 1, 40, { color: 'bg' })] },
  ] };
}
