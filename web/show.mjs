// The show: what stands on the screen after each click, and how one picture turns into the next.
import { calm as still } from './comfort.mjs';
import { chartData, show } from './project.mjs';
import { travel } from './road.mjs';
import { keyAction, stepIndex } from './story.mjs';

// One entry for each click a slide waits for. A chart can come whole, bar by bar, or first without its highlight.
export function clicks(project, slide) {
  return slide.items.filter(it => it.step).sort((a, b) => a.step - b.step).flatMap(it => {
    const data = it.build && chartData(project, it);
    if (it.build === 'each' && data) return data.labels.map((_, row) => ({ id: it.id, row }));
    if (it.build === 'light') return data?.mark >= 0 ? [{ id: it.id, light: true }] : [];
    return [{ id: it.id }];
  });
}
const calm = project => project.motion === 'still' || still();
// Two things on two slides are the same thing when they say or show the same. Color, size and place may differ.
const sameness = it => it.type === 'text' ? it.text : it.type === 'chart' ? [it.kind === 'number' ? it.values : '', it.table, it.label].join('\n') : it.media ?? (it.type === 'art' ? it.kind + it.color + it.ground : it.table);

// The slide after so many clicks. "lit" is the name someone pressed: every chart on the slide that has it brings it forward.
export function frame(project, draw, slide, done, lit) {
  const later = clicks(project, slide).slice(done), seen = {};
  const node = draw({ ...slide, items: slide.items.map(it => later.some(c => c.light && c.id === it.id) ? { ...it, mark: undefined }
    : lit && it.type === 'chart' && chartData(project, { ...it, mark: lit })?.mark >= 0 ? { ...it, mark: lit } : it) });
  slide.items.forEach((it, i) => { const key = it.type + sameness(it); seen[key] = (seen[key] ?? 0) + 1; node.children[i].dataset.same = key + seen[key]; });
  for (const { id, row, light } of later) {
    const piece = node.children[slide.items.findIndex(it => it.id === id)];
    if (!light) (row === undefined ? [piece] : piece.querySelectorAll('[data-row="' + row + '"],[data-way="' + row + '"][data-far]')).forEach(x => { x.dataset.wait = ''; });
  }
  return node;
}

