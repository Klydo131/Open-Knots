// The drawn part of a slide: a threefold cord, a woven mat, a gathering of people, and people counted as dots.
// Everything is made of a few lines, curves and circles in inches, so the screen, PowerPoint and Excel draw the same shapes and Office can edit them.
export const ARTS = { cord: 'Cord', weave: 'Weave', gathering: 'Gathering', block: 'Color block' };
// The ones that can run through a whole presentation.
export const SIGNATURES = ['cord', 'weave', 'gathering'];

const line = points => [['M', ...points[0]], ...points.slice(1).map(p => ['L', ...p]), ['Z']];
const circle = (x, y, r, k = r * .5523) => [['M', x + r, y], ['C', x + r, y + k, x + k, y + r, x, y + r], ['C', x - k, y + r, x - r, y + k, x - r, y],
  ['C', x - r, y - k, x - k, y - r, x, y - r], ['C', x + k, y - r, x + r, y - k, x + r, y], ['Z']];
// Keeps the part of a shape that lies inside the box, one side at a time.
function inside(points, w, h) {
  for (const [axis, edge, sign] of [[0, 0, 1], [0, w, -1], [1, 0, 1], [1, h, -1]]) {
    const deep = p => (p[axis] - edge) * sign, next = [];
    points.forEach((p, i) => {
      const q = points[(i + 1) % points.length], a = deep(p), b = deep(q);
      if (a >= 0) next.push(p);
      if (a * b < 0) next.push([0, 1].map(k => p[k] + (q[k] - p[k]) * a / (a - b)));
    });
    points = next;
  }
  return points;
}

// Three strands plaited over and under each other. A short piece of the upper strand is drawn again over a gap at every crossing.
function cord(w, h, [first, second, third]) {
  const long = Math.max(w, h), wide = Math.min(w, h), thick = wide * .2, high = (wide - thick) / 2, turn = long / Math.max(1, Math.round(long / wide / 2.3)), k = 2 * Math.PI / turn;
  const flip = ([x, y]) => w >= h ? [x, y] : [y, x], shift = i => i * 2 * Math.PI / 3;
  const run = (i, from, to) => {
    const steps = Math.max(1, Math.ceil((to - from) / (turn / 12))), d = (to - from) / steps, y = x => wide / 2 + high * Math.sin(k * x + shift(i)), slope = x => high * k * Math.cos(k * x + shift(i));
    const path = [['M', ...flip([from, y(from)])]];
    for (let n = 0; n < steps; n++) { const a = from + n * d, b = a + d; path.push(['C', ...flip([a + d / 3, y(a) + slope(a) * d / 3]), ...flip([b - d / 3, y(b) - slope(b) * d / 3]), ...flip([b, y(b)])]); }
    return path;
  };
  const over = [[], [], []], gaps = [];
  for (const [i, j] of [[0, 1], [0, 2], [1, 2]]) for (let n = -4; ; n++) {
    const x = (Math.PI / 2 - (shift(i) + shift(j)) / 2 + n * Math.PI) / k, half = turn / 11;
    if (x > long) break;
    if (x < 0) continue;
    const depth = s => Math.sin(2 * (k * x + shift(s))), top = depth(i) > depth(j) ? i : j;
    gaps.push(...run(top, Math.max(0, x - half * .8), Math.min(long, x + half * .8)));
    over[top].push(...run(top, Math.max(0, x - half), Math.min(long, x + half)));
  }
  const colors = [first, second, third];
  return [...colors.map((color, i) => ({ color, line: thick, d: run(i, 0, long) })), { color: 'ground', line: thick * 1.6, d: gaps }, ...colors.map((color, i) => ({ color, line: thick, d: over[i] }))].filter(p => p.d.length);
}

