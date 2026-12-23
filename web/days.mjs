// The look of the app follows the week of creation. Each tool wears one day, with its own light, colors and living things.
// Words are from Genesis in the King James Version. Drawings are original, and nothing here is the emblem of any church.
const NS = 'http://www.w3.org/2000/svg';
export const DAYS = {
  1: { name: 'Light', words: 'Let there be light.', from: 'Genesis 1:3' },
  2: { name: 'Waters', words: 'Let it divide the waters from the waters.', from: 'Genesis 1:6' },
  3: { name: 'Land', words: 'Let the dry land appear.', from: 'Genesis 1:9', grows: 'Palms grow as towns are answered.' },
  4: { name: 'Lights', words: 'For signs, and for seasons, and for days, and years.', from: 'Genesis 1:14', grows: 'A star comes out for each period.' },
  5: { name: 'Birds', words: 'Fowl that may fly above the earth.', from: 'Genesis 1:20', grows: 'A bird joins for each lesson you finish.' },
  6: { name: 'People', words: 'God created man in his own image.', from: 'Genesis 1:27', grows: 'People arrive as you fill in the page.' },
  7: { name: 'Sabbath', words: 'And God blessed the seventh day, and sanctified it.', from: 'Genesis 2:3' },
};
const DAY_OF = { home: 7, builder: 1, studio: 2, sources: 2, reviews: 2, overview: 2, report: 2, model: 2, library: 2, directory: 3, institutions: 3, territory: 3, board: 4, learn: 5, feedback: 5, church: 6 };
export const dayOf = view => DAY_OF[view] ?? 2;

// The sky of the first page follows the clock of this device. Six o'clock stands for sunset, because the place is not asked.
export const skyAt = date => { const h = date.getHours() + date.getMinutes() / 60; return h >= 5 && h < 8 ? 'dawn' : h >= 8 && h < 16.5 ? 'day' : h >= 16.5 && h < 18.75 ? 'dusk' : 'night'; };
export const isSabbath = date => date.getDay() === 5 && date.getHours() >= 18 || date.getDay() === 6 && date.getHours() < 18;

const n = (tag, attributes = {}, ...kids) => { const x = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(attributes)) x.setAttribute(k, v); x.append(...kids); return x; };
const p = (d, fill, more) => n('path', { d, fill, ...more });
// A part that comes in by itself: how it moves, where it stands and when its turn is.
const part = (move, turn, x, y, ...kids) => { const inner = n('g', { class: move }, ...kids); inner.style.setProperty('--turn', turn); return n('g', { transform: `translate(${x} ${y})` }, inner); };
// A part that is there only when the work behind it is.
const earned = node => { node.classList.add('earned'); return node; };
const wide = (y, height, length, shift = 0) => { let d = `M${-2400 + shift} 400V${y}`; for (let x = -2400 + shift, up = -1; x < 1400; x += length, up = -up) d += `q${length / 2} ${up * height} ${length} 0`; return d + 'V400Z'; };

const palm = tall => {
  const leaf = turn => p('M0 0Q12-13 31-3Q15-5 0 0Z', turn % 2 ? '#1f8a55' : '#2fab68', { transform: `rotate(${turn * 36 - 200}) scale(${tall / 62})` });
  return [p(`M-2.4 0Q3 ${-tall * .5} -1 ${-tall}L1.6 ${-tall}Q7 ${-tall * .5} 3.4 0Z`, '#5c2a14'), n('g', { transform: `translate(0 ${-tall})` }, ...[0, 1, 2, 3, 4, 5, 6].map(leaf))];
};
const person = (h, dress, skin, hair) => { const w = h * .2, r = h * .135, top = -h + r; return [
  p(`M${-w} 0V${-h * .5}Q${-w} ${-h * .73} 0 ${-h * .73}Q${w} ${-h * .73} ${w} ${-h * .5}V0Z`, dress),
  n('circle', { cy: top, r, fill: skin }), p(`M${-r * 1.08} ${top + r * .1}A${r * 1.08} ${r * 1.08} 0 0 1 ${r * 1.08} ${top + r * .1}Q${r * .3} ${top - r * .5} ${-r * 1.08} ${top + r * .1}Z`, hair)]; };
const bird = (size, color) => p('M-14-3Q-8-11 0 0Q8-11 14-3Q8-5 0 5Q-8-5-14-3Z', color, { transform: `scale(${size})`, class: 'wing' });
const star = (r, color) => p(`M0 ${-r}Q${r * .14} ${-r * .14} ${r} 0Q${r * .14} ${r * .14} 0 ${r}Q${-r * .14} ${r * .14} ${-r} 0Q${-r * .14} ${-r * .14} 0 ${-r}Z`, color);

