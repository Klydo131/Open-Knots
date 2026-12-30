// The three live pictures of a union. Ribbons: its whole history, one band for each field, as thick as its figure.
// Gathering: everyone who joined, seen from above. The crowd grows through the years, and the newest walk in wearing white.
// Crossing: what was added to the membership and what was subtracted, with what is left as the growth.
// Motion follows the figures, stops with still(), and is left out when the device asks for less motion.
import { say, periodName } from './history.mjs';
import { calm, pace } from './comfort.mjs';

export { calm };
export function svg(tag, attributes = {}, ...children) {
  const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, value);
  node.append(...children);
  return node;
}
export const shownValue = row => row.hidden ? 'Hidden' : row.value === null || row.value === undefined ? 'Not in yet' : say(row.value);

// Eight colors that stay apart for color-blind viewers. Every band also carries its name.
const COLORS = ['#5b8fe0', '#d9743f', '#3aa58f', '#c9932f', '#cf6c94', '#6fa04a', '#9385dd', '#d8645f'].map(color => [color, '#141619']), REST = ['#9b978e', '#141619'];
const paint = (path, band) => { const [color] = colorOf(band); path.style.setProperty('--band', color); path.style.setProperty('--pale', tone(color, 22, .58)); };
const colorOf = band => band.color < 0 ? REST : COLORS[band.color % COLORS.length];
const mix = (a, b, t) => a + (b - a) * t, ease = t => 1 - (1 - t) ** 3;
const tone = (color, to, t) => 'rgb(' + [1, 3, 5].map(i => Math.round(mix(parseInt(color.slice(i, i + 2), 16), to, t))).join() + ')';
const FONT = '"Bricolage Grotesque","Instrument Sans",sans-serif';
// Several pictures can be in one page, and each needs a clip shape of its own.
let ruler = null, clips = 0;
const widthOf = (text, size, weight) => { ruler ??= document.createElement('canvas').getContext('2d'); ruler.font = weight + ' ' + size + 'px ' + FONT; return ruler.measureText(text).width; };
const fit = (text, size, room) => Math.min(size, size * room / Math.max(1, widthOf(text, size, 800)));
// Long names often share a beginning, so the ending stays.
function short(name, size, weight, room) {
  if (widthOf(name, size, weight) <= room) return name;
  const tail = name.split(' ').at(-1);
  for (let n = name.length - tail.length - 1; n > 4; n--) { const text = name.slice(0, n).trimEnd() + ' … ' + tail; if (widthOf(text, size, weight) <= room) return text; }
  for (let n = name.length; n > 1; n--) if (widthOf(name.slice(0, n) + '…', size, weight) <= room) return name.slice(0, n) + '…';
  return '…';
}
function lines(name, size, weight, room, most) {
  const out = [''];
  for (const word of name.split(' ')) { const longer = (out.at(-1) + ' ' + word).trim(); if (out.at(-1) && widthOf(longer, size, weight) > room) out.push(word); else out[out.length - 1] = longer; }
  return (out.length > most ? [...out.slice(0, most - 1), short(out.slice(most - 1).join(' '), size, weight, room)] : out).map(line => short(line, size, weight, room));
}

// Where every band lies in every period. Sizes are in the drawing's own units.
export const ROW = 25;
export function layRibbons({ bands, before }, width, height, flow) {
  const count = before.length, top = 26, base = height - 30, block = count < 2 ? width : Math.min(width * .56, 310), fan = count < 2 ? 0 : 26;
  const x = i => count < 2 ? 0 : i / (count - 1) * (width - block - fan), gap = i => before[i] ? 1 : 6;
  const thick = (cell, scale) => !cell ? 0 : cell.kind === 'hidden' ? 5 : Math.max(1, cell.value * scale);
  // Names need room beside thin bands, so the scale leaves space for them in every period.
  const need = (i, scale) => bands.reduce((sum, { cells }) => cells[i] ? sum + Math.max(ROW, thick(cells[i], scale)) + 6 : sum, 0);
  let low = 0, high = (base - top) / Math.max(1e-9, ...before.map((_, i) => bands.reduce((sum, { cells }) => sum + Math.max(0, cells[i]?.value ?? 0), 0)));
  for (let n = 0; n < 24; n++) { const middle = (low + high) / 2; if (before.every((_, i) => need(i, middle) <= base - top)) low = middle; else high = middle; }
  const columns = before.map((_, i) => { let y = base; return bands.map(({ cells }) => { const h = thick(cells[i], low), bottom = y; if (cells[i]) y -= h + gap(i); return [bottom - h, bottom]; }); });
  // A count that adds up belongs to its whole period, so it stays level and then steps. A count at a date runs straight to the next.
  const part = u => { if (!flow) return u; const v = Math.min(1, Math.max(0, (u - .3) / .4)); return v * v * (3 - 2 * v); };
  const column = t => { const i = Math.min(count - 1, Math.floor(t)), n = Math.min(count - 1, i + 1), u = part(t - i); return columns[i].map(([a, b], k) => [mix(a, columns[n][k][0], u), mix(b, columns[n][k][1], u)]); };
  // The names at the front: each has at least one row, and its band bends up to meet it.
  const rows = (t, now) => { let y = base; return column(t).map(([a, b], k) => { if (!bands[k].cells[now]) return null; const tall = Math.max(ROW, b - a), bottom = y; y -= tall + 6; return { y: a, h: b - a, row: bottom - tall, tall }; }); };
  return { x, base, top, block, fan, column, rows, steps: flow ? [0, .3, .4, .5, .6, .7, 1] : [0, 1] };
}

