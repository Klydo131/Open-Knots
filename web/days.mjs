// The look of the app: seven threads for the days of the week, and the seventh is gold. Each kind of tool lays them in its own way.
// Words are from Genesis in the King James Version. Drawings are original, and nothing here is the emblem of any church.
import { HUES } from './threads.mjs';
const NS = 'http://www.w3.org/2000/svg';
export const DAYS = {
  1: { name: 'Light', words: 'Let there be light.', from: 'Genesis 1:3' },
  2: { name: 'Waters', words: 'Let it divide the waters from the waters.', from: 'Genesis 1:6' },
  3: { name: 'Land', words: 'Let the dry land appear.', from: 'Genesis 1:9', grows: 'Points light up as towns are answered.' },
  4: { name: 'Lights', words: 'For signs, and for seasons, and for days, and years.', from: 'Genesis 1:14' },
  5: { name: 'Life', words: 'Be fruitful, and multiply.', from: 'Genesis 1:22', grows: 'A step lights up for each lesson you finish.' },
  6: { name: 'People', words: 'God created man in his own image.', from: 'Genesis 1:27', grows: 'Points light up as you fill in the page.' },
  7: { name: 'Sabbath', words: 'And God blessed the seventh day, and sanctified it.', from: 'Genesis 2:3' },
};
const DAY_OF = { home: 7, builder: 1, studio: 2, sources: 2, reviews: 2, overview: 2, report: 2, model: 2, library: 2, directory: 3, institutions: 3, territory: 3, board: 4, learn: 5, feedback: 5, church: 6 };
export const dayOf = view => DAY_OF[view] ?? 2;

// Six o'clock stands for sunset, because the place is not asked.
export const isSabbath = date => date.getDay() === 5 && date.getHours() >= 18 || date.getDay() === 6 && date.getHours() < 18;

const n = (tag, attributes = {}, ...kids) => { const x = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(attributes)) x.setAttribute(k, v); x.append(...kids); return x; };
const many = (count, make) => Array.from({ length: count }, (_, i) => make(i));
const thread = (d, i) => { const x = n('path', { d, pathLength: 1, class: 'line', stroke: HUES[i], 'stroke-width': i === 6 ? 2 : 1.4 }); x.style.setProperty('--turn', i); return x; };
const point = (x, y, r = 3.5) => n('path', { d: `M${x} ${y}h.01`, 'stroke-width': r * 2, class: 'point' });
// A part that is lit only when the work behind it is done.
const earned = node => { node.classList.add('earned'); return node; };
const curve = (at, from = 0, to = 460) => 'M' + many(61, i => { const x = from + (to - from) * i / 60; return x.toFixed(1) + ' ' + at(x).toFixed(1); }).join('L');
const hill = (x, at, wide) => Math.exp(-(((x - at) / wide) ** 2)), stem = (i, t) => [230 + (i - 3) * 62 * t * t, 214 - (178 - Math.abs(i - 3) * 22) * t], braid = (x, i) => 100 + 62 * Math.sin(x / 74 + i * Math.PI * 2 / 7) * (1 - .35 * hill(x, 230, 90));

const DRAW = {
  1: () => many(7, i => { const r = 46 + i * 25; return thread(`M${330 - r * 1.25} 214C${330 - r * 1.25} ${214 - r * 1.3} ${330 + r * .75} ${214 - r * 1.3} ${330 + r * .75} 214`, i); }),
  2: () => many(7, i => thread(curve(x => 34 + i * 23 + (6 + i * 2) * Math.sin(x / (38 + i * 5) + i * .9)), i)),
  3: () => [...many(7, i => thread(curve(x => 190 - i * 7 - (104 * hill(x, 130 + i * 5, 62) + 122 * hill(x, 290 - i * 6, 74) + 66 * hill(x, 410, 44)) * (.42 + i * .085) + 2.5 * Math.sin(x / 8 + i * 2)), i)),
    ...[[60, 178], [118, 164], [176, 174], [224, 158], [276, 170], [330, 162], [372, 178], [424, 168]].map(([x, y]) => earned(point(x, y, 4)))],
  4: () => many(7, i => { const r = 46 + i * 21, a = i * 25.7, dot = point(r, 0, 4), x = thread(`M${-r} 0a${r} ${r * .42} 0 1 1 ${2 * r} 0a${r} ${r * .42} 0 1 1 ${-2 * r} 0`, i); dot.style.stroke = HUES[i]; return n('g', { transform: `translate(240 100) scale(1.15 .56) rotate(${a})` }, x, dot); }),
  5: () => many(7, i => n('g', {}, thread('M' + many(25, k => stem(i, k / 24).map(v => v.toFixed(1)).join(' ')).join('L'), i), earned(point(...stem(i, 1), 5)))),
  6: () => [...many(7, i => thread(curve(x => braid(x, i)), i)), ...many(12, k => { const x = 24 + k * 37.5; return earned(point(x, braid(x, k * 3 % 7), 4)); })],
};
export function scene(day) { return n('svg', { viewBox: '0 0 460 200', preserveAspectRatio: 'none', 'aria-hidden': 'true', class: 'scene' }, ...DRAW[day]()); }

// The band behind the title of a tool. It stays while the page below is drawn again, so it moves only when someone arrives.
let band = null, shown = 0, seen = new Set(), watch = null;
export function wear(view, main) {
  const day = dayOf(view), came = document.body.dataset.tool !== view;
  document.body.dataset.day = day; document.body.dataset.tool = view; document.body.toggleAttribute('data-led', Boolean(document.querySelector('.page-title.led'))); document.body.toggleAttribute('data-bare', !document.querySelector('.page-title'));
  if (!band) {
    band = document.createElement('div'); band.className = 'band'; main.prepend(band);
    watch = new ResizeObserver(fit);
  }
  if (day !== shown) {
    shown = day;
    const verse = document.createElement('p'), from = document.createElement('cite'), grows = document.createElement('small');
    verse.className = 'day-verse'; from.textContent = DAYS[day].from; grows.textContent = DAYS[day].grows ?? '';
    verse.append('“' + DAYS[day].words + '” ', from, grows);
    band.replaceChildren(...(day === 7 || day === 1 ? [] : [scene(day), verse]));
    band.classList.toggle('known', seen.has(day)); // The second visit is quicker.
    seen.add(day);
  }
  watch.disconnect();
  for (const node of document.querySelectorAll('.page-title, #notice')) watch.observe(node);
  if (came) { const page = document.querySelector('#page'); page.classList.remove('enter'); void page.offsetWidth; page.classList.add('enter'); page.onanimationend = null; setTimeout(() => page.classList.remove('enter'), 900); }
  fit();
}
function fit() {
  const title = document.querySelector('.page-title');
  if (title) band.style.height = title.offsetTop + title.offsetHeight + 'px'; else band.style.removeProperty('height');
}
// How far the work behind a drawing has come, from 0 to 1. That share of its points is lit.
export function grown(done) {
  const all = [...band?.querySelectorAll('.earned') ?? []], lit = done > 0 ? Math.max(1, Math.round(Math.min(1, done) * all.length)) : 0;
  all.forEach((node, i) => node.classList.toggle('here', i < lit));
}
