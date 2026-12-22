// The living picture of a union: fields tied to it by ropes, over the coast that Story mode uses.
// Motion follows the figures. It settles on its own, stops with still(), and is left out when the device asks for less motion.
import { say } from './history.mjs';
import { landscape } from './journey.mjs';

export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
export function svg(tag, attributes = {}, ...children) {
  const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, value);
  node.append(...children);
  return node;
}
function words(name, most = 16) {
  const lines = [''];
  for (const word of name.split(' ')) { if (lines.at(-1) && (lines.at(-1) + ' ' + word).length > most) lines.push(word); else lines[lines.length - 1] = (lines.at(-1) + ' ' + word).trim(); }
  // Long names often share a beginning, so the ending stays.
  return lines.length > 2 ? [lines[0] + ' …', lines.at(-1)] : lines;
}
export const shownValue = row => row.hidden ? 'Hidden' : row.value === null || row.value === undefined ? 'Not in yet' : say(row.value);

// One light stands for a round number of people, so a full stream is never more than about 140 lights.
export const lightUnit = total => { for (let unit = 1; ; unit *= 10) for (const n of [1, 2, 5]) if (total / (n * unit) <= 140) return n * unit; };

const bend = (a, b, c, t) => (1 - t) ** 2 * a + 2 * (1 - t) * t * b + t * t * c;
// Two strands that cross each other, like a laid rope. A field that has not joined yet hangs loose.
function strand({ from, mid, to }, side, loose) {
  const length = Math.hypot(to[0] - from[0], to[1] - from[1]), turns = Math.max(3, Math.round(length / (loose ? 46 : 17)));
  let path = '';
  for (let i = 0, n = turns * 6; i <= n; i++) {
    const t = i / n, x = bend(from[0], mid[0], to[0], t), y = bend(from[1], mid[1], to[1], t);
    const dx = 2 * (1 - t) * (mid[0] - from[0]) + 2 * t * (to[0] - mid[0]), dy = 2 * (1 - t) * (mid[1] - from[1]) + 2 * t * (to[1] - mid[1]), size = Math.hypot(dx, dy) || 1;
    const off = side * Math.sin(t * turns * Math.PI) * (loose ? 7 : 3);
    path += (i ? 'L' : 'M') + (x - dy / size * off).toFixed(1) + ' ' + (y + dx / size * off).toFixed(1);
  }
  return path;
}