const EASE = 'cubic-bezier(.3,.7,.2,1)', MOVE = 550, ENTER = 420;
const unit = svg => svg.getBoundingClientRect().width / svg.viewBox.baseVal.width || 1;
const marksOf = piece => { const seen = {}; return [...piece.querySelectorAll('[data-row]')].filter(x => !('wait' in x.dataset)).map(x => { const key = x.dataset.row + x.tagName; seen[key] = (seen[key] ?? 0) + 1; return [key + seen[key], x]; }); };
// Bars grow away from the line they stand on. Everything else in a chart fades in.
const FROM = { up: ['50% 100%', 'scaleY(0)'], down: ['50% 0', 'scaleY(0)'], right: ['0 50%', 'scaleX(0)'], left: ['100% 50%', 'scaleX(0)'] };
// Things on a road go along it from where they were, and the part they have walked follows them.
const pace = way => 700 + 1500 * Math.min(1, Math.abs(way));
function ride(mark, from = 0, delay = 0) {
  const svg = mark.ownerSVGElement, to = Number(mark.dataset.far), steps = travel(svg.roads[mark.dataset.row], from, to), hop = mark.tagName === 'text' ? 0 : 3;
  return mark.animate(steps.map(([x, y], i) => ({ transform: 'translate(' + x * 72 + 'px,' + (y * 72 - hop * Math.abs(Math.sin(i * Math.PI / 3))) + 'px)' })), { duration: pace(to - from), delay, easing: 'cubic-bezier(.45,.05,.3,1)', fill: 'backwards' });
}
const waysOf = piece => [...piece.querySelectorAll('[data-way][data-far]')].filter(x => !('wait' in x.dataset));
function walked(piece, was) {
  for (const line of waysOf(piece)) {
    const to = Number(line.dataset.far), from = was?.get(line.dataset.way) ?? 0;
    if (from >= to) continue;
    line.setAttribute('pathLength', 1);
    line.animate([{ strokeDasharray: from / to + ' 2' }, { strokeDasharray: '1 2' }], { duration: pace(to - from), easing: 'cubic-bezier(.45,.05,.3,1)', fill: 'backwards' });
  }
}
function grow(mark, delay = 0) {
  // At the start everyone stands together, so the names wait until each has arrived.
  if (mark.dataset.far !== undefined) return mark.tagName === 'text' ? mark.animate([{ opacity: 0 }, {}], { duration: 300, delay: delay + pace(mark.dataset.far) * .8, fill: 'backwards' }) : ride(mark, 0, delay);
  const from = FROM[mark.dataset.grow], timing = { duration: ENTER, delay, easing: EASE, fill: 'backwards' };
  if (!from) return mark.animate([{ opacity: 0 }, {}], timing);
  Object.assign(mark.style, { transformBox: 'fill-box', transformOrigin: from[0] });
  return mark.animate([{ transform: from[1] }, { transform: 'none' }], timing);
}
// A whole number that is large on the slide counts up to itself.
function count(piece) {
  const words = piece.classList.contains('text') ? piece.firstChild : piece.querySelector('[data-count]')?.firstChild;
  if (!words || (words.parentNode === piece && parseFloat(getComputedStyle(piece).fontSize) < piece.parentNode.clientWidth * .06)) return false;
  const text = words.data, end = Number(text.replaceAll(',', '')), start = performance.now();
  if (!/^\d[\d,]*$/.test(text) || show(end) !== text || end < 10 || end > 1e9) return false;
  const tick = now => {
    const part = Math.min(1, Math.max(0, (now - start) / 800));
    if (part < 1 && !piece.isConnected) return;
    words.data = part < 1 ? show(Math.round(end * (1 - (1 - part) ** 3))) : text;
    if (part < 1) requestAnimationFrame(tick);
  };
  tick(start);
  return true;
}
// What changed between two versions of the figures on a slide, one entry for each name and column.
export function newsOf(before, after, slide) {
  const seen = new Set();
  return slide.items.filter(it => it.type === 'chart').flatMap(it => {
    const a = chartData(before, it), b = chartData(after, it);
    const gone = !a || !b ? [] : a.labels.filter(name => !b.labels.includes(name) && !seen.has(it.table + '|' + name) && seen.add(it.table + '|' + name)).map(name => ({ name, was: null, now: null }));
    return [...(b?.series ?? []).flatMap((s, k) => b.labels.flatMap((name, i) => {
      const old = a?.labels.indexOf(name) ?? -1, was = old < 0 ? null : a.series[k]?.values[old] ?? null, now = s.values[i], key = it.table + '|' + s.name + '|' + name;
      return now === null || was === now || seen.has(key) ? [] : (seen.add(key), [{ name, column: s.name, was, now }]);
    })), ...gone];
  });
}
export const newsLine = list => list.slice(0, 2).map(x => x.name + ' ' + (x.now === null ? 'was taken out' : x.was === null ? show(x.now) : show(x.was) + ' → ' + show(x.now))).join(', ') + (list.length > 2 ? ' and ' + (list.length - 2) + ' more' : '');
// A new figure counts from the old one, and then swells once. Movement is easy to miss, so the line under the slide keeps saying what changed.
const figure = text => { const m = /^([^\d-]*)(-?\d[\d,]*\.?\d*)(.*)$/s.exec(text ?? ''), value = m && Number(m[2].replace(/[.,]$/, '').replaceAll(',', '')); return m && show(value) === m[2].replace(/[.,]$/, '') ? { value, before: m[1], after: m[2].slice(show(value).length) + m[3] } : null; };
function roll(mark, was, swell = true) {
  const words = mark.firstChild, text = words?.data ?? '', a = figure(was), b = figure(text);
  if (!a || !b || a.value === b.value || a.before !== b.before || a.after !== b.after) return;
  const start = performance.now(), whole = Number.isInteger(a.value) && Number.isInteger(b.value);
  const tick = now => {
    const part = mark.isConnected ? Math.min(1, Math.max(0, (now - start) / 700)) : 1, value = a.value + (b.value - a.value) * (1 - (1 - part) ** 3);
    words.data = part < 1 ? b.before + show(whole ? Math.round(value) : value) + b.after : text;
    if (part < 1) requestAnimationFrame(tick);
  };
  tick(start);
  if (!swell) return;
  mark.style.transformBox = 'fill-box';
  // A small figure swells more than one that fills the slide.
  const most = 'scale(' + (mark.getBoundingClientRect().height > 60 ? 1.06 : 1.3) + ')', at = '50% 60%';
  mark.animate([{ transform: 'none', transformOrigin: at }, { transform: most, transformOrigin: at, offset: .35 }, { transform: 'none', transformOrigin: at }], { duration: 900, delay: MOVE, easing: 'ease-in-out' });
}
// Where every word of a text stands now, also while the words are still moving.
function wordsOf(piece) {
  const all = [], walk = document.createTreeWalker(piece, NodeFilter.SHOW_TEXT), range = document.createRange();
  for (let node; (node = walk.nextNode());) for (const m of node.data.matchAll(/\S+/g)) { range.setStart(node, m.index); range.setEnd(node, m.index + m[0].length); all.push({ word: m[0], box: range.getBoundingClientRect() }); }
  return all;
}
// The words that two versions of a sentence share, in order: pairs of places.
export function sameWords(a, b) {
  const best = Array.from({ length: a.length + 1 }, () => new Array(b.length + 1).fill(0)), pairs = [];
  for (let i = a.length - 1; i >= 0; i--) for (let j = b.length - 1; j >= 0; j--) best[i][j] = a[i] === b[j] ? best[i + 1][j + 1] + 1 : Math.max(best[i + 1][j], best[i][j + 1]);
  for (let i = 0, j = 0; i < a.length && j < b.length;) if (a[i] === b[j]) pairs.push([i++, j++]); else if (best[i + 1][j] >= best[i][j + 1]) i++; else j++;
  return pairs;
}
const inWords = piece => { const spans = []; piece.replaceChildren(...piece.textContent.split(/(\s+)/).map(part => { if (!/\S/.test(part)) return part; const span = document.createElement('span'); span.textContent = part; span.style.display = 'inline-block'; spans.push(span); return span; })); return spans; };
// A sentence that follows the figures: the words that stay glide to their place, a number counts, and only the new words come in.
function reword(piece, was) {
  const text = piece.textContent, spans = inWords(piece), left = inWords(was.piece), pairs = sameWords(was.said.map(x => x.word), spans.map(x => x.textContent));
  const boxes = spans.map(x => x.getBoundingClientRect()), at = new Map(pairs.map(([i, j]) => [j, i])), used = new Set(at.values());
  spans.forEach((x, j) => {
    let i = at.get(j);
    if (i === undefined) {
      // The word in the same gap, when both are figures.
      const before = j ? at.get(j - 1) ?? -2 : -1, old = was.said[before + 1];
      if (before > -2 && old && !used.has(before + 1) && figure(old.word) && figure(x.textContent)) { roll(x, old.word, false); i = before + 1; }
      else { x.animate([{ opacity: 0, transform: 'translateY(.35em)' }, {}], { duration: 320, delay: 300, easing: EASE, fill: 'backwards' }); return; }
    }
    if (left[i]) left[i].style.visibility = 'hidden';
    const dx = was.said[i].box.left - boxes[j].left, dy = was.said[i].box.top - boxes[j].top;
    if (Math.abs(dx) > .5 || Math.abs(dy) > .5) x.animate([{ transform: 'translate(' + dx + 'px,' + dy + 'px)' }, {}], { duration: MOVE, delay: 120, easing: EASE, fill: 'backwards' });
  });
  setTimeout(() => { if (piece.isConnected) piece.textContent = text; }, 1000);
}
// For each chart on the slide: the names before and after, and the old value of each row that changed.
export function traces(before, after, slide) {
  return Object.fromEntries(slide.items.flatMap(it => {
    const a = it.type === 'chart' && chartData(before, it), b = a && chartData(after, it);
    if (!b) return [];
    const from = b.labels.map(name => a.labels.indexOf(name)), one = b.series.length === 1 && !b.bridge;
    return [[it.id, { to: a.labels.map(name => b.labels.indexOf(name)), was: from.map((k, i) => { const v = one && k >= 0 ? a.series[0].values[k] : null, now = b.series[0].values[i]; return v !== null && v !== false && now && v !== now && v * now > 0 ? v / now : null; }) }]];
  }));
}
// The bar leaves a line where it was. It stays long enough to be seen by someone who looked away.
function leave(bar, share) {
  const n = name => Number(bar.getAttribute(name)), across = ['left', 'right'].includes(bar.dataset.grow), far = across ? n('width') * share : n('height') * share, line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
  const at = { up: n('y') + n('height') - far, down: n('y') + far, right: n('x') + far, left: n('x') + n('width') - far }[bar.dataset.grow];
  const spot = across ? { x1: at, x2: at, y1: n('y') - 3, y2: n('y') + n('height') + 3 } : { x1: n('x') - 3, x2: n('x') + n('width') + 3, y1: at, y2: at };
  // Inside a bar that grew it has the color of the slide, above one that shrank the color of the words.
  const svg = bar.ownerSVGElement, ink = share < 1 ? getComputedStyle(svg.closest('.canvas-slide')).backgroundColor : svg.querySelector('text')?.getAttribute('fill') ?? '#808080';
  for (const [key, value] of Object.entries({ ...spot, class: 'trace', stroke: ink, 'stroke-width': 2, 'stroke-dasharray': '4 3' })) line.setAttribute(key, value);
  svg.append(line);
  line.animate([{ opacity: 0 }, { opacity: 1, offset: .03 }, { opacity: 1, offset: .92 }, { opacity: 0 }], { duration: 9000 }).onfinish = () => line.remove();
}
function enter(piece) {
  const marks = marksOf(piece);
  if (piece.querySelector('svg')?.roads) walked(piece);
  if (marks.some(([, x]) => x.dataset.grow || x.dataset.far !== undefined)) marks.forEach(([, x]) => grow(x));
  else if (marks.length || piece.classList.contains('art')) piece.animate([{ clipPath: piece.classList.contains('tall') ? 'inset(0 0 100% 0)' : 'inset(0 100% 0 0)' }, { clipPath: 'inset(0)' }], { duration: marks.length ? 900 : 650, easing: EASE });
  else if (!count(piece)) piece.animate([{ opacity: 0, transform: 'translateY(1.2cqw)' }, {}], { duration: ENTER, easing: EASE });
}
// Shows once, in the editor, how the chosen thing will come.
export function preview(project, piece, build) {
  if (calm(project)) return;
  const marks = marksOf(piece);
  if (build === 'each') marks.forEach(([, x]) => grow(x, x.dataset.row * Math.min(260, 2200 / marks.length)));
  else if (build === 'light') marks.filter(([, x]) => x.dataset.grow).forEach(([, x]) => x.animate([{ fill: '#8a8a8a' }, { fill: '#8a8a8a', offset: .5 }, {}], { duration: 1100 }));
  else enter(piece);
}