const DRAW = {
  1: () => [part('spin', 0, 200, 190, ...Array.from({ length: 18 }, (_, i) => p(`M-5-66L0 ${i % 2 ? -128 : -168}L5-66Z`, i % 3 ? '#ffb01f' : '#ff7a45', { transform: `rotate(${i * 20})` }))),
    part('pop', 1, 200, 190, n('circle', { r: 58, fill: '#ffd34d' })), part('pop', 2, 200, 190, n('circle', { r: 40, fill: '#fff3b8' }))],
  2: () => [part('drift', 0, 250, 46, p('M-46 12a13 13 0 0 1 9-24a22 22 0 0 1 42-5a16 16 0 0 1 25 12a9 9 0 0 1 4 17Z', '#ffffff')), part('drift', 2, 130, 74, p('M-30 8a9 9 0 0 1 6-16a15 15 0 0 1 28-3a11 11 0 0 1 17 8a6 6 0 0 1 3 11Z', '#bfe9f5')),
    part('tide', 0, 0, 0, p(wide(128, 26, 60), '#2f9fc4')),
    part('bob', 1, 205, 128, p('M-40-4H40L26 16H-26Z', '#ff7b54'), p('M-2-8V-66L-34-10Z', '#fff'), p('M4-8V-54L30-10Z', '#ffd34d')),
    part('tide back', 1, 0, 0, p(wide(146, 28, 74, 30), '#16799f')), part('tide', 2, 0, 0, p(wide(170, 26, 90, 60), '#0b5878'))],
  3: () => [part('pop', 0, 292, 62, n('circle', { r: 25, fill: '#ffd34d' })), part('rise', 0, 0, 0, p('M-40 200Q120 172 178 62Q192 40 206 62Q264 172 440 200Z', '#8f4a7a'), p('M178 62Q192 40 206 62L215 79Q204 72 198 84Q191 70 184 83Q178 74 169 79Z', '#ffe9d2')),
    part('rise', 1, 0, 0, p(wide(158, 60, 210, 40), '#e08a2e')), part('rise', 2, 0, 0, p(wide(178, 40, 160, 90), '#b8501f')),
    ...[[96, 172, 52], [128, 177, 38], [272, 170, 56]].map(([x, y, h], i) => part('grow', 3 + i, x, y, ...palm(h))),
    ...[[160, 184, 34], [238, 182, 40], [312, 178, 44], [60, 184, 40], [200, 190, 46]].map(([x, y, h], i) => earned(part('grow', 6 + i, x, y, ...palm(h)))), part('rise', 3, 0, 0, p(wide(192, 16, 120), '#7d3214'))],
  4: () => [...[150, 112, 76].map((r, i) => part('spin', i, 200, 150, n('circle', { r, fill: 'none', stroke: '#8f86f0', 'stroke-width': 1.2, 'stroke-dasharray': '2 7' }))),
    part('pop', 1, 200, 150, n('circle', { r: 40, fill: '#ffc53d' }), n('circle', { r: 28, fill: '#ffe28a' })), part('swing', 2, 200, 150, p('M-112-16a24 24 0 1 0 30 30a19 19 0 0 1-30-30Z', '#f3f0ff')),
    ...[[66, 34, 8], [334, 52, 9], [120, 24, 5], [282, 22, 6], [362, 128, 6], [36, 104, 6]].map(([x, y, r], i) => part('pop', 3 + i, x, y, star(r, '#fff'))),
    ...[[96, 62, 9], [248, 44, 10], [306, 92, 9], [350, 24, 8], [150, 48, 7], [54, 150, 9], [330, 160, 10], [200, 24, 9]].map(([x, y, r], i) => earned(part('pop', 4 + i, x, y, star(r * 1.3, i % 2 ? '#ffd34d' : '#ff9ec7'))))],
  5: () => [part('pop', 0, 300, 70, n('circle', { r: 26, fill: '#ffd34d' })), part('tide back', 0, 0, 0, p(wide(158, 22, 66), '#48b4e8')),
    part('leap', 2, 200, 168, p('M-24 0Q-4-17 20-2L33-13Q30 0 34 11L20 3Q-2 17-24 0Z', '#ff8a5c'), n('circle', { cx: -13, cy: -2, r: 1.8, fill: '#3a1230' })), part('tide', 1, 0, 0, p(wide(174, 22, 84, 40), '#0f5fae')),
    part('fly', 1, 160, 74, bird(1.7, '#fff')), part('fly', 2, 226, 104, bird(1.2, '#fff')),
    ...[[104, 48, 1.3, '#ffd34d'], [262, 44, 1.4, '#ffb1c8'], [128, 112, 1.1, '#fff'], [206, 34, 1.2, '#ffd34d'], [66, 92, 1.4, '#ffb1c8']].map(([x, y, s, c], i) => earned(part('fly', 3 + i, x, y, bird(s, c))))],
  6: () => [part('pop', 0, 200, 206, n('circle', { r: 150, fill: '#ff9b6b', opacity: .5 })), ...[[92, 74, '#ffc53d', '#8a4b2c', '#2a120c', 0], [134, 104, '#fff1df', '#c98a5e', '#2a120c', 0], [176, 96, '#2ba39a', '#a8653f', '#1c0d0a', 0], [212, 60, '#ffd34d', '#c98a5e', '#2a120c', 0], [246, 110, '#3a2a8c', '#8a4b2c', '#d9d4d0', 0], [288, 90, '#ff7b54', '#a8653f', '#2a120c', 0],
    [58, 98, '#ff7b54', '#c98a5e', '#1c0d0a', 1], [112, 56, '#7ed0c8', '#a8653f', '#2a120c', 1], [326, 104, '#fff1df', '#8a4b2c', '#1c0d0a', 1], [266, 54, '#ff9ec7', '#c98a5e', '#2a120c', 1], [20, 84, '#3a2a8c', '#a8653f', '#d9d4d0', 1], [362, 78, '#ffc53d', '#c98a5e', '#2a120c', 1]]
    .map(([x, h, dress, skin, hair, late], i) => { const g = part('rise', i % 6 + 1, x, 202, ...person(h, dress, skin, hair)); return late ? earned(g) : g; })],
  7: () => [part('rise', 0, 200, 150, n('circle', { r: 62, fill: '#ffb45e' }), n('circle', { r: 46, fill: '#ffd98a' })), part('rise', 1, 0, 0, p(wide(168, 40, 230, 20), '#6b2f6e')), part('rise', 2, 172, 166, chapelShape()), part('rise', 3, 0, 0, p(wide(182, 26, 180, 90), '#3a1b52'))],
};
function chapelShape() { return n('g', { transform: 'scale(3.6)' }, p('M0 1V-8H-.6L2.5-14.4V-16.4H1.6V-17.2H2.5V-18.3H3.3V-17.2H4.2V-16.4H3.3V-14.4L6.4-8H15.6L17.6-4.6H17V1Z', '#2a1240'), ...[0, 1, 2, 3].map(i => p(`M${6.7 + i * 2.55}-.7V-2.6q0-.9.75-.9t.75.9V-.7Z`, '#ffd34d'))); }
export function scene(day) {
  const svg = n('svg', { viewBox: '0 0 400 200', preserveAspectRatio: 'xMidYMax meet', 'aria-hidden': 'true', class: 'scene' }, ...DRAW[day]());
  return svg;
}