let made = 0;
export function makeWorld(element, { width, height, onPick, tip }) {
  const id = 'knot-fill-' + ++made, kept = new Map();
  const owner = element('h2', 'board-owner'), label = element('p', 'board-label'), number = element('p', 'board-number'), compare = element('p', 'board-compare'), notes = element('div', 'board-notes'), marks = element('p', 'board-reports'), legend = element('p', 'board-note'), caption = element('p', 'board-caption'), ghost = element('p', 'board-ghost');
  const ropes = svg('g'), dots = svg('g'), names = svg('g'), middle = svg('text', { class: 'knot-name', 'text-anchor': 'middle' }), core = svg('circle', { class: 'knot-center', r: 50, cx: width / 2, cy: height / 2 });
  const drawing = svg('svg', { viewBox: '0 0 ' + width + ' ' + height, class: 'knots', role: 'img' },
    svg('defs', {}, svg('radialGradient', { id, cx: '35%', cy: '30%', r: '75%' }, svg('stop', { offset: 0, class: 'knot-shine' }), svg('stop', { offset: 1, class: 'knot-shade' }))),
    ropes, svg('circle', { class: 'knot-ripple', r: 50, cx: width / 2, cy: height / 2 }), dots, svg('g', {}, core, middle), names);
  const canvas = element('canvas', 'board-lights'), ring = element('div', 'board-ring', drawing, canvas), backdrop = element('div', 'board-backdrop', landscape(1280, 720));
  ghost.setAttribute('aria-hidden', 'true'); canvas.setAttribute('aria-hidden', 'true'); backdrop.setAttribute('aria-hidden', 'true');
  ring.style.aspectRatio = width + ' / ' + height;
  ring.style.setProperty('--shape', width / height);
  canvas.width = width * 2; canvas.height = height * 2;
  const node = element('div', 'board-world', backdrop, ghost, element('div', 'board-hero', owner, label, number, compare, marks, notes, legend), ring, caption);
  let rows = [], sparks = [], running = 0, stopped = false, counting = 0, count = null;

  const sprite = color => { const dot = element('canvas'), g = dot.getContext('2d'); dot.width = dot.height = 32; const glow = g.createRadialGradient(16, 16, 1, 16, 16, 16); glow.addColorStop(0, '#fff'); glow.addColorStop(.25, color); glow.addColorStop(1, color + '00'); g.fillStyle = glow; g.fillRect(0, 0, 32, 32); return dot; };
  const sprites = { usual: sprite('#7ff0d6'), fresh: sprite('#ffcf7a') };
  function flow(only) {
    cancelAnimationFrame(running); sparks = [];
    const list = rows.filter(row => row.value > 0 && !row.hidden && (!only || row.fresh)), total = list.reduce((sum, row) => sum + row.value, 0);
    canvas.getContext('2d').clearRect(0, 0, canvas.width, canvas.height);
    legend.textContent = '';
    if (!total || calm()) return;
    const unit = lightUnit(total);
    for (const row of list) for (let i = 0, n = Math.round(row.value / unit); i < n; i++) sparks.push({ route: kept.get(row.id).route, at: (i + Math.random()) / n * 5200, sway: (Math.random() - .5) * 16, sort: row.fresh ? 'fresh' : 'usual' });
    legend.textContent = 'Each light stands for ' + (unit === 1 ? 'one.' : 'about ' + say(unit) + '.');
    let time = 0, last = performance.now();
    const step = now => {
      if (!canvas.isConnected) return;
      // A hidden tab must not jump ahead when it comes back.
      if (!stopped) time += Math.min(50, now - last);
      last = now;
      const g = canvas.getContext('2d');
      g.clearRect(0, 0, canvas.width, canvas.height);
      g.globalCompositeOperation = 'lighter';
      let left = false;
      for (const { route, at, sway, sort } of sparks) {
        const t = (time - at) / 1500;
        if (t < 1) left = true;
        if (t <= 0 || t >= 1) continue;
        const e = t * t * (3 - 2 * t) * route.rim, wave = Math.sin(e / route.rim * Math.PI) * sway, size = 13 + 7 * Math.sin(t * Math.PI);
        g.globalAlpha = Math.min(1, 4 * t, 4 * (1 - t));
        g.drawImage(sprites[sort], (bend(route.to[0], route.mid[0], route.from[0], e) + wave) * 2 - size, (bend(route.to[1], route.mid[1], route.from[1], e) + wave) * 2 - size, size * 2, size * 2);
      }
      if (left) running = requestAnimationFrame(step); else g.clearRect(0, 0, canvas.width, canvas.height);
    };
    running = requestAnimationFrame(step);
  }
  function roll(value, words, time) {
    cancelAnimationFrame(counting);
    const from = count;
    count = value;
    if (value === null || from === null || from === value || calm() || stopped) { number.textContent = words; return; }
    const start = performance.now(), whole = Number.isInteger(value) && Number.isInteger(from);
    const step = now => { const t = Math.min(1, (now - start) / time), e = 1 - (1 - t) ** 3, x = from + (value - from) * e; number.textContent = t < 1 ? say(whole ? Math.round(x) : x) : words; if (t < 1 && number.isConnected) counting = requestAnimationFrame(step); };
    counting = requestAnimationFrame(step);
  }

  function show(view) {
    rows = view.rows;
    owner.textContent = view.name;
    label.textContent = view.label + ', ' + view.period.replace(' ', '\u00a0');
    number.style.setProperty('--fit', Math.min(1, 7.5 / view.words.length));
    if (view.from !== undefined) count = view.from;
    roll(view.value, view.words, view.from === undefined ? 600 : 2600);
    marks.replaceChildren(...(view.reports.length > 1 ? [...(view.reports.length <= 24 ? view.reports.map(state => element('i', state ? 'in' : '')) : []), element('span', '', view.reports.filter(Boolean).length + ' of ' + view.reports.length + ' reports in')] : []));
    compare.textContent = view.compare; ghost.textContent = view.period;
    notes.replaceChildren(...view.notes.map(note => element('p', 'board-note', note + '.')));
    caption.textContent = view.caption ?? '';
    node.classList.toggle('alone', !rows.length);
    middle.replaceChildren(...words(view.name, 13).map((line, i, all) => svg('tspan', { x: width / 2, y: height / 2 + 5 + (i - (all.length - 1) / 2) * 17 }, line)));
    core.classList.toggle('ahead', view.loose);
    for (const [key, item] of kept) if (!rows.some(row => row.id === key)) { item.group.remove(); item.name.remove(); item.rope.remove(); kept.delete(key); }
    const turns = rows.map((_, i) => -Math.PI / 2 + (i + .5) * 2 * Math.PI / rows.length), reach = fn => Math.max(.5, ...turns.map(turn => Math.abs(fn(turn))));
    const wide = (width / 2 - 78) / reach(Math.cos), high = (height / 2 - 74) / reach(Math.sin);
    rows.forEach((row, i) => {
      if (!kept.has(row.id)) {
        const dot = svg('circle', { class: 'knot-dot', r: 0 }), halo = svg('circle', { class: 'knot-halo', r: 0 }), text = svg('text', { class: 'knot-name', 'text-anchor': 'middle' });
        const group = svg('g', { class: 'knot' }, halo, dot), name = svg('g', { class: 'knot knot-label' }, text), rope = svg('g', { class: 'rope' }, svg('path'), svg('path'));
        dot.setAttribute('fill', 'url(#' + id + ')');
        const item = { group, name, rope, dot, halo, text, row };
        group.onpointermove = event => tip?.(event, [item.row.name, shownValue(item.row), item.row.compare].filter(Boolean));
        group.onpointerleave = () => tip?.();
        if (onPick) group.onclick = () => { if (item.row.opens) { tip?.(); onPick(row.id); } };
        kept.set(row.id, item); dots.append(group); names.append(name); ropes.append(rope);
      }
      const item = kept.get(row.id), { group, name, rope, dot, halo, text } = item;
      const x = width / 2 + Math.cos(turns[i]) * wide, y = height / 2 - 20 + Math.sin(turns[i]) * high, r = row.value === null ? 12 : 8 + (rows.length > 6 ? 20 : 30) * Math.sqrt(Math.max(0, row.value) / view.most);
      item.row = row;
      for (const part of [group, name]) {
        part.style.transform = 'translate(' + x + 'px,' + y + 'px)';
        part.classList.toggle('waiting', !row.hidden && row.value === null);
      }
      dot.setAttribute('r', r); halo.setAttribute('r', r + 7);
      group.classList.toggle('draft', row.state === 'draft'); group.classList.toggle('fresh', Boolean(row.fresh)); group.classList.toggle('opens', Boolean(onPick && row.opens));
      const lines = words(row.name);
      text.replaceChildren(...lines.map((line, n) => svg('tspan', { x: 0, y: r + 23 + n * 15 }, line)), svg('tspan', { x: 0, y: r + 24 + lines.length * 16, class: 'knot-value' }, shownValue(row)));
      const place = x + '|' + y + '|' + view.loose;
      if (item.place !== place) {
        item.place = place;
        item.route = { from: [width / 2, height / 2], to: [x, y], mid: [(x + width / 2) / 2 + (y - height / 2) * .18, (y + height / 2) / 2 - (x - width / 2) * .18] };
        // Lights end at the rim, so they never cover the name.
        for (item.route.rim = 1; Math.hypot(bend(x, item.route.mid[0], width / 2, item.route.rim) - width / 2, bend(y, item.route.mid[1], height / 2, item.route.rim) - height / 2) < 56;) item.route.rim -= .02;
        [...rope.children].forEach((path, side) => path.setAttribute('d', strand(item.route, side ? 1 : -1, view.loose)));
        rope.classList.toggle('loose', view.loose);
      }
    });
    drawing.setAttribute('aria-label', view.label + ', ' + view.period + '. ' + rows.map(row => row.name + ': ' + shownValue(row)).join('; '));
  }
  return { node, show, flow, still(on) { stopped = on; node.classList.toggle('still', on); },
    quiet() { cancelAnimationFrame(running); canvas.getContext('2d').clearRect(0, 0, canvas.width, canvas.height); legend.textContent = ''; } };
}