// What stands in a chart beside its marks. A text is the same when it says the same, a line when it has the same shape.
const restOf = piece => { const seen = {}; return new Map([...piece.querySelectorAll('svg > :not([data-row]):not(.trace)')].map(node => { const what = node.tagName === 'text' ? node.textContent : node.tagName + ['x1', 'x2', 'y1', 'y2', 'd', 'width', 'height', 'fill'].map(k => node.getAttribute(k)); seen[what] = (seen[what] ?? 0) + 1; return [what + '|' + seen[what], { node, box: node.getBoundingClientRect() }]; })); };
// Puts the next picture on the screen. What stays moves to its new place, what is new comes in, and what is gone fades.
// "fresh" is given when only the figures changed: what traces() found.
export function change(project, screen, next, fresh = null) {
  const last = screen.querySelector('.canvas-slide:not(.gone)'), old = new Map();
  // The same video goes on playing. A browser stops it while it changes place.
  const keep = () => {
    const playing = [];
    for (const piece of last?.children ?? []) {
      const video = piece.querySelector('video'), again = video && [...next.children].find(x => x.dataset.same === piece.dataset.same);
      if (again) { if (!video.paused && !('wait' in again.dataset)) playing.push(video); again.querySelector('video').replaceWith(video); }
    }
    screen.replaceChildren(next); playing.forEach(video => video.play().catch(() => {}));
  };
  if (!last || calm(project)) { keep(); return; }
  for (const piece of last.children) if (!('wait' in piece.dataset)) old.set(piece.dataset.same, { piece, seen: Number(getComputedStyle(piece).opacity), box: piece.getBoundingClientRect(), font: parseFloat(getComputedStyle(piece).fontSize) * (piece.getBoundingClientRect().width / piece.offsetWidth || 1),
    counts: [...piece.querySelectorAll('[data-count]:not([data-row])')].map(x => x.textContent), ways: new Map(waysOf(piece).map(x => [x.dataset.way, Number(x.dataset.far)])), id: piece.dataset.id, said: fresh && piece.classList.contains('text') ? wordsOf(piece) : null, rest: restOf(piece),
    marks: new Map(marksOf(piece).flatMap(([key, x]) => { const now = fresh?.[piece.dataset.id]?.to[x.dataset.row]; return now === -1 ? [] : [[now === undefined ? key : now + key.slice(x.dataset.row.length), { far: x.dataset.far, said: x.tagName === 'text' ? x.textContent : '', box: x.getBoundingClientRect(), fill: x.getAttribute('fill') === 'none' ? 'none' : getComputedStyle(x).fill }]]; })) });
  keep();
  const timing = { duration: MOVE, easing: EASE };
  for (const piece of next.children) {
    if ('wait' in piece.dataset) continue;
    const was = old.get(piece.dataset.same), box = piece.getBoundingClientRect(), svg = piece.querySelector('svg');
    if (!was) {
      const before = fresh && piece.classList.contains('text') && [...old.values()].find(x => x.id === piece.dataset.id && x.said);
      if (before && before.said.length < 60) reword(piece, before); else enter(piece);
      continue;
    }
    was.kept = true;
    const moved = ['left', 'top', 'width', 'height'].some(side => Math.abs(was.box[side] - box[side]) > .5), shift = 'translate(' + (was.box.left - box.left) + 'px,' + (was.box.top - box.top) + 'px)';
    if (piece.classList.contains('chart') && svg) {
      const scale = unit(svg);
      for (const [key, x] of marksOf(piece)) {
        const from = was.marks.get(key), to = x.getBoundingClientRect();
        if (!from) { grow(x); continue; }
        if (from.far !== undefined && x.dataset.far !== undefined && from.far !== x.dataset.far) { ride(x, Number(from.far)); continue; }
        // The colors change together with the places.
        const fill = from.fill && from.fill !== 'none' && getComputedStyle(x).fill !== from.fill ? [{ fill: from.fill }, { fill: x.getAttribute('fill') }] : [{}, {}];
        x.style.transformBox = 'fill-box'; x.style.transformOrigin = '0 0';
        const words = x.tagName === 'text';
        x.animate([{ ...fill[0], transform: 'translate(' + (from.box.left - to.left) / scale + 'px,' + (from.box.top - to.top) / scale + 'px)' + (words || !to.width || !to.height ? '' : ' scale(' + from.box.width / to.width + ',' + from.box.height / to.height + ')') }, { ...fill[1], transform: 'none' }], timing);
      }
      const rolls = !fresh ? [] : [...marksOf(piece).flatMap(([key, x]) => x.tagName === 'text' && was.marks.has(key) ? [[x, was.marks.get(key).said]] : []), ...[...piece.querySelectorAll('[data-count]:not([data-row])')].map((x, i) => [x, was.counts[i]])];
      if (svg.roads) walked(piece, was.ways);
      // Titles, names and lines that stay the same stay on the screen. They only move when their place moved.
      const rest = restOf(piece);
      for (const [key, x] of rest) {
        const from = was.rest.get(key), counted = fresh && 'count' in x.node.dataset;
        // "118 of 200" that becomes "151 of 200" on the same spot counts too.
        const before = !from && fresh && x.node.tagName === 'text' && [...was.rest].find(([k, o]) => !rest.has(k) && Math.abs(o.box.top - x.box.top) < 3 && Math.abs(o.box.left - x.box.left) < 12 && figure(k.slice(0, k.lastIndexOf('|')))?.after === figure(x.node.textContent)?.after && figure(x.node.textContent));
        if (before && !counted) { rolls.push([x.node, before[0].slice(0, before[0].lastIndexOf('|'))]); continue; }
        if (!from && !counted) { x.node.animate([{ opacity: 0 }, {}], timing); continue; }
        if (!from || (Math.abs(from.box.left - x.box.left) < .5 && Math.abs(from.box.top - x.box.top) < .5)) continue;
        x.node.animate([{ transform: 'translate(' + (from.box.left - x.box.left) / scale + 'px,' + (from.box.top - x.box.top) / scale + 'px)' }, {}], timing);
      }
      // A row that was taken out of the file fades where it stood.
      const to = fresh?.[piece.dataset.id]?.to;
      if (to && !moved) for (const x of was.piece.querySelectorAll('[data-row]')) if (to[x.dataset.row] === -1) { x.removeAttribute('data-row'); x.classList.add('trace'); svg.append(x); x.animate([{ opacity: .8 }, { opacity: 0 }], { duration: 300, fill: 'forwards' }).onfinish = () => x.remove(); }
      if (fresh) for (const x of svg.querySelectorAll('rect[data-grow]')) { const share = fresh[piece.dataset.id]?.was[x.dataset.row]; if (share) leave(x, share); }
      rolls.forEach(x => roll(...x));
    } else if (moved || was.seen < 1) {
      const size = piece.classList.contains('text') ? was.font / parseFloat(getComputedStyle(piece).fontSize) + '' : was.box.width / box.width + ',' + was.box.height / box.height;
      piece.style.transformOrigin = '0 0';
      piece.animate([{ transform: shift + ' scale(' + size + ')', opacity: was.seen }, { transform: 'none', opacity: 1 }], timing);
    }
  }
  const gone = [...old.values()].filter(x => !x.kept);
  if (!gone.length) return;
  last.classList.add('gone'); last.setAttribute('aria-hidden', 'true'); last.replaceChildren(...gone.map(x => x.piece));
  screen.append(last);
  last.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 180, fill: 'forwards' }).onfinish = () => last.remove();
}

