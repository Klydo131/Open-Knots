// The drawn part of a slide, and people counted as dots.
// Everything is made of a few lines, curves and circles in inches, so the screen, PowerPoint and Excel draw the same shapes and Office can edit them.
export const ARTS = { plain: 'Plain', tiles: 'Tiles', gathering: 'People', cord: 'Cord', block: 'Color block' };
// The ones that can run through a whole presentation. The first is used unless someone chooses another.
export const SIGNATURES = ['plain', 'tiles', 'gathering', 'cord'];

const line = points => [['M', ...points[0]], ...points.slice(1).map(p => ['L', ...p]), ['Z']];
const circle = (x, y, r, k = r * .5523) => [['M', x + r, y], ['C', x + r, y + k, x + k, y + r, x, y + r], ['C', x - k, y + r, x - r, y + k, x - r, y],
  ['C', x - r, y - k, x - k, y - r, x, y - r], ['C', x + k, y - r, x + r, y - k, x + r, y], ['Z']];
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

const rect = (x, y, w, h) => line([[x, y], [x + w, y], [x + w, y + h], [x, y + h]]);
// One quiet field of color: a panel at the side, or a band along the edge.
const plain = (w, h, [first]) => [{ color: first, d: w > h ? rect(0, h * .72, w, h * .28) : first === 'bg' ? rect(w * .44, 0, w * .12, h) : rect(0, 0, w, h) }];

// Quarter circles set in a grid. Turns and colors follow a fixed rule, so a drawing never changes by itself.
function tiles(w, h, colors) {
  const size = w > h ? h : w / Math.max(1, Math.round(w / 1.5)), across = Math.max(1, Math.round(w / size)), down = Math.max(1, Math.round(h / size)), a = w / across, b = h / down, k = 1 - .5523, large = [[], [], []], small = [[], [], []];
  for (let r = 0; r < down; r++) for (let c = 0; c < across; c++) {
    const n = (r * 5 + c * 3 + r * c) % 7, [right, low] = [[0, 0], [1, 0], [1, 1], [0, 1]][(r + c * 2 + n) % 4], x = (c + right) * a, y = (r + low) * b;
    const quarter = q => { const u = (right ? -a : a) * q, v = (low ? -b : b) * q; return [['M', x, y], ['L', x + u, y], ['C', x + u, y + v * (1 - k), x + u * (1 - k), y + v, x, y + v], ['Z']]; };
    large[n % 3].push(...quarter(1)); small[(n + 1) % 3].push(...quarter(.5));
  }
  return [large, small].flatMap(set => colors.map((color, i) => ({ color, d: set[i] }))).filter(p => p.d.length);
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
  if (item.kind === 'block') return [{ color, d: rect(0, 0, w, h) }];
  const colors = [...new Set([...(ground === 'bg' ? [color] : ['bg', 'ink']), 'accent', 'second', 'ink'])].filter(c => c !== ground).slice(0, 3);
  return { plain, tiles, gathering, cord }[item.kind](w, h, colors).map(p => p.color === 'ground' ? { ...p, color: ground } : p);
}

// People as dots, one line for each label. A dot stands for the same number everywhere, and a smaller last dot is the rest.
export function peopleParts(data, w, h) {
  const { labels, series: [{ values }] } = data, top = Math.max(1, ...values), all = values.reduce((sum, v) => sum + (v ?? 0), 0);
  let each = 1;
  for (let i = 0; all / each > 500 || top / each > 200; i++) each = [2, 5, 10][i % 3] * 10 ** Math.floor(i / 3);
  const head = .5, foot = .4, band = (h - head - foot) / labels.length, digits = Math.max(...values.map(v => v === null ? 9 : v.toLocaleString('en-US').length)), size = Math.min(20, Math.max(10, band * 72 * .3), Math.max(9, w * .28 / digits / .0082)), name = labels.length > 1 || labels[0] ? Math.min(w * .3, .3 + Math.max(...labels.map(l => l.length)) * size * .0078) : 0, side = Math.max(size * .055, digits * size * .0082 + .15), room = w - name - side;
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
