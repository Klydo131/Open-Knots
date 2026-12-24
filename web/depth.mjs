// One picture that can be turned: columns in 3D to see the shape, and the same figures from above in 2D to read them.
// There is no perspective. A column at the back is as tall as one of the same figure in front, so heights can be compared from every side.
const RAD = Math.PI / 180, TURN = 70, clamp = (v, low, high) => Math.min(high, Math.max(low, v));
export const DEPTH_ROWS = 8, DEPTH_COLUMNS = 40;
export const SHAPE = { turn: -26, tilt: 28 };
// Several rows are read from above, as a table. One row is read from the front, as ordinary columns.
export const flat = rows => rows > 1 ? { turn: 0, tilt: 90 } : { turn: 0, tilt: 0 };
export const angles = (turn, tilt) => ({ turn: clamp(Number.isFinite(turn) ? turn : SHAPE.turn, -TURN, TURN), tilt: clamp(Number.isFinite(tilt) ? tilt : SHAPE.tilt, 0, 90) });

const parts = color => [1, 3, 5].map(i => parseInt(color.slice(i, i + 2), 16));
const mix = (a, b, t) => { const x = parts(a), y = parts(b); return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
const light = color => { const [r, g, b] = parts(color).map(v => (v /= 255) <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * r + .7152 * g + .0722 * b; };
const step = (v, from, to) => { const t = clamp((v - from) / (to - from), 0, 1); return t * t * (3 - 2 * t); };
const shape = (points, open) => [...points.map((p, i) => [i ? 'L' : 'M', ...p]), ...(open ? [] : [['Z']])];

// Shapes and words in inches, as every drawing here. "cells" holds one list for each row; a cell is a number, null for no figure, or 'hidden'.
export function depthParts({ rows, columns, cells, turn, tilt, w, h, title = '', colors, show, cut, mark = -1, floor = .5, size = Math.min(14, Math.max(10, h * 2.6)) }) {
  const paths = [], texts = [], many = columns.length, a = turn * RAD, e = tilt * RAD, known = cells.flat().filter(v => typeof v === 'number'), top = Math.max(0, ...known);
  const rough = (top || 1) / 3, power = 10 ** Math.floor(Math.log10(rough)), gap = [1, 2, 5, 10].find(n => n * power >= rough) * power, high = Math.max(top, gap) || 1;
  // The floor is about half as deep as it is wide, whatever the table. A place that is taller than wide asks for more.
  const deep = clamp(many * floor / rows.length, .55, 2.4), across = many, back = deep * rows.length, tall = across * .32, from = step(tilt, 55, 88);
  const wide = .66 + .29 * from, thick = Math.min(deep * wide, 1.1 + (deep * wide - 1.1) * from), see = ([x, y, z]) => [x * Math.cos(a) + z * Math.sin(a), (z * Math.cos(a) - x * Math.sin(a)) * Math.sin(e) - y * Math.cos(e)];
  const letter = size * .0079, longest = list => Math.max(0, ...list.map(t => t.length)), solo = rows.length === 1;
  const names = solo ? 0 : Math.min(w * (w < 6 ? .34 : .26), longest(rows) * letter + .2), walls = tilt < 62, ticks = [], room = Math.max(names, walls ? longest([show(high)]) * letter + .2 : .1), right = turn > 6, share = step(turn, 0, 12);
  for (let v = gap; v <= high * 1.001; v += gap) ticks.push(Number(v.toPrecision(12)));
  const box = { x: .1 + (room - .1) * share, y: title ? .55 : .12, w: w - room - .1, h: h - (title ? .55 : .12) - size / 40 };
  const corners = [0, tall].flatMap(y => [[0, y, 0], [across, y, 0], [0, y, back], [across, y, back]].map(see)), low = [0, 1].map(k => Math.min(...corners.map(p => p[k]))), wideAll = [0, 1].map(k => Math.max(...corners.map(p => p[k])) - low[k]);
  // From the front, columns may be as tall as the space. Otherwise the picture keeps its shape.
  const scale = Math.min(box.w / wideAll[0], box.h / (wideAll[1] || 1)), stretch = 1 + (box.w / wideAll[0] / scale - 1) * (tilt < 1 || tilt > 89 ? 1 : 0), left = box.x + (box.w - wideAll[0] * scale * stretch) / 2, over = box.y + (box.h - wideAll[1] * scale) / 2;
  const at = p => { const [x, y] = see(p); return [left + (x - low[0]) * scale * stretch, over + (y - low[1]) * scale]; };
  const line = (points, color = colors.line, thin = .01) => paths.push({ color, line: thin, d: shape(points.map(at), true) });
  const word = (text, [x, y], align = 'center', more) => { const long = Math.max(.3, text.length * letter + .06); texts.push({ text, x: align === 'center' ? x - long / 2 : align === 'right' ? x - long : x, y: y - size / 120, w: long, size, bold: false, align, ...more }); };

  // The floor, and lines on the two walls behind that say how high a figure is.
  for (let c = 0; c <= many; c++) if (c % Math.ceil(many / 14) === 0 || c === many) line([[c, 0, 0], [c, 0, back]]);
  for (let r = 0; r <= rows.length; r++) line([[0, 0, r * deep], [across, 0, r * deep]]);
  const side = right ? 0 : across;
  if (walls) for (const v of ticks) {
    const y = v / high * tall;
    line([[0, y, 0], [across, y, 0]]);
    const end = at([side, y, 0]);
    word(show(v), [end[0] + (right ? -.08 : .08), end[1]], right ? 'right' : 'left', { size: Math.max(8, size * .85) });
  }

  const dy = (deep - thick) / 2, dx = (1 - wide) / 2, tile = scale * stretch * wide, print = Math.min(size, (tile - .05) / Math.max(1, longest(known.map(show))) / .0082, scale * thick * Math.sin(e) * 40);
  let crown = null;
  rows.forEach((_, r) => {
    for (let k = 0; k < many; k++) {
      const c = turn > 0 ? many - 1 - k : k, value = cells[r][c], x = c + dx, z = r * deep + dy, X = x + wide, Z = z + thick, cell = [r, c];
      const face = (points, color, more) => paths.push({ color, d: shape(points.map(at)), row: solo || mark >= 0 ? c : undefined, cell, ...more });
      if (typeof value !== 'number') { paths.push({ color: colors.line, line: .015, d: shape([[x, 0, z], [X, 0, z], [X, 0, Z], [x, 0, Z]].map(at)), cell }); if (from === 1) word(value === 'hidden' ? 'hidden' : '\u2013', at([c + .5, 0, z + thick / 2]), 'center', { size: Math.min(size, value === 'hidden' ? tile / .06 / 7 : size) }); continue; }
      const y = Math.max(value / high * tall, tall * .004), color = mark >= 0 ? c === mark ? colors.high : colors.low : mix(colors.low, colors.high, value / high);
      if (tilt < 89.5) {
        if (Math.abs(turn) > .5) { const s = turn < 0 ? X : x; face([[s, 0, z], [s, y, z], [s, y, Z], [s, 0, Z]], mix(color, colors.shade, .5)); }
        face([[x, 0, Z], [x, y, Z], [X, y, Z], [X, 0, Z]], mix(color, colors.shade, .26 * step(tilt, 0, 10)));
      }
      if (tilt > .5) face([[x, y, z], [X, y, z], [X, y, Z], [x, y, Z]], color);
      if (from === 1 && print >= 6.5) word(show(value), at([c + .5, y, z + thick / 2]), 'center', { size: print, bold: true, color: light(color) > .18 ? '#0b1230' : '#ffffff' });
      else if (!from && value === top && !crown) crown = [show(value), at([c + .5, y, z + thick / 2]), color];
      if (!tilt && (tile > longest(known.map(show)) * letter)) word(show(value), [at([c + .5, y, Z])[0], at([c + .5, y, Z])[1] - size / 90], 'center', { bold: true });
    }
  });
  if (crown && tilt) word(crown[0], [crown[1][0], crown[1][1] - size / 80 - scale * thick * Math.sin(e) / 2], 'center', { bold: true });
  if (!solo) rows.forEach((name, r) => { const [x, y] = at([side, 0, (r + .5) * deep]); word(cut(name, Math.max(3, Math.floor(names / letter))), [x + (right ? -.1 : .1), y + size / 72 * Math.abs(Math.sin(a)) * Math.sin(e) * 1.6], right ? 'right' : 'left'); });
  // As many names along the front as fit side by side.
  const pitch = Math.abs(at([1, 0, back])[0] - at([0, 0, back])[0]), chars = Math.min(24, longest(columns), Math.max(14, Math.floor((pitch - .1) / letter))), every = Math.max(1, Math.ceil((chars * letter + .12) / pitch));
  columns.forEach((name, c) => { if ((many - 1 - c) % every) return; const [x, y] = at([c + .5, 0, back]); word(cut(name, chars), [x, y + size / 62], 'center', { bold: c === mark }); });
  if (title) texts.push({ text: cut(title, Math.floor(w * 72 / 18 / .56)), x: 0, y: .04, w, size: 18, bold: true, align: 'center' });
  return { paths, texts };
}

const NS = 'http://www.w3.org/2000/svg';
const node = (tag, attributes, text) => { const x = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(attributes)) if (v !== undefined) x.setAttribute(k, v); if (text !== undefined) x.textContent = text; return x; };
// Drawing into the picture that is already there changes only what is different, which keeps turning smooth.
const kept = new WeakMap();
export function depthSvg({ paths, texts }, w, h, ink, font = 'Arial, sans-serif', into) {
  const svg = into ?? node('svg', {}), old = kept.get(svg) ?? [], next = [
    ['svg', { viewBox: `0 0 ${w * 72} ${h * 72}` }],
    ...paths.map(p => ['path', { d: p.d.map(([c, ...n]) => c + n.map(v => (v * 72).toFixed(1)).join(' ')).join(''), 'data-cell': p.cell, 'data-row': p.row, fill: p.line ? 'none' : p.color, stroke: p.line ? p.color : undefined, 'stroke-width': p.line ? p.line * 72 : undefined }]),
    ...texts.map(t => ['text', { x: (((t.align === 'center' ? t.w / 2 : t.align === 'right' ? t.w : 0) + t.x) * 72).toFixed(1), y: (t.y * 72 + t.size * .92).toFixed(1), 'font-size': t.size, 'font-weight': t.bold ? 700 : 400, 'font-family': font, 'text-anchor': { center: 'middle', right: 'end' }[t.align] ?? 'start', fill: t.color ?? ink }, t.text])];
  next.forEach(([tag, attributes, words], i) => {
    const was = old[i], x = !i ? svg : was?.[0] === tag ? svg.childNodes[i - 1] : node(tag, {}), before = was?.[0] === tag ? was[1] : {};
    for (const [k, v] of Object.entries(attributes)) if (v !== before[k]) { if (v === undefined) x.removeAttribute(k); else x.setAttribute(k, v); }
    if (words !== undefined && (was?.[0] !== tag || was[2] !== words)) x.textContent = words;
    if (i && x.parentNode !== svg) { const there = svg.childNodes[i - 1]; if (there) there.replaceWith(x); else svg.append(x); }
  });
  while (svg.childNodes.length > next.length - 1) svg.lastChild.remove();
  kept.set(svg, next);
  return svg;
}

// Lets people turn a picture with a mouse, a finger or the arrow keys, and go between 3D and 2D. "draw" makes the picture for an angle, into the last one when it gets it.
export function turnable({ draw, rows, shape = SHAPE, start = shape, tip, calm = () => false, onTurn }) {
  let at = { ...start }, frame = 0, soon = 0, moved = false, picture;
  const box = (name, ...inside) => { const x = document.createElement('div'); x.className = name; x.append(...inside); return x; };
  const button = (words, task) => { const x = document.createElement('button'); x.type = 'button'; x.className = 'action'; x.textContent = words; x.onclick = () => { task(); onTurn?.(); }; return x; };
  const holder = box('depth-view'), shapeButton = button('3D shape', () => to(shape)), flatButton = button('2D figures', () => to(flat(rows()))), root = box('depth', holder, box('depth-switch', shapeButton, flatButton));
  const same = (a, b) => Math.abs(a.turn - b.turn) < .5 && Math.abs(a.tilt - b.tilt) < .5;
  const redraw = () => { const now = draw(at, picture); if (now !== picture) holder.replaceChildren(picture = now); const level = same(at, flat(rows())); flatButton.setAttribute('aria-pressed', String(level)); shapeButton.setAttribute('aria-pressed', String(!level)); };
  // However often a finger reports, there is one drawing for each frame.
  const later = () => { soon ||= requestAnimationFrame(() => { soon = 0; redraw(); }); };
  const stop = () => { cancelAnimationFrame(frame); frame = 0; };
  // The picture tilts from one view into the other, so that people see which column became which cell.
  function to(goal, time = 900) {
    stop(); tip?.();
    const from = { ...at }, begin = performance.now();
    if (calm() || !time) { at = { ...goal }; redraw(); return; }
    const tick = now => { const t = clamp((now - begin) / time, 0, 1), k = t * t * (3 - 2 * t); at = t < 1 ? { turn: from.turn + (goal.turn - from.turn) * k, tilt: from.tilt + (goal.tilt - from.tilt) * k } : { ...goal }; redraw(); if (t < 1 && root.isConnected) frame = requestAnimationFrame(tick); };
    frame = requestAnimationFrame(tick);
  }
  const by = (x, y) => { stop(); at = angles(at.turn + x, at.tilt + y); if (rows() > 1) at.tilt = Math.max(8, at.tilt); later(); onTurn?.(); };
  holder.tabIndex = 0; holder.setAttribute('role', 'group'); holder.setAttribute('aria-label', 'Picture that can be turned with the arrow keys');
  holder.onkeydown = event => { const way = { ArrowLeft: [-6, 0], ArrowRight: [6, 0], ArrowUp: [0, 6], ArrowDown: [0, -6] }[event.key]; if (way) { event.preventDefault(); event.stopPropagation(); by(...way); } };
  holder.onpointerdown = event => {
    if (event.button) return;
    let last = [event.clientX, event.clientY]; moved = false;
    holder.setPointerCapture(event.pointerId);
    holder.onpointermove = e => { const x = e.clientX - last[0], y = e.clientY - last[1]; if (!moved && Math.hypot(x, y) < 5) return; moved = true; tip?.(); last = [e.clientX, e.clientY]; by(-x * .35, y * .3); };
    holder.onpointerup = holder.onpointercancel = () => { holder.onpointermove = say; holder.onpointerup = holder.onpointercancel = null; };
  };
  const say = event => { const cell = document.elementFromPoint(event.clientX, event.clientY)?.dataset?.cell; tip?.(cell ? event : undefined, cell?.split(',').map(Number)); };
  holder.onpointermove = say; holder.onpointerleave = () => tip?.();
  root.onclick = event => { event.stopPropagation(); if (!moved && holder.contains(event.target)) say(event); moved = false; };
  redraw();
  return { node: root, redraw, to, stop, get angle() { return at; } };
}