// Strips woven at a slant, as in a sleeping mat. Every third strip has the third color.
function weave(w, h, colors) {
  const size = Math.min(1.15, Math.max(.35, Math.min(w, h) / 3.2)), band = size * .74, gap = size * .05, reach = size + (size - band) - 2 * gap, found = [[], [], []];
  const turn = ([x, y]) => [w / 2 + (x - y) * Math.SQRT1_2, h / 2 + (x + y) * Math.SQRT1_2], most = Math.ceil((w + h) / size);
  for (let r = -most; r <= most; r++) for (let c = -most; c <= most; c++) {
    const across = (r + c) % 2 === 0, [long, wide] = across ? [reach / 2, band / 2] : [band / 2, reach / 2], x = c * size, y = r * size;
    const cut = inside([[x - long, y - wide], [x + long, y - wide], [x + long, y + wide], [x - long, y + wide]].map(turn), w, h);
    if (cut.length > 2) found[across ? (r % 3 === 0 ? 2 : 0) : 1].push(...line(cut));
  }
  return colors.map((color, i) => ({ color, d: found[i] })).filter(p => p.d.length);
}

// Rows of people around one place, below the middle of the bottom edge. In a wide strip that place lies deeper, so the rows bend gently.
function gathering(w, h, colors) {
  const step = Math.min(.62, Math.max(.3, Math.min(w, h) / 5)), dot = step * .38, deep = Math.max(0, w * .75 - h), found = [[], [], []];
  for (let row = Math.floor(deep / step) + (deep ? 0 : 1); row * step < Math.hypot(w / 2, h + deep); row++) {
    const far = row * step, many = Math.max(3, Math.floor(Math.PI * far / (step * 1.02)));
    for (let n = 0; n < many; n++) {
      const at = Math.PI * (n + .5) / many, x = w / 2 - Math.cos(at) * far, y = h + deep - dot - Math.sin(at) * far;
      if (x < dot || x > w - dot || y < dot || y > h - dot * .9) continue;
      // Colors are mixed the same way every time, and no two rows alike.
      const mix = (row * 73 + n * 151 + row * n * 17) % 19;
      found[mix < 2 ? 2 : mix < 6 ? 1 : 0].push(...circle(x, y, dot));
    }
  }
  return colors.map((color, i) => ({ color, d: found[i] })).filter(p => p.d.length);
}

// "ground" is the color behind the drawing. A strand in that color would vanish, so on a block the slide's own background comes first.
export function artPaths(item) {
  const { w, h, color = 'accent', ground = 'bg' } = item;
  if (item.kind === 'block') return [{ color, d: line([[0, 0], [w, 0], [w, h], [0, h]]) }];
  const colors = [...new Set([...(ground === 'bg' ? [color] : ['bg', 'ink']), 'accent', 'second', 'ink'])].filter(c => c !== ground).slice(0, 3);
  return { cord, weave, gathering }[item.kind](w, h, colors).map(p => p.color === 'ground' ? { ...p, color: ground } : p);
}

// People as dots, one line for each label. A dot stands for the same number everywhere, and a smaller last dot is the rest.
export function peopleParts(data, w, h) {
  const { labels, series: [{ values }] } = data, top = Math.max(1, ...values), all = values.reduce((sum, v) => sum + (v ?? 0), 0);
  let each = 1;
  for (let i = 0; all / each > 500 || top / each > 200; i++) each = [2, 5, 10][i % 3] * 10 ** Math.floor(i / 3);
  const head = .5, foot = .4, band = (h - head - foot) / labels.length, size = Math.min(20, Math.max(10, band * 72 * .3)), name = labels.length > 1 || labels[0] ? Math.min(w * .3, .3 + Math.max(...labels.map(l => l.length)) * size * .0078) : 0, side = size * .055, room = w - name - side;
  let cell = Math.min(band * .8, .7);
  while (cell > .04 && Math.ceil(Math.ceil(top / each) / Math.floor(room / cell)) * cell > band * .84) cell *= .94;
  const across = Math.max(1, Math.floor(room / cell)), rows = labels.map((label, i) => {
    const value = values[i], count = (value ?? 0) / each, lines = Math.max(1, Math.ceil(Math.ceil(count) / across)), y = head + band * (i + .5) - lines * cell / 2, d = [];
    for (let n = 0; n < Math.ceil(count); n++) d.push(...circle(name + (n % across + .5) * cell, y + (Math.floor(n / across) + .5) * cell, cell * .4 * Math.sqrt(Math.min(1, count - n))));
    return { label, value, d, y: head + band * i, end: name + Math.min(across, Math.ceil(count)) * cell + .1 };
  });
  return { rows, name, band, size, each, foot: h - foot };
}

export const toSvg = d => d.map(([c, ...n]) => c + n.map(v => Math.round(v * 7200) / 100).join(' ')).join('');