// The band behind the title of a tool. It stays while the page below is drawn again, so it moves only when someone arrives.
let band = null, shown = 0, seen = new Set(), watch = null;
export function wear(view, main) {
  const day = dayOf(view), came = document.body.dataset.tool !== view;
  document.body.dataset.day = day; document.body.dataset.tool = view;
  if (!band) {
    band = document.createElement('div'); band.className = 'band'; main.prepend(band);
    watch = new ResizeObserver(fit);
  }
  if (day !== shown) {
    shown = day;
    const verse = document.createElement('p'), from = document.createElement('cite'), grows = document.createElement('small');
    verse.className = 'day-verse'; from.textContent = DAYS[day].from; grows.textContent = DAYS[day].grows ?? '';
    verse.append('“' + DAYS[day].words + '” ', from, grows);
    band.replaceChildren(...(day === 7 ? [] : [scene(day), ...(day === 1 ? [] : [verse])]));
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
// How far the work behind a scene has come, from 0 to 1. Its later birds, palms, stars and people wait for that.
export function grown(done) {
  const all = [...band?.querySelectorAll('.earned') ?? []], many = done > 0 ? Math.max(1, Math.round(Math.min(1, done) * all.length)) : 0;
  all.forEach((node, i) => node.classList.toggle('here', i < many));
}
