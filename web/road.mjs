// Things that move: each row of a table is a thing on a road, and its figure says how far it has come toward its goal.
// The road can be one of ours or drawn with a finger. Everything is in inches from the corner of the chart.
export const ROAD_ROWS = 8; // People can follow about eight slow things and only one fast one (Alvarez and Franconeri, 2007).
export const ROADS = { lanes: 'A road for each', hill: 'Up a hill', river: 'Along a river' };
export const THINGS = { dot: 'Dot', walker: 'Person', boat: 'Boat', bus: 'Bus', bird: 'Bird' };
const SHAPES = { hill: [[2, 90], [22, 84], [40, 62], [58, 55], [76, 30], [97, 14]], river: [[2, 28], [18, 20], [34, 48], [50, 74], [66, 50], [80, 24], [97, 40]] };
const MOST = 60;

// A road is kept as short text such as "2,90 40,62 97,14": hundredths of the width and height.
export const roadText = points => points.slice(0, MOST).map(p => p.map(v => Math.min(100, Math.max(0, Math.round(v)))).join(',')).join(' ');
export const readRoad = value => Object.hasOwn(ROADS, value) ? value : typeof value === 'string' && value.length < 500 && /^\d{1,3},\d{1,3}( \d{1,3},\d{1,3}){1,59}$/.test(value) ? roadText(value.split(' ').map(p => p.split(',').map(Number))) : 'lanes';
// Keeps the shape of a finger's line with few points, far enough apart that rounding cannot make the road bumpy. A tap or a scribble in one spot is not a road.
export function drawnRoad(points) {
  let gap = 7, kept;
  do {
    kept = points.slice(0, 1);
    for (const p of points) if (Math.hypot(p[0] - kept.at(-1)[0], p[1] - kept.at(-1)[1]) >= gap) kept.push(p);
    if (kept.length > 1) kept[kept.length - 1] = points.at(-1); // It ends where the finger was lifted.
    gap *= 1.3;
  } while (kept.length > MOST);
  const long = kept.reduce((sum, p, i) => i ? sum + Math.hypot(p[0] - kept[i - 1][0], p[1] - kept[i - 1][1]) : 0, 0);
  // A hand shakes a little, so each point leans toward its neighbours.
  return long < 25 ? null : roadText(kept.map((p, i) => i && i < kept.length - 1 ? [0, 1].map(k => (kept[i - 1][k] + 2 * p[k] + kept[i + 1][k]) / 4) : p));
}

// A smooth line through the points, with the way walked so far at each step.
export function route(points, box) {
  const at = points.map(([x, y]) => [box.x + x / 100 * box.w, box.y + y / 100 * box.h]), line = [at[0]], cuts = Math.max(1, Math.ceil(96 / (at.length - 1)));
  const within = (k, v) => k ? Math.min(box.y + box.h, Math.max(box.y, v)) : Math.min(box.x + box.w, Math.max(box.x, v)); // A bend must not leave the slide.
  for (let i = 0; i + 1 < at.length; i++) {
    const [a, b, c, d] = [at[i - 1] ?? at[i], at[i], at[i + 1], at[i + 2] ?? at[i + 1]];
    for (let n = 1; n <= cuts; n++) { const t = n / cuts; line.push([0, 1].map(k => within(k, .5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t ** 3)))); }
  }
  const far = [0];
  for (let i = 1; i < line.length; i++) far.push(far[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]));
  return { line, far, long: far.at(-1) };
}
export function spotOn({ line, far, long }, part) {
  const way = Math.min(1, Math.max(0, part)) * long, i = Math.max(1, far.findIndex(v => v >= way)), step = far[i] - far[i - 1] || 1, t = (way - far[i - 1]) / step;
  return [0, 1].map(k => line[i - 1][k] + (line[i][k] - line[i - 1][k]) * t);
}
const stretch = (road, part) => { const end = spotOn(road, part), way = Math.min(1, Math.max(0, part)) * road.long; return [...road.line.filter((_, i) => road.far[i] < way), end]; };
const path = points => points.map((p, i) => [i ? 'L' : 'M', ...p]);

// The next round number, so that a road without a goal still ends somewhere sensible.
export function roundUp(n) {
  if (!(n > 0)) return 1;
  const unit = 10 ** Math.floor(Math.log10(n));
  return Number(([1, 2, 5, 10].find(k => k * unit >= n * (1 - 1e-12)) * unit).toPrecision(12));
}
// Where every row stands. A row without a figure or a goal waits at the start, and its words say why.
export function progress(values, goals) {
  return values.map((value, i) => {
    const goal = goals[i], known = typeof value === 'number', set = typeof goal === 'number' && goal > 0;
    return { value: known ? value : null, goal: set ? goal : null, part: known && set ? Math.min(1, Math.max(0, value / goal)) : 0 };
  });
}