// A second window for the presenter's own screen. Returns a way to fill it, or null when the browser blocked it.
export function presenterWindow(keys, parts, help) {
  const view = window.open('', 'open-knots-presenter', 'width=720,height=560');
  if (!view) return null;
  const doc = view.document, sheet = new view.CSSStyleSheet(), started = Date.now(), nodes = {};
  doc.title = 'Presenter view';
  // Copy the rules themselves: a link fails in the offline edition and in the installed app without its server.
  sheet.replaceSync([...document.styleSheets].flatMap(source => [...source.cssRules]).map(rule => rule.cssText).join('\n'));
  doc.adoptedStyleSheets = [sheet];
  doc.body.className = 'presenter-view';
  for (const [key, tag] of Object.entries({ slide: 'h1', time: 'p', ...parts })) { nodes[key] = doc.createElement(tag); nodes[key].dataset.p = key; }
  const line = doc.createElement('p');
  line.textContent = help;
  doc.body.replaceChildren(...Object.values(nodes), line);
  doc.addEventListener('keydown', keys);
  const clock = setInterval(() => {
    if (view.closed) return clearInterval(clock);
    const s = Math.floor((Date.now() - started) / 1000);
    nodes.time.textContent = 'Elapsed ' + Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
  }, 1000);
  return { view, nodes, get open() { return !view.closed; }, close() { clearInterval(clock); if (!view.closed) view.close(); } };
}