// Two sides of streams that meet at a bar in the middle, all on one scale from zero. Each stream has a row of its own at the edge, so its name fits.
export function layCrossing(sides, width, height) {
  const top = 34, base = height - 8, row = width < 700 ? 42 : ROW, block = Math.min(width * .4, 330), most = Math.max(1e-9, ...sides.map(side => side.reduce((sum, x) => sum + (x.value ?? 0), 0)));
  const thick = (x, scale) => x.value === null ? 5 : Math.max(1, x.value * scale);
  let low = 0, high = (base - top) / most;
  for (let n = 0; n < 24; n++) { const middle = (low + high) / 2; if (sides.every(side => side.reduce((sum, x) => sum + Math.max(row, thick(x, middle)) + 6, 0) <= base - top)) low = middle; else high = middle; }
  const placed = sides.map(side => { let y = base, at = base; return side.map(x => { const h = thick(x, low), tall = Math.max(row, h), inside = h >= row - .5; at -= h; y -= tall; const spot = { h, tall, row: y, y: inside ? y : y + (tall - h) / 2, bar: at, inside }; y -= 6; return spot; }); });
  return { placed, block, top: Math.min(...placed.flat().map(spot => spot.bar)), base, middle: width / 2 };
}

// How many people one figure stands for: a round number that keeps the crowd within what the screen can show.
export const crowdUnit = (total, most) => { for (let unit = 1; ; unit *= 10) for (const n of [1, 2, 5]) if (total / (n * unit) <= most) return n * unit; };
// Places round crowds side by side as large as they fit. The same crowds always get the same places.
export function layCrowds(sizes, width, height, hole) {
  const order = sizes.map((_, i) => i).sort((a, b) => sizes[b] - sizes[a]), total = Math.max(1, sizes.reduce((a, b) => a + b, 0));
  for (let area = Math.min(520, width * height * .9 / total); ; area *= .95) {
    const radii = sizes.map(n => Math.sqrt(n * area / Math.PI + hole * hole) + 19);
    // Equal circles never fill more than 91 percent of a space, and these must fit its edges too, so larger ones need no try.
    if (area >= 1 && radii.reduce((sum, r) => sum + Math.PI * r * r, 0) > width * height * .91) continue;
    for (let start = 0; start < 8; start++) {
    const spots = [], ratio = width / height;
    order.forEach((k, i) => { const turn = i * 2.4 + start * .8, far = Math.sqrt(i / Math.max(1, sizes.length)) * Math.min(width, height) * .5; spots[k] = [width / 2 + Math.cos(turn) * far * Math.sqrt(ratio), height / 2 + Math.sin(turn) * far / Math.sqrt(ratio)]; });
    let worst = 0;
    for (let n = 0; n < 160; n++) {
      worst = 0;
      for (let a = 0; a < spots.length; a++) for (let b = 0; b < a; b++) {
        const dx = spots[a][0] - spots[b][0], dy = spots[a][1] - spots[b][1], far = Math.hypot(dx, dy) || 1, over = radii[a] + radii[b] - far;
        if (over > 0) { worst = Math.max(worst, over); const push = over / 2 / far; spots[a][0] += dx * push; spots[a][1] += dy * push; spots[b][0] -= dx * push; spots[b][1] -= dy * push; }
      }
      spots.forEach((spot, k) => { for (const [axis, size] of [[0, width], [1, height]]) { const kept = Math.max(radii[k], Math.min(size - radii[k], spot[axis])); worst = Math.max(worst, Math.abs(kept - spot[axis]), radii[k] * 2 - size); spot[axis] = kept; } });
      if (worst < .5) break;
    }
    if (worst < .5 || area < 1) return { spots, area, radius: n => Math.sqrt(Math.max(0, n) * area / Math.PI + hole * hole), fits: worst < .5 };
    }
  }
}
const sheet = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
const stamps = new Map();
function stamp(radius, color) {
  const key = radius.toFixed(2) + color;
  if (stamps.size > 200) stamps.clear();
  if (!stamps.has(key)) { const wide = Math.ceil(radius) * 2 + 4, x = sheet(wide, wide), g = x.getContext('2d'); g.fillStyle = color; g.beginPath(); g.arc(wide / 2, wide / 2, radius, 0, 7); g.fill(); stamps.set(key, x); }
  return stamps.get(key);
}
const noise = n => { const x = Math.sin(n * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };
// The rope runs round all crowds, like a string pulled tight.
function hull(circles) {
  const points = circles.flatMap(([x, y, r]) => Array.from({ length: 72 }, (_, i) => [x + Math.cos(i / 36 * Math.PI) * r, y + Math.sin(i / 36 * Math.PI) * r])).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const half = list => { const out = []; for (const p of list) { while (out.length > 1 && (out.at(-1)[0] - out.at(-2)[0]) * (p[1] - out.at(-2)[1]) - (out.at(-1)[1] - out.at(-2)[1]) * (p[0] - out.at(-2)[0]) <= 0) out.pop(); out.push(p); } return out.slice(0, -1); };
  return [...half(points), ...half([...points].reverse())];
}

export function makeWorld(element, { onPick, tip } = {}) {
  const owner = element('h2', 'board-owner'), label = element('p', 'board-label'), number = element('p', 'board-number'), compare = element('p', 'board-compare'), usual = element('p', 'board-usual'), notes = element('div', 'board-notes'), marks = element('p', 'board-reports'), legend = element('p', 'board-note board-legend'), caption = element('p', 'board-caption');
  const drawing = svg('svg', { class: 'board-drawing', role: 'img', 'font-family': FONT }), canvas = element('canvas'), resting = element('canvas'), coming = element('canvas'), people = element('div', 'board-people', resting, coming, canvas), ring = element('div', 'board-ring', people, drawing);
  people.setAttribute('aria-hidden', 'true');
  const node = element('div', 'board-world', element('div', 'board-hero', element('div', 'board-who', owner, label), element('div', 'board-sum', number, compare, usual), element('div', 'board-rest', marks, notes, legend)), ring, caption);
  let view = null, picture = null, made = '', frame = 0, stopped = false, counting = 0, count = null, width = 0, height = 0, scale = 1;

  function roll(value, words, time) {
    time *= pace();
    cancelAnimationFrame(counting);
    const from = count;
    count = value;
    if (value === null || from === null || from === value || calm() || stopped) { number.textContent = words; return; }
    const start = performance.now(), whole = Number.isInteger(value) && Number.isInteger(from);
    // Twenty new figures a second are as many as anyone can see, and large letters are slow to lay out.
    let written = 0;
    const step = now => { if (now - written < 50 && now - start < time) { counting = requestAnimationFrame(step); return; } written = now; const t = Math.min(1, (now - start) / time), x = mix(from, value, ease(Math.max(0, t))); number.textContent = t < 1 ? say(whole ? Math.round(x) : x) : words; if (t < 1 && number.isConnected) counting = requestAnimationFrame(step); };
    counting = requestAnimationFrame(step);
  }
  // Runs one drawing from where it is to where it should be. Without motion it is there at once.
  function run(draw, time) {
    time *= pace();
    cancelAnimationFrame(frame);
    if (calm() || stopped || !time) return draw(1, 1);
    const start = performance.now(), step = now => { const t = Math.min(1, Math.max(0, (now - start) / time)); draw(t, ease(t)); if (t < 1 && node.isConnected) frame = requestAnimationFrame(step); };
    draw(0, 0);
    frame = requestAnimationFrame(step);
  }
  const answers = (group, words, opens) => {
    if (tip) { group.onpointermove = event => tip(event, words(event)); group.onpointerleave = () => tip(); }
    if (opens && onPick) { group.classList.add('opens'); group.onclick = () => { tip?.(); onPick(opens); }; }
  };
  const rowOf = band => view.rows.find(row => row.id === band.id);

  function ribbons() {
    const { bands, before } = view.series, plan = layRibbons(view.series, width, height, view.flow), { x, base, block, fan } = plan, clipId = 'reveal-' + ++clips, last = before.length - 1;
    const clip = svg('rect', { x: 0, y: 0, height, width: 0 }), trail = svg('g', { 'clip-path': 'url(#' + clipId + ')' }), front = svg('g'), axis = svg('g', { class: 'board-axis' }), start = svg('g', { class: 'board-start' });
    drawing.replaceChildren(svg('defs', {}, svg('clipPath', { id: clipId }, clip)), trail, axis, front, start);
    const curve = (from, to, k, open) => { // The outline of one band between two moments. A dashed one stays open at its ends.
      const above = [], below = [];
      for (let i = Math.floor(from); i < to; i++) for (const u of plan.steps) { const t = Math.min(to, Math.max(from, i + u)); if ((i + u < from && t === from && above.length) || (i + u > to && above.at(-1)?.startsWith(x(to).toFixed(2) + ' '))) continue; const [a, b] = plan.column(Math.min(t, i + .999999))[k], at = x(t).toFixed(2); above.push(at + ' ' + a.toFixed(2)); below.push(at + ' ' + b.toFixed(2)); }
      return 'M' + above.join('L') + (open ? 'M' : 'L') + below.reverse().join('L') + (open ? '' : 'Z');
    };
    bands.forEach((band, k) => {
      const group = svg('g');
      // Runs of one kind are one shape. The paler part ends exactly where the organization began.
      const runs = [];
      for (let i = 0; i < last; i++) {
        const kind = (band.cells[i + 1] ?? band.cells[i])?.kind;
        if (!kind) continue;
        for (const [from, to, old] of before[i] === before[i + 1] ? [[i, i + 1, before[i]]] : [[i, i + .5, before[i]], [i + .5, i + 1, before[i + 1]]]) {
          const run = runs.at(-1);
          if (run?.to === from && run.kind === kind && run.old === old) run.to = to; else runs.push({ from, to, kind, old });
        }
      }
      for (const { from, to, kind, old } of runs) group.append(svg('path', { d: curve(from, to, k, kind === 'held'), class: 'band ' + kind + (old ? ' before' : '') }));
      for (const path of group.children) paint(path, band);
      answers(group, event => {
        const box = drawing.getBoundingClientRect(), i = Math.max(0, Math.min(last, Math.round((event.clientX - box.left) / scale / x(last) * last))), cell = band.cells[i];
        return [band.name + ', ' + periodName(view.list[i]), !cell ? 'Not here' : cell.kind === 'hidden' ? 'Hidden' : cell.kind === 'held' ? 'Not in yet' : say(cell.value)];
      });
      trail.append(group);
    });
    // Years along the bottom, as many as fit.
    const step = view.list[0].length === 4 ? 1 : view.list[0][5] === 'Q' ? 4 : 12, firsts = view.list.map((p, i) => [p, i]).filter(([p], i) => step === 1 || i === 0 || p.slice(0, 4) !== view.list[i - 1].slice(0, 4));
    let taken = -Infinity;
    for (const [p, i] of firsts) if (last && x(i) - taken > 48 && (i % step === firsts.at(-1)[1] % step || i === 0) && !(i === 0 && firsts[1] && x(firsts[1][1]) < 48)) { axis.append(svg('text', { x: Math.max(12, x(i)), y: height - 8, 'text-anchor': x(i) < 24 ? 'start' : 'middle' }, p.slice(0, 4))); taken = x(i) < 24 ? 32 : x(i); }
    for (const i of view.events) if (i > 0 && before[i] === before[i - 1]) axis.append(svg('circle', { cx: (x(i) + x(i - 1)) / 2, cy: base + 7, r: 4 }));
    const begins = before.findIndex((old, i) => i && !old && before[i - 1]);
    if (begins > 0) {
      const at = x(begins - .5), top = Math.min(...plan.column(begins).map(([a]) => a), ...plan.column(begins - 1).map(([a]) => a)), words = 'Began ' + periodName(view.list[begins]), left = at > widthOf(words, 17, 700) + 24;
      start.append(svg('rect', { x: at - 4.5, y: top - 14, width: 9, height: base - top + 20, rx: 4.5 }), svg('text', left ? { x: at - 12, y: Math.max(14, top - 9), 'text-anchor': 'end' } : { x: Math.max(6, at - widthOf(words, 17, 700) / 2), y: 14 }, words));
    }
    // A name keeps one form while time runs, so it is cut for the longest figure that will stand beside it.
    const rooms = bands.map(({ cells }, k) => block - 40 - Math.max(...cells.map((cell, i) => !cell || plan.rows(i, i)[k].h >= 74 ? 0 : widthOf(cell.kind === 'hidden' ? 'Hidden' : cell.kind === 'held' ? 'not in yet' : say(cell.value), 17, 800) + 8)));
    let shown = null, time = null;
    const labels = bands.map(band => {
      const line = svg('path', { class: 'band' }), name = svg('text', { class: 'band-name' }), value = svg('text', { class: 'band-value' }), hit = svg('rect', { class: 'hit' }), group = svg('g', { class: 'field' }, line, name, value, hit);
      paint(line, band);
      front.append(group);
      return { group, line, name, value, hit };
    });
    function draw(t, rows) {
      const edge = x(t);
      clip.setAttribute('width', Math.max(0, edge + 1));
      start.style.opacity = begins > 0 && t >= begins - .5 ? 1 : 0;
      labels.forEach(({ group, line, name, value, hit }, k) => {
        const row = rows[k];
        group.style.display = row ? '' : 'none';
        if (!row) return;
        const inside = row.h >= ROW - .5, left = edge + fan, y = inside ? row.row : row.row + (row.tall - row.h) / 2, bend = (a, b) => 'C' + (edge + fan / 2) + ' ' + a + ' ' + (edge + fan / 2) + ' ' + b + ' ' + left + ' ' + b, end = inside ? left + block + 3 : left + 14, late = group.classList.contains('held');
        line.setAttribute('d', 'M' + (edge - 1) + ' ' + row.y + 'H' + edge + bend(row.y, y) + 'H' + end + 'V' + (y + row.h) + 'H' + left + 'C' + (edge + fan / 2) + ' ' + (y + row.h) + ' ' + (edge + fan / 2) + ' ' + (row.y + row.h) + ' ' + edge + ' ' + (row.y + row.h) + 'H' + (edge - 1) + (late ? '' : 'Z'));
        const tall = row.h >= 74, middle = row.row + row.tall / 2, big = tall ? fit(value.textContent, Math.min(46, row.h * .42), block - 28) : 0, start = left + (inside ? 12 : 22);
        name.setAttribute('x', start); name.setAttribute('y', tall ? middle - big * .32 : middle + 5.5);
        value.setAttribute('x', tall ? start : left + block - 16); value.setAttribute('y', tall ? middle + big * .68 : middle + 5.5);
        value.setAttribute('text-anchor', tall ? 'start' : 'end'); value.style.fontSize = (tall ? big : 17) + 'px';
        for (const [key, size] of Object.entries({ x: edge, y: row.row, width: fan + block, height: row.tall })) hit.setAttribute(key, size);
        group.classList.toggle('inside', inside);
      });
      shown = rows;
    }
    function write() {
      const now = view.index;
      bands.forEach((band, k) => {
        const cell = band.cells[now], row = rowOf(band), { group, line, name, value } = labels[k], late = cell?.kind === 'held', draft = row?.state === 'draft', words = band.color < 0 ? '' : cell?.kind === 'hidden' ? 'Hidden' : late ? 'not in yet' : cell ? say(cell.value) : '';
        value.textContent = words;
        const room = rooms[k], full = band.name + (draft ? ', draft' : '');
        name.textContent = widthOf(full, 17, 600) <= room ? full : short(band.name, 17, 600, room);
        group.setAttribute('class', 'field ' + (cell?.kind ?? '') + (before[now] ? ' before' : '') + (row?.fresh ? ' fresh' : ''));
        line.setAttribute('class', 'band ' + (cell?.kind ?? '') + (before[now] ? ' before' : ''));
        group.style.setProperty('--on', before[now] || late ? '#f3f1ec' : colorOf(band)[1]);
        answers(group, () => [band.name, words || 'Together', row?.compare, row?.usual], row?.opens && band.id);
      });
    }
    return {
      go(ms, from) {
        write();
        const goal = view.index, target = plan.rows(goal, goal), begin = time ?? goal;
        // New figures change the front in place, so a report that arrives is seen to grow.
        if (from?.length === target.length && time === null) run((t, e) => { time = goal; draw(goal, target.map((row, k) => row && from[k] ? Object.fromEntries(Object.keys(row).map(key => [key, mix(from[k][key], row[key], e)])) : row)); }, 1600);
        else run((t, e) => { time = mix(begin, goal, view.pace ? t : e); draw(time, t < 1 ? plan.rows(time, goal) : target); }, begin === goal ? 0 : ms);
      },
      rows: () => shown,
    };
  }
  function crossing() {
    const { added, subtracted, net, gap } = view.series, room = Math.max(11, -parseFloat(getComputedStyle(ring).marginRight) / scale || 0), text = width < 700 ? 14 : 17, clipId = 'reveal-' + ++clips;
    // The difference closes the sum, so both sides are as thick as each other. It is left out when a figure is hidden or missing.
    const rest = gap === null ? [] : [{ label: 'Growth', value: Math.max(0, net), kind: 'rest' }, { label: 'Decrease', value: Math.max(0, -net), kind: 'rest' }], odd = value => value > 0 ? [{ label: 'Not explained', value, kind: 'held' }] : [];
    // A side with a hidden figure has no total, because the total would look complete.
    const sum = (name, side, i) => name + (side.some(x => x.value === null) ? '' : ' ' + say(view.series.totals[i]));
    const order = side => side.filter(x => x.value !== 0).sort((a, b) => (b.value ?? 0) - (a.value ?? 0));
    const sides = [[...order(added).map(x => ({ ...x, kind: 'added' })), ...odd(gap), ...rest.slice(1).filter(x => x.value)], [...rest.slice(0, 1).filter(x => x.value), ...order(subtracted).map(x => ({ ...x, kind: 'subtracted' })), ...odd(-gap)]];
    const { placed, block, top, base, middle } = layCrossing(sides, width, height), clip = svg('rect', { x: 0, y: 0, height, width: 0 }), all = svg('g', { 'clip-path': 'url(#' + clipId + ')' });
    drawing.replaceChildren(svg('defs', {}, svg('clipPath', { id: clipId }, clip)), all);
    sides.forEach((side, s) => side.forEach((x, k) => {
      const { h, tall, row, y, bar, inside } = placed[s][k], flip = v => s ? width - v : v, words = x.value === null ? 'Hidden' : say(x.value), stub = inside ? -4 : block - 14, end = middle - 4, bend = (end + block) / 2, narrow = tall < 74 && width < 700 || tall >= 74, big = tall >= 74 ? fit(words, Math.min(46, h * .42), block - room) : 17, center = row + tall / 2;
      const path = svg('path', { class: 'stream ' + x.kind, d: 'M' + flip(end) + ' ' + bar + 'C' + flip(bend) + ' ' + bar + ' ' + flip(bend) + ' ' + y + ' ' + flip(block) + ' ' + y + 'H' + flip(stub) + 'V' + (y + h) + 'H' + flip(block) + 'C' + flip(bend) + ' ' + (y + h) + ' ' + flip(bend) + ' ' + (bar + h) + ' ' + flip(end) + ' ' + (bar + h) + (x.kind === 'held' ? '' : 'Z') });
      // Names start at the outer edge on the left, and end at it on the right.
      const space = block - room - (inside ? 8 : 24), name = svg('text', { class: 'band-name', x: flip(room), y: narrow ? center - big * .32 : center + 5.5, 'text-anchor': s ? 'end' : 'start' }, short(x.label, text, 600, narrow ? space : space - widthOf(words, 17, 800) - 10));
      name.style.fontSize = text + 'px';
      const value = svg('text', { class: 'band-value', x: flip(narrow ? room : block - (inside ? 8 : 24)), y: narrow ? center + big * .78 : center + 5.5, 'text-anchor': narrow === Boolean(s) ? 'end' : 'start' }, words);
      value.style.fontSize = big + 'px';
      const group = svg('g', { class: 'field ' + x.kind + (inside ? ' inside' : '') }, path, name, value, svg('rect', { class: 'hit', x: s ? middle : 0, y: row, width: middle, height: tall }));
      answers(group, () => [x.label, words]);
      all.append(group);
    }));
    all.append(svg('g', { class: 'board-start' }, svg('rect', { x: middle - 4.5, y: top - 8, width: 9, height: base - top + 12, rx: 4.5 })),
      svg('text', { class: 'side-name', x: room, y: 20 }, sum('Added', added, 0)), svg('text', { class: 'side-name', x: width - room, y: 20, 'text-anchor': 'end' }, sum('Subtracted', subtracted, 1)));
    let done = false;
    return { go(ms) { if (done && !view.pace) return clip.setAttribute('width', width); run((t, e) => { clip.setAttribute('width', width * e); done = t === 1; }, ms); }, rows: () => null };
  }

  function gathering() {
    const list = view.series.bands.filter(band => band.color >= 0), joined = cell => cell?.kind === 'in' ? Math.max(0, cell.value) : 0;
    // Only shown figures are added, so a hidden count stays hidden.
    const totals = list.map(({ cells }) => { let sum = 0; return cells.map(cell => sum += joined(cell)); }), since = periodName(view.list[Math.max(0, view.list.findIndex((_, i) => list.some(band => joined(band.cells[i]))))]);
    const sizes = totals.map(total => total.at(-1)), hole = Math.min(54, Math.sqrt(width * height) / (list.length > 5 ? 11 : 9)), unit = crowdUnit(sizes.reduce((a, b) => a + b, 0), Math.min(1100, width * height / 330)), plan = layCrowds(sizes.map(n => n / unit), width, height, hole), size = Math.sqrt(plan.area) * .47;
    const looks = list.map(band => { const [color] = colorOf(band); return [color, tone(color, 22, .6)]; });
    const g = canvas.getContext('2d'), usual = Math.max(11, Math.min(15, hole * .3)), rope = svg('path', { class: 'board-rope', pathLength: 1 });
    const fields = list.map((band, k) => {
      const longest = Math.max(...band.name.split(' ').map(word => widthOf(word, usual, 650))), name = Math.max(usual * .72, Math.min(usual, usual * hole * 1.75 / longest));
      const [x, y] = plan.spots[k], rows = lines(band.name, name, 650, hole * 1.75, 3), text = svg('text', { class: 'crowd-name', 'text-anchor': 'middle' }), value = svg('tspan', { x, class: 'crowd-value' });
      text.append(...rows.map((row, i) => svg('tspan', { x, y: y + (i - rows.length / 2) * name * 1.1 + 1 }, row)), value); value.setAttribute('y', y + (rows.length / 2) * name * 1.1 + usual * .85);
      text.style.fontSize = name + 'px'; value.style.fontSize = usual * 1.6 + 'px';
      const group = svg('g', { class: 'field' }, svg('circle', { class: 'hit', cx: x, cy: y, r: plan.radius(sizes[k] / unit) }), text);
      return { group, value };
    });
    drawing.replaceChildren(rope, ...fields.map(field => field.group));
    let old = list.map(() => ({ all: 0, late: false })), tied = false;
    return {
      go(ms, from) {
        if (from?.old.length === old.length) ({ old, tied } = from);
        paint(ms);
      },
      rows: () => ({ old, tied }),
    };
    function paint(ms) {
      const now = view.index, goal = list.map((band, k) => {
        const cell = band.cells[now], fresh = Math.round(joined(cell) / unit);
        return { here: Boolean(cell), all: Math.max(fresh, Math.round(totals[k][now] / unit)), fresh, late: cell?.kind === 'held' };
      }), from = old;
      old = goal;
      fields.forEach(({ group, value }, k) => {
        const band = list[k], cell = band.cells[now], row = rowOf(band), words = !cell ? '' : cell.kind === 'held' ? 'not in yet' : cell.kind === 'hidden' ? 'Hidden' : say(cell.value);
        group.style.display = goal[k].here ? '' : 'none';
        group.setAttribute('class', 'field' + (row?.fresh ? ' fresh' : '') + (goal[k].late ? ' late' : ''));
        value.textContent = words;
        value.style.fontSize = Math.min(usual * 1.6, usual * 1.6 * hole * 1.65 / widthOf(words, usual * 1.6, 800)) + 'px';
        answers(group, () => [band.name, words, row?.compare, row?.usual], row?.opens && band.id);
      });
      legend.textContent = (unit === 1 ? 'Each dot is one person.' : 'One dot stands for about ' + say(unit) + ' people.') + ' Strong color: ' + view.period + '.' + (since === view.period ? '' : ' Pale: everyone before, since ' + since + '.');
      const around = goal.map((field, k) => field.here && [...plan.spots[k], plan.radius(field.all) + 13]).filter(Boolean), tie = !view.loose && around.length > 1;
      rope.setAttribute('d', tie ? 'M' + hull(around).map(p => p.map(v => v.toFixed(1)).join(' ')).join('L') + 'Z' : '');
      rope.classList.toggle('tie', tie && !tied && !stopped); tied = tie;
      // The people already here stand still, so they are drawn once, on layers of their own. Only those who join are drawn for every frame.
      // One finished dot is stamped for each person, because a thousand outlines take too long.
      const k = canvas.width / width, near = Math.min(width, height) * .3, dot = size * .84 * k, still = resting.getContext('2d'), arriving = coming.getContext('2d'), joining = [];
      resting.width = coming.width = canvas.width; resting.height = coming.height = canvas.height;
      goal.forEach((field, n) => {
        if (!field.here) return;
        const [cx, cy] = plan.spots[n], first = field.all - field.fresh, strong = field.late ? .38 : 1, pale = stamp(dot, looks[n][1]), own = stamp(dot * 1.08, looks[n][0]);
        still.globalAlpha = arriving.globalAlpha = strong;
        for (let j = 0; j < field.all; j++) {
          const across = Math.cos(j * 2.39996), down = Math.sin(j * 2.39996), far = plan.radius(j + .5);
          if (j >= first) joining.push([own, cx, cy, across, down, far, noise(j + n * 999) * .6]);
          else { const x = (cx + across * far) * k - pale.width / 2, y = (cy + down * far) * k - pale.width / 2; (j < from[n].all ? still : arriving).drawImage(pale, x, y); }
        }
      });
      run(t => {
        g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.clearRect(0, 0, canvas.width, canvas.height);
        coming.style.opacity = t;
        for (const [own, cx, cy, across, down, far, late] of joining) {
          const part = Math.min(1, Math.max(0, t * 1.6 - late)), out = far + (1 - ease(part)) * near;
          g.globalAlpha = Math.min(1, part * 3); g.drawImage(own, (cx + across * out) * k - own.width / 2, (cy + down * out) * k - own.width / 2);
        }
        g.globalAlpha = 1;
      }, ms);
    }
  }

  function draw(ms) {
    if (!view || !width) return;
    const key = [view.key, view.kind, width, height].join('|'), same = made === key && picture?.series === view.series;
    if (!same) {
      const from = made === key ? picture.rows() : null;
      cancelAnimationFrame(frame);
      people.hidden = view.kind !== 'gathering';
      drawing.setAttribute('viewBox', '0 0 ' + width + ' ' + height);
      picture = Object.assign(({ gathering, crossing })[view.kind]?.() ?? ribbons(), { series: view.series });
      made = key;
      picture.go(ms, from);
    } else picture.go(ms);
  }
  // The drawing is made for the space it has, so words keep their size on a phone and on a wall.
  const measure = time => {
    const w = ring.clientWidth, h = ring.clientHeight;
    if (!w || !h) return;
    scale = Math.max(.9, Math.min(w / (w > h * 1.3 ? 980 : 560), h / 430));
    const first = !width;
    if (Math.abs(w / scale - width) < 1 && Math.abs(h / scale - height) < 1) return;
    width = w / scale; height = h / scale;
    const sharp = Math.min(2, devicePixelRatio || 1);
    canvas.width = Math.round(w * sharp); canvas.height = Math.round(h * sharp);
    draw(time ?? (first ? 1700 : 0));
    return true;
  };
  new ResizeObserver(() => { measure(); }).observe(ring);

  function show(next) {
    view = next;
    owner.textContent = view.name;
    label.textContent = view.label + ', ' + view.period.replace(' ', '\u00a0');
    number.style.setProperty('--fit', Math.min(1, 7.5 / view.words.length));
    if (view.from !== undefined) count = view.from;
    roll(view.value, view.words, view.from === undefined ? view.pace ?? 600 : 2600);
    marks.replaceChildren(...(view.reports.length > 1 ? [...(view.reports.length <= 24 ? view.reports.map(state => element('i', state ? 'in' : '')) : []), element('span', '', view.reports.filter(Boolean).length + ' of ' + view.reports.length + ' reports in')] : []));
    compare.textContent = view.compare; usual.textContent = view.pace ? '' : view.usual ?? ''; legend.textContent = '';
    notes.replaceChildren(...view.notes.map(note => element('p', 'board-note', note + '.')));
    caption.textContent = view.caption ?? '';
    node.dataset.kind = view.kind;
    drawing.setAttribute('aria-label', view.label + ', ' + view.period + '. ' + view.rows.map(row => row.name + ': ' + shownValue(row)).join('; '));
    const time = view.pace ?? (view.kind === 'gathering' ? 1700 : 600);
    if (!measure(time)) draw(time);
  }
  return { node, show, still(on) { stopped = on; node.classList.toggle('still', on); if (on) draw(0); } };
}