const ring = (x, y, r, k = r * .5523) => [['M', x + r, y], ['C', x + r, y + k, x + k, y + r, x, y + r], ['C', x - k, y + r, x - r, y + k, x - r, y], ['C', x - r, y - k, x - k, y - r, x, y - r], ['C', x + k, y - r, x + r, y - k, x + r, y], ['Z']];
const poly = (...p) => [...path(p), ['Z']];
// Each thing stands on the point 0,0 and is one wide and one high. "main" is its color, "part" its smaller parts.
const MADE = {
  walker: [['main', [...ring(.04, -.86, .13), ['M', -.1, -.68], ['C', .02, -.74, .14, -.7, .16, -.6], ['L', .32, -.46], ['L', .26, -.38], ['L', .12, -.46], ['L', .1, -.34], ['L', .24, -.2], ['L', .27, 0], ['L', .15, 0], ['L', .12, -.15], ['L', -.02, -.27], ['L', -.14, 0], ['L', -.27, 0], ['L', -.11, -.36], ['L', -.08, -.52], ['L', -.18, -.34], ['L', -.27, -.38], ['Z']]]],
  boat: [['main', [['M', -.5, -.26], ['L', .5, -.26], ['C', .42, -.08, .32, 0, .22, 0], ['L', -.26, 0], ['C', -.38, 0, -.46, -.12, -.5, -.26], ['Z']]], ['part', [...poly([.04, -.32], [.04, -1], [.42, -.32]), ...poly([-.03, -.32], [-.03, -.84], [-.32, -.32])]]],
  bus: [['main', [['M', -.5, -.14], ['L', -.5, -.62], ['C', -.5, -.7, -.46, -.74, -.4, -.74], ['L', .26, -.74], ['C', .36, -.74, .4, -.66, .42, -.48], ['C', .48, -.46, .5, -.42, .5, -.36], ['L', .5, -.14], ['Z'], ...ring(-.27, -.12, .12), ...ring(.28, -.12, .12)]], ['ground', [...poly([-.42, -.64], [-.42, -.44], [-.24, -.44], [-.24, -.64]), ...poly([-.18, -.64], [-.18, -.44], [0, -.44], [0, -.64]), ...poly([.06, -.64], [.06, -.44], [.33, -.44], [.28, -.64]), ...ring(-.27, -.12, .05), ...ring(.28, -.12, .05)]]],
  bird: [['main', [['M', -.5, -.34], ['C', -.34, -.3, -.24, -.32, -.14, -.42], ['C', -.24, -.62, -.24, -.84, -.12, -1], ['C', .02, -.86, .12, -.74, .18, -.58], ['C', .26, -.68, .36, -.68, .4, -.58], ['L', .52, -.52], ['L', .4, -.48], ['C', .36, -.26, .14, -.12, -.1, -.18], ['C', -.24, -.2, -.38, -.24, -.5, -.34], ['Z']]]],
  dot: [['main', ring(0, -.4, .4)]],
};
const put = (d, [x, y], size) => d.map(([c, ...n]) => [c, ...n.map((v, i) => (i % 2 ? y : x) + v * size)]);