export function present({ project, draw, from, element, action, toolbar, status, closed, live, follow = false, typing = false }) {
  const dialog = element('dialog', 'theater'), screen = element('div', 'projection-slide'), cover = element('div', 'cover'), counter = element('span'), line = element('p', 'live-line'), sheet = element('section', 'live-sheet');
  let slides = project.slides;
  let index = from, done = 0, lit = null, typed = '', presenter = null;
  cover.hidden = true;
  counter.setAttribute('aria-live', 'polite');
  const total = (i = index) => clicks(project, slides[i]).length;
  // Figures that change while people watch. The things on the slide move to their new place by themselves.
  let later = null, said = '', fault = '';
  function renew(next) {
    if (!next || !dialog.isConnected) return;
    // While all slides are shown, the new figures wait. They come in when a slide is open again.
    if (!map.hidden || moving) { later = next; return; }
    const here = Math.min(index, next.slides.length - 1), found = i => newsOf(project, next, next.slides[i]), fresh = traces(project, next, next.slides[here]);
    // A figure that stands on another slide only is named with its slide.
    const place = found(here).length ? here : next.slides.findIndex((_, i) => found(i).length), news = place < 0 ? [] : found(place);
    project = next; slides = next.slides; index = Math.min(index, slides.length - 1); done = Math.min(done, total());
    said = (news.length ? newsLine(news) + (place === here ? '' : ' on slide ' + (place + 1)) + ',' : 'New figures came in at') + ' ' + new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    tell(); paint(fresh);
  }
  // For everyone in the room: whether the figures are live, and what changed last. The name of the file is not shown.
  function tell() {
    line.hidden = !following && !said; line.dataset.state = !following ? 'typed' : fault ? 'gone' : 'live';
    line.replaceChildren(element('strong', '', !following ? 'Changed' : fault ? 'Waiting for the file' : 'Live'), element('span', '', fault ? 'The last figures stay' : said || 'The figures follow the file'));
  }
  function paint(fresh) {
    if (!sheet.hidden) fillSheet();
    change(project, screen, frame(project, draw, slides[index], done, lit), fresh);
    counter.textContent = (index + 1) + ' / ' + slides.length;
    if (!presenter?.open) return;
    const { slide, notes, next, label } = presenter.nodes, rest = total() - done, after = rest ? frame(project, draw, slides[index], done + 1) : slides[index + 1] && frame(project, draw, slides[index + 1], 0);
    slide.textContent = 'Slide ' + (index + 1) + ' of ' + slides.length;
    notes.textContent = slides[index].notes || 'No notes for this slide.';
    label.textContent = rest ? 'After the next click (' + rest + ' left on this slide)' : after ? 'Next slide' : 'This is the last slide.';
    next.replaceChildren(...(after ? [after] : []));
  }
  function go(act) {
    if (!map.hidden) { if (['next', 'previous'].includes(act)) markTile(marked + (act === 'next' ? 1 : -1)); return; }
    if (act === 'black' || act === 'white') { cover.hidden = !cover.hidden && cover.dataset.shade === act; cover.dataset.shade = act; return; }
    cover.hidden = true;
    const before = [index, done, lit].join();
    if (act === 'next' && done < total()) done++;
    else if (act === 'previous' && done) done--;
    else {
      const to = typeof act === 'number' ? Math.min(slides.length, Math.max(1, act)) - 1 : stepIndex(index, act, slides.length);
      // Going back shows a slide as it was left. Any other way starts it from its first click.
      if (to !== index) { index = to; done = act === 'previous' ? total() : 0; } else if (act === 'first') done = 0;
    }
    lit = null;
    if (before !== [index, done, lit].join()) paint();
  }
  const light = name => { lit = lit === name ? null : name; paint(); };
  // The names that charts on this slide could bring forward, in the order of the first chart.
  const names = () => [...new Set(slides[index].items.flatMap(it => it.type === 'chart' && chartData(project, { ...it, mark: undefined })?.labels.filter(name => chartData(project, { ...it, mark: name })?.mark >= 0) || []))];
  function keys(event) {
    if (!map.hidden) {
      const way = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: across(), ArrowUp: -across(), PageDown: 1, PageUp: -1 }[event.key], back = event.key === 'Escape' || event.key.toLowerCase() === 'g';
      if (way) markTile(marked + way); else if (back) closeMap(); else if (['Enter', ' '].includes(event.key) && !event.target.closest?.('.toolbar')) closeMap(marked); else return;
      event.preventDefault(); return;
    }
    if (event.key === 'Escape' && event.currentTarget !== dialog) { dialog.close(); return; }
    if (event.ctrlKey || event.metaKey || event.altKey || (event.target.closest?.('.live-sheet') && (event.target.tagName === 'INPUT' || [' ', 'Enter'].includes(event.key)))) return;
    // A number and then Enter goes to that slide, as in other slide shows.
    if (/^\d$/.test(event.key)) { typed = (typed + event.key).slice(-3); return; }
    if (event.key === 'Enter' && typed) { event.preventDefault(); const to = Number(typed); typed = ''; go(to); return; }
    typed = '';
    if (event.key.toLowerCase() === 'g') { event.preventDefault(); openMap(); return; }
    if (event.key.toLowerCase() === 'h') { const list = names(), at = list.indexOf(lit) + 1; if (list.length) light(at < list.length ? list[at] : lit); return; }
    const act = keyAction(event);
    if (act) { event.preventDefault(); go(act); }
  }
  // All slides at once, like a table seen from above. The screen shrinks to its place on it, and the slide that is chosen grows until it fills the screen.
  const map = element('div', 'slide-map'), grid = element('div', 'slide-grid');
  let marked = 0, moving = null;
  map.hidden = true; map.append(grid); map.setAttribute('role', 'group'); map.setAttribute('aria-label', 'All slides');
  const across = () => Math.min(slides.length, innerWidth < innerHeight ? 2 : 6, Math.max(2, Math.ceil(Math.sqrt(slides.length))));
  function markTile(i) { marked = Math.min(slides.length - 1, Math.max(0, i)); [...grid.children].forEach((tile, k) => tile.toggleAttribute('data-on', k === marked)); grid.children[marked].focus({ preventScroll: true }); grid.children[marked].scrollIntoView({ block: 'nearest' }); }
  // Where the grid has to stand for one tile to lie exactly over the screen.
  function over(i) {
    const tile = grid.children[i].firstChild.getBoundingClientRect(), all = grid.getBoundingClientRect(), full = screen.getBoundingClientRect(), k = full.width / tile.width;
    return 'translate(' + (full.left - all.left - (tile.left - all.left) * k) + 'px,' + (full.top - all.top - (tile.top - all.top) * k) + 'px) scale(' + k + ')';
  }
  const glide = (from, to) => grid.animate([{ transform: from }, { transform: to }], { duration: calm(project) ? 1 : 520, easing: 'cubic-bezier(.35,.05,.2,1)', fill: 'both' });
  function openMap() {
    if (!map.hidden || moving) return;
    cover.hidden = true; map.hidden = false; map.style.setProperty('--across', across()); map.style.setProperty('--rows', Math.min(4, Math.ceil(slides.length / across())));
    grid.replaceChildren(...slides.map((_, i) => { const tile = element('button', 'slide-tile', element('div', 'slide-face'), element('span', '', String(i + 1))); tile.type = 'button'; tile.setAttribute('aria-label', 'Slide ' + (i + 1)); tile.onclick = () => closeMap(i); return tile; }));
    // The slide on the screen is drawn first, as far as it has come. The others follow a few at a time, so nothing waits for them.
    const draw1 = i => grid.children[i]?.firstChild.replaceChildren(frame(project, draw, slides[i], i === index ? done : total(i)));
    draw1(index); markTile(index);
    const rest = slides.map((_, i) => i).filter(i => i !== index).sort((a, b) => Math.abs(a - index) - Math.abs(b - index)), mine = grid.firstChild;
    const more = () => { const until = performance.now() + 5; while (rest.length && performance.now() < until) draw1(rest.shift()); if (rest.length && grid.firstChild === mine) requestAnimationFrame(more); };
    requestAnimationFrame(more);
    moving = glide(over(index), 'none'); moving.onfinish = () => { moving?.cancel(); moving = null; };
    mapButton.setAttribute('aria-pressed', 'true');
  }
  function closeMap(to = index) {
    if (map.hidden || moving) return;
    if (to !== index) { index = to; done = total(); lit = null; }
    // What was chosen is already whole on the map, so it arrives whole, without coming in again.
    screen.replaceChildren(frame(project, draw, slides[index], done, lit)); paint();
    grid.children[index].scrollIntoView({ block: 'nearest' });
    moving = glide('none', over(index));
    moving.onfinish = () => { moving = null; map.hidden = true; grid.replaceChildren(); player.focus(); if (later) { const next = later; later = null; renew(next); } };
    mapButton.setAttribute('aria-pressed', 'false');
  }
  const mapButton = action('All slides', () => map.hidden ? openMap() : closeMap());
  mapButton.title = 'See every slide at once (G)';
  let following = Boolean(follow && live?.linked()), asking = false;
  const heart = live && setInterval(async () => { if (!following || asking) return; asking = true; const before = fault;
    // Excel may hold a file for a moment while it saves. The last figures stay, and the show asks again.
    try { renew(await live.follow()); fault = live.lost() ? 'The file cannot be found. The last figures stay.' : ''; } catch (error) { fault = error.message; } finally { asking = false; }
    if (fault !== before) { tell(); if (!sheet.hidden) fillSheet(); } }, 2000);
  // What was typed is worked out first and drawn a moment later, so that no single step is long enough to be felt.
  let coming = null, filled = '';
  function soon(next) { if (!coming) setTimeout(() => { const last = coming; coming = null; renew(last); }); coming = next; }
  function fillSheet(problem) {
    // Every chart on the slide, but the same column of the same table only once.
    const shown = slides[index].items.filter(x => x.type === 'chart' && x.kind !== 'bridge').map(it => ({ it, data: chartData(project, it) })).filter((x, i, all) => x.data && all.findIndex(y => y.data && y.it.table === x.it.table && y.data.series[0].name === x.data.series[0].name) === i), held = sheet.ownerDocument.activeElement?.dataset?.live;
    const row = ({ it, data }, n) => (name, i) => {
      const value = data.series[0].values[i], input = element('input', ''), put = next => { try { input.value = next; soon(live.set(it.table, data.series[0].name, i, next)); } catch (error) { fillSheet(error.message); } };
      Object.assign(input, { type: 'number', step: 'any', value: value ?? '', onchange: () => { if (input.value !== '') put(Number(input.value)); } });
      input.setAttribute('aria-label', name + ', ' + data.series[0].name); input.dataset.live = n + '-' + i + 'n';
      const by = (label, more, words) => { const b = action(label, () => put(Number((Number(input.value) + more).toPrecision(15)))); b.setAttribute('aria-label', words + ' for ' + name); b.dataset.live = n + '-' + i + label; return b; };
      return element('div', 'live-row', element('span', '', name), by('−', -1, 'One less'), input, by('+', 1, 'One more'));
    };
    const file = live.linked() ? action(following ? 'Pause the connected file' : 'Follow the connected file', () => { following = !following; fault = ''; tell(); fillSheet(); }) : null, doubts = live.doubts(index);
    problem ??= fault;
    // The same rows as before: only the figures are written again, and what someone is typing stays.
    const key = JSON.stringify([index, following, problem, doubts, shown.map(x => [x.it.table, x.data.series[0].name, x.data.labels])]);
    if (key === filled && sheet.firstChild) {
      shown.forEach((x, n) => x.data.series[0].values.forEach((v, i) => { const box = sheet.querySelector('[data-live="' + n + '-' + i + 'n"]'); if (box && (v === null || Number(box.value) !== v) && box !== box.ownerDocument.activeElement) box.value = v ?? ''; }));
      return;
    }
    filled = key;
    file?.setAttribute('aria-pressed', String(following));
    sheet.replaceChildren(element('strong', '', 'Live figures'), ...(problem ? [element('p', 'bad', problem)] : []), ...(file ? [file] : []),
      ...(doubts.length ? [element('p', 'bad', 'Taken off the screen, because it may not be right any more: ' + doubts.map(x => '“' + x + '”').join(' '))] : []),
      ...(shown.length ? shown.flatMap((x, n) => [element('span', 'live-head', x.data.series[0].name), ...x.data.labels.map(row(x, n))]) : [element('p', '', 'This slide has no chart whose figures can be changed here.')]), element('p', '', 'What you change here also changes in the Builder. Undo there brings it back.'));
    if (held) sheet.querySelector('[data-live="' + held + '"]')?.focus();
  }
  function openSheet() {
    const home = presenter?.open ? presenter.nodes.live : player;
    if (sheet.hidden || sheet.parentNode !== home) { home.append(sheet); sheet.hidden = false; fillSheet(); } else sheet.hidden = true;
    liveButton.setAttribute('aria-pressed', String(!sheet.hidden));
  }
  const liveButton = action('Live figures', openSheet);
  sheet.hidden = true; sheet.setAttribute('aria-label', 'Live figures');
  dialog.onkeydown = keys;
  screen.onclick = event => {
    if (event.target.closest('video')) return;
    const row = event.target.dataset.row, piece = event.target.closest('.piece'), it = row !== undefined && slides[index].items[[...piece.parentNode.children].indexOf(piece)], name = it && chartData(project, it)?.labels[row];
    if (name && chartData(project, { ...it, mark: name }).mark >= 0) light(name); else go('next');
  };
  function openPresenter() {
    if (presenter?.open) { presenter.view.focus(); return; }
    presenter = presenterWindow(keys, { notes: 'p', live: 'div', label: 'p', next: 'div' }, 'Keys work in either window: arrows, Page Up and Page Down to move, a number and Enter for a slide, H to highlight, G for all slides, B for a black screen, Esc to finish.');
    if (!presenter) { status('Your browser blocked the presenter window. Allow pop-ups for this page.', true); return; }
    presenter.nodes.next.className = 'next-slide';
    paint();
  }
  const second = action('Presenter view', openPresenter); second.dataset.second = '';
  const player = element('div', 'player', screen, cover, map, line, toolbar(action('← Previous', () => go('previous')), counter, action('Next →', () => go('next')), mapButton, second, ...(live ? [liveButton] : []), action('Exit', () => dialog.close())));
  player.tabIndex = -1;
  // After a mouse click the keys go back to the show, so Space moves on instead of pressing that button again.
  player.addEventListener('click', event => { if (event.detail && map.hidden && !event.target.closest('video') && !event.composedPath().includes(sheet)) player.focus(); });
  dialog.setAttribute('aria-label', 'Presentation');
  dialog.append(player);
  dialog.oncancel = event => { if (!map.hidden) { event.preventDefault(); closeMap(); } };
  // A computer that goes to sleep in the middle of a talk helps nobody.
  let awake = null;
  const stayOn = async () => { if (document.visibilityState === 'visible' && dialog.isConnected) awake = await navigator.wakeLock?.request('screen').catch(() => null); };
  document.addEventListener('visibilitychange', stayOn);
  dialog.onclose = () => { clearInterval(heart); document.removeEventListener('visibilitychange', stayOn); awake?.release().catch(() => {}); presenter?.close(); dialog.remove(); closed(); };
  document.body.append(dialog);
  dialog.showModal();
  player.focus();
  player.requestFullscreen?.().catch(() => {});
  // The first slide comes in like the others.
  screen.append(element('div', 'canvas-slide'));
  tell(); paint(); stayOn();
  if (typing) openSheet();
}