// The room for one shared road, with a head's height and two lines of words above it.
export function roadFrame(w, h, body = Math.min(1, Math.max(.32, h * .13))) {
  const size = Math.min(16, Math.max(9, h * 2.6)), high = size / 60 * 2.05, top = .5;
  return { body, size, high, box: { x: body * .6, y: top + body + high, w: Math.max(.3, w - body * 1.2), h: Math.max(.3, h - .32 - top - body - high - .1) } };
}
// The whole picture as shapes and words. "far" says where on its road a part stands, so that the show can move it from its last place.
export function roadParts({ labels, values, goals, mark = -1, title, road = 'lanes', thing = 'walker', picture, body: tall, w, h, show, cut }) {
  const steps = progress(values, goals), n = labels.length, paths = [], texts = [], pictures = [], roads = [];
  const say = i => { const { value, goal } = steps[i]; return value === null ? 'no figure' : goal === null ? show(value) + ', no goal' : show(value) + ' of ' + show(goal); };
  const fit = (text, wide, size) => cut(text, Math.max(3, Math.floor(wide * 72 / size / .56)));
  const wear = i => mark < 0 || mark === i ? 'accent' : 'mute';
  const stand = (i, at, size) => {
    const far = steps[i].part;
    if (picture) { const k = Math.min(size / picture.w, size / picture.h), pw = picture.w * k, ph = picture.h * k; pictures.push({ x: at[0] - pw / 2, y: at[1] - ph, w: pw, h: ph, row: i, far }); return; }
    for (const [part, d] of MADE[thing]) paths.push({ color: part === 'main' ? wear(i) : part === 'ground' ? 'bg' : mark < 0 || mark === i ? 'second' : 'mute', d: put(d, at, size), row: i, far });
  };
  texts.push({ text: fit(title, w, 18), x: 0, y: .04, w, size: 18, bold: true, align: 'center' });
  const top = .5, foot = h - .32, same = new Set(steps.map(s => s.goal)).size === 1 && steps[0].goal !== null;
  if (!Object.hasOwn(SHAPES, road) && road === 'lanes') {
    const band = (foot - top) / n, told = Math.max(...steps.map((_, i) => say(i).length)), size = Math.min(18, Math.max(9, band * 72 * .28), Math.max(8, w * .34 / told / .0082)), body = Math.min(band * .74, 1.1);
    const side = Math.min(w * .28, .25 + Math.max(...labels.map(l => l.length)) * size * .0082), end = Math.min(w * .5, .3 + told * size * .0082);
    steps.forEach((s, i) => {
      const y = top + band * (i + .5) + body / 2, box = { x: side + body * .5, y: y - band * .05, w: Math.max(.3, w - side - end - body), h: band * .1 }, own = route([[0, 50], [25, 12], [50, 50], [75, 88], [100, 50]], box), words = top + band * (i + .5) - size / 120;
      roads.push(own);
      paths.push({ color: 'mute', line: Math.max(.03, body * .07), d: path(own.line), way: i });
      if (s.part > 0) paths.push({ color: wear(i), line: Math.max(.04, body * .1), d: path(stretch(own, s.part)), way: i, far: s.part });
      const last = own.line.at(-1); paths.push({ color: s.part === 1 ? wear(i) : 'mute', d: ring(last[0], last[1], Math.max(.06, body * .11)), way: i });
      stand(i, spotOn(own, s.part), body);
      texts.push({ text: fit(labels[i], side - .1, size), x: 0, y: words, w: side - .1, size, bold: i === mark, align: 'left' }, { text: say(i), x: w - end + .15, y: words, w: end - .15, size, bold: i === mark, align: 'left' });
    });
  } else {
    const { body, size, high, box } = roadFrame(w, h, tall);
    const shared = route(SHAPES[road] ?? road.split(' ').map(p => p.split(',').map(Number)), box), used = [];
    paths.push({ color: 'mute', line: Math.max(.05, body * .12), d: path(shared.line), way: -1 });
    const last = shared.line.at(-1); paths.push({ color: 'mute', d: ring(last[0], last[1], Math.max(.08, body * .16)), way: -1 });
    // Things that are close to each other stand side by side. Their words move until they cover nobody, and a thin line shows whose they are.
    const order = steps.map((s, i) => i).sort((a, b) => steps[a].part - steps[b].part), stood = [];
    for (const i of order) {
      const at = spotOn(shared, steps[i].part), near = stood.filter(p => Math.hypot(p.at[0] - at[0], p.at[1] - at[1]) < body * .5).length;
      stood.push({ i, at, here: [Math.min(w - body * .5, Math.max(body * .5, at[0] - near * body * .45)), at[1]] });
    }
    for (const { i, here } of stood) {
      // A name can be shortened. A figure never is.
      const lines = [fit(labels[i], w * .3, size), say(i)], wide = Math.min(w, Math.max(...lines.map(t => t.length)) * size * .0082), first = here[1] - body - high, best = { cost: Infinity };
      const cover = (x, y) => used.some(b => b.x < x + wide + .06 && b.x + b.w + .06 > x && Math.abs(b.y - y) < high) || stood.some(p => p.i !== i && p.here[0] - body * .32 < x + wide && p.here[0] + body * .32 > x && p.here[1] > y && p.here[1] - body < y + high);
      for (let up = -14; up <= 14; up++) for (const side of [0, -1, 1]) {
        const x = Math.min(w - wide, Math.max(0, here[0] - wide / 2 + side * (wide / 2 + body * .4))), y = first + up * high * .3, cost = Math.abs(up) * (up > 0 ? 1.6 : 1) + Math.abs(side) * 2;
        // Straight below its own head the words would cover the thing itself.
        if (cost >= best.cost || y < top - .15 || y + high > h - .26 || (!side && up > 0) || cover(x, y)) continue;
        Object.assign(best, { cost, x, y });
      }
      if (best.x === undefined) Object.assign(best, { x: Math.min(w - wide, Math.max(0, here[0] - wide / 2)), y: Math.max(top - .15, first), cost: 0 });
      used.push({ x: best.x, y: best.y, w: wide });
      roads[i] = shared;
      if (best.y < first - high * .35) paths.push({ color: 'mute', line: .02, d: path([[Math.min(best.x + wide - .05, Math.max(best.x + .05, here[0])), best.y + high * .98], [here[0], here[1] - body * 1.02]]), row: i, far: steps[i].part });
      stand(i, here, body);
      lines.forEach((text, k) => texts.push({ text, x: best.x, y: best.y + k * size / 60, w: wide, size, bold: !k, align: 'center', row: i, far: steps[i].part }));
    }
  }
  texts.push({ text: fit(same ? 'The road ends at ' + show(steps[0].goal) + '.' : 'The end of the road is each one’s own goal.', w, 12), x: 0, y: h - .24, w, size: 12, bold: false, align: 'left' });
  return { paths, texts, pictures, roads };
}
// Where a thing was on its way, seen from where it stands now. The show plays these places in turn.
export function travel(road, from, to, steps = 24) {
  const end = spotOn(road, to);
  return Array.from({ length: steps + 1 }, (_, i) => { const at = i === steps ? end : spotOn(road, from + (to - from) * i / steps); return [at[0] - end[0], at[1] - end[1]]; });
}
