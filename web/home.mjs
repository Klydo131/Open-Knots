// The first page. It says what the app is for by letting people use it: the churches on the hill can be moved, and the hill can be drawn again.
import { DAYS, isSabbath, scene, skyAt } from './days.mjs';
import { atHome, pictureOf, receiveFiles, takeDeck } from './builder.mjs';
import { LAYOUTS, sampleProject } from './layouts.mjs';
import { LESSONS, start } from './learn.mjs';
import { dataItem, newId, textItem } from './project.mjs';
import { drawnRoad, roadFrame } from './road.mjs';
import { change, preview } from './show.mjs';
import { makeTable } from './table.mjs';

const THEME = 'Dawn', TITLE = 'Homes visited', GOALS = [30, 24, 40, 15], NAMES = ['Hope', 'Grace', 'Riverside', 'Hillview'];
const values = [14, 21, 26, 4];
const START = 'Drag a church along the road, or change its number. Bring each one home and its window lights up.';
let sky = null, road = 'hill', walked = false;

const visits = () => makeTable('Sample home visits', [['Church', TITLE, 'Goal'], ...NAMES.map((name, i) => [name, values[i], GOALS[i]])]);
const attendance = () => makeTable('Sample attendance', [['Church', 'Sabbath School', 'Worship service'], ['Hope', 64, 118], ['Grace', 41, 86], ['Riverside', 77, 143], ['Hillview', 35, 62]]);
const years = () => makeTable('Sample years', [['Year', 'Worship service', 'Visitors'], ['2021', 212, 18], ['2022', 248, 25], ['2023', 301, 31], ['2024', 322, 44], ['2025', 367, 52], ['2026', 409, 67]]);
const deckOf = (theme, table, items) => ({ ...sampleProject(), theme, tables: [table], slides: [{ notes: '', items }] });
// Slides to begin with. Each is made from sample figures, which the Builder lets people replace.
const STARTS = [['Chart', 'Dawn', attendance], ['Counted dots', 'Lagoon', attendance], ['Then and now', 'Iris', years], ['Dashboard', 'Paper', attendance], ['Words and chart', 'Marigold', attendance], ['Statement', 'Ember', attendance]];

// Hills far behind the road.
function hills() {
  const ns = 'http://www.w3.org/2000/svg', svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 100 40'); svg.setAttribute('preserveAspectRatio', 'none'); svg.setAttribute('class', 'home-hills'); svg.setAttribute('aria-hidden', 'true');
  for (const d of ['M0 40V27Q9 19 17 24T34 20L41 8Q43 5 45 8L54 23Q63 27 71 21T88 23T100 18V40Z', 'M0 40V33Q12 26 26 31T52 29T78 32T100 27V40Z']) { const path = document.createElementNS(ns, 'path'); path.setAttribute('d', d); svg.append(path); }
  return svg;
}

// The church at the end of the road. One window is lit for each church that has reached its goal.
function chapel(tall, [x, y]) {
  const ns = 'http://www.w3.org/2000/svg', g = document.createElementNS(ns, 'g'), u = tall * 72 / 11.5;
  const put = (d, name) => { const p = document.createElementNS(ns, 'path'); p.setAttribute('d', d); if (name) p.setAttribute('class', name); g.append(p); return p; };
  g.setAttribute('transform', `translate(${(x * 72).toFixed(1)} ${(y * 72 + 2).toFixed(1)}) scale(${u.toFixed(3)})`);
  g.setAttribute('class', 'home-chapel');
  put('M0 1V-8H-.6L2.5-14.4V-16.4H1.6V-17.2H2.5V-18.3H3.3V-17.2H4.2V-16.4H3.3V-14.4L6.4-8H15.6L17.6-4.6H17V1Z');
  put('M1.7 1V-3Q1.7-4.4 2.9-4.4Q4.1-4.4 4.1-3V1Z', 'door');
  values.forEach((v, i) => { const at = 6.7 + i * 2.55; put(`M${at}-.7V-2.6Q${at}-3.5 ${at + .75}-3.5Q${at + 1.5}-3.5 ${at + 1.5}-2.6V-.7Z`, v >= GOALS[i] ? 'window lit' : 'window'); });
  return g;
}

export function home(ui) {
  const { element, action, text, toolbar, status, navigate } = ui, mine = atHome();
  const attempt = task => async () => { status(''); try { await task(); } catch (error) { status(error.message, true); } };
  const go = (title, view, primary) => action(title, () => navigate(view), primary);

  // The stage. It is the same drawing that stands on a slide, so what works here works there.
  const screen = element('div', 'home-screen'), stage = element('div', 'home-scene', screen);
  let size = null, roadNow = null;
  function item() { return { ...dataItem('chart', visits(), { x: 0, y: 0, w: size.w - size.room, h: size.h }), kind: 'road', goal: 'Goal', road, body: size.body }; }
  function drawn() {
    const slide = pictureOf(deckOf(THEME, visits(), [item()]), 0), piece = slide.firstChild, svg = piece.querySelector('svg');
    piece.removeAttribute('style'); piece.dataset.same = 'road'; piece.dataset.id = 'road'; slide.style.background = 'none';
    svg.querySelectorAll('text:not([data-row])').forEach(x => x.remove());
    svg.setAttribute('viewBox', `0 ${.42 * 72} ${size.w * 72} ${(size.h - .42) * 72}`);
    roadNow = svg.roads[0];
    // The land lies under the road, whatever its shape.
    const line = roadNow.line, land = document.createElementNS('http://www.w3.org/2000/svg', 'path'), at = ([x, y]) => (x * 72).toFixed(1) + ' ' + (y * 72).toFixed(1), foot = size.h * 72 + 20;
    land.setAttribute('d', 'M-40 ' + foot + 'L-40 ' + (line[0][1] * 72).toFixed(1) + 'L' + line.map(at).join('L') + 'L' + (size.w * 72 + 40) + ' ' + (line.at(-1)[1] * 72).toFixed(1) + 'L' + (size.w * 72 + 40) + ' ' + foot + 'Z');
    land.setAttribute('class', 'home-land');
    // The road comes in from the edge of the page.
    const way = svg.querySelector('path[stroke-width]').cloneNode(), first = at(line[0]).split(' '); way.setAttribute('d', 'M-40 ' + first[1] + 'H' + first[0]);
    svg.prepend(land, way, chapel(size.body, [line.at(-1)[0] + size.body * .3, line.at(-1)[1]]));
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', TITLE + ', sample figures. ' + NAMES.map((n, i) => n + ': ' + values[i] + ' of ' + GOALS[i]).join('. '));
    return slide;
  }
  const still = () => { if (size) screen.replaceChildren(drawn()); };
  const walk = () => preview({}, screen.querySelector('.piece'), '');
  function measure() {
    const w = stage.clientWidth, h = stage.clientHeight;
    if (w < 200 || !h) return; // Not laid out yet.
    const per = Math.max(78, Math.min(104, w / 9)); // Pixels to an inch, so words stay readable on a phone.
    size = { w: w / per, h: h / per + .42, per, body: w < 700 ? .58 : .95, room: w < 700 ? .95 : 1.7 };
    still();
    if (!walked && mine) { walked = true; walk(); }
  }
  new ResizeObserver(measure).observe(stage);

  const boxes = NAMES.map((name, i) => {
    const input = element('input'), put = v => { values[i] = Math.max(0, Math.min(9999, Math.round(v))); input.value = values[i]; if (size) change({}, screen, drawn()); tell(i); };
    Object.assign(input, { type: 'number', min: 0, max: 9999, value: values[i], onchange: () => put(Number(input.value) || 0) });
    input.setAttribute('aria-label', name + ', homes visited, goal ' + GOALS[i]);
    const by = (sign, n, words) => { const b = action(sign, () => put(values[i] + n)); b.setAttribute('aria-label', words + ' for ' + name); return b; };
    return { input, node: element('div', 'home-count', element('strong', '', name, element('span', '', 'goal ' + GOALS[i])), by('−', -1, 'One less'), input, by('+', 1, 'One more')) };
  });

  // Said once, when the figure passes the goal.
  const there = values.map((v, i) => v >= GOALS[i]);
  function tell(i) { const now = values[i] >= GOALS[i]; if (now && !there[i]) hint.textContent = NAMES[i] + ' has reached its goal. Its window is lit.'; else if (!now && there[i]) hint.textContent = START; there[i] = now; }
  // Dragging a church along the road changes its figure. Drawing lays a new road.
  let drawing = false;
  const spot = event => { const box = stage.getBoundingClientRect(); return [(event.clientX - box.left) / size.per, (event.clientY - box.top) / size.per + .42]; };
  const along = ([x, y]) => { let best = 0, least = Infinity; roadNow.line.forEach((p, i) => { const d = Math.hypot(p[0] - x, p[1] - y); if (d < least) { least = d; best = i; } }); return roadNow.far[best] / roadNow.long; };
  const holder = event => {
    let found = -1, least = 44;
    for (const node of screen.querySelectorAll('path[data-row][data-far]')) { const r = node.getBoundingClientRect(), d = Math.hypot(Math.max(r.left - event.clientX, 0, event.clientX - r.right), Math.max(r.top - event.clientY, 0, event.clientY - r.bottom)); if (d < least) { least = d; found = Number(node.dataset.row); } }
    return least < 22 ? found : -1;
  };
  const sketch = element('div', 'home-sketch'), drawButton = action('Draw your own road', () => draw(!drawing));
  function draw(on) { drawing = on; stage.classList.toggle('drawing', on); drawButton.setAttribute('aria-pressed', String(on)); drawButton.lastChild.data = on ? 'Keep the old road' : 'Draw your own road'; hint.textContent = on ? 'Press at the left, draw to the right and let go.' : START; if (!on) sketch.replaceChildren(); }
  const hint = element('p', 'home-hint', START);
  hint.setAttribute('aria-live', 'polite');
  stage.append(sketch);
  stage.onpointerdown = event => {
    if (event.button || !size || event.target.closest('button')) return;
    if (drawing) {
      event.preventDefault(); stage.setPointerCapture(event.pointerId);
      const ns = 'http://www.w3.org/2000/svg', svg = document.createElementNS(ns, 'svg'), line = document.createElementNS(ns, 'polyline'), points = [], seen = [], { box } = roadFrame(size.w - size.room, size.h, size.body), base = stage.getBoundingClientRect();
      svg.append(line); sketch.replaceChildren(svg);
      const put = e => { const [x, y] = spot(e); points.push([(x - box.x) / box.w * 100, (y - box.y) / box.h * 100]); seen.push((e.clientX - base.left).toFixed(1) + ',' + (e.clientY - base.top).toFixed(1)); line.setAttribute('points', seen.join(' ')); };
      put(event); stage.onpointermove = put;
      stage.onpointerup = stage.onpointercancel = end => {
        stage.onpointermove = stage.onpointerup = stage.onpointercancel = null;
        // A line drawn higher or lower than people can stand is made less steep, not cut off.
        const ys = points.map(p => p[1]), low = Math.min(0, ...ys), high = Math.max(100, ...ys);
        const next = end.type === 'pointerup' && drawnRoad(points.map(([x, y]) => [Math.min(100, Math.max(0, x)), (y - low) / (high - low) * 100]));
        draw(false);
        if (!next) { hint.textContent = 'That line was too short for a road. Try a longer one.'; return; }
        road = next; still(); walk();
      };
      return;
    }
    const row = holder(event);
    if (row < 0) return;
    event.preventDefault(); stage.setPointerCapture(event.pointerId); stage.classList.add('held');
    stage.onpointermove = e => { values[row] = Math.round(along(spot(e)) * GOALS[row]); boxes[row].input.value = values[row]; still(); tell(row); };
    stage.onpointerup = stage.onpointercancel = () => { stage.onpointermove = stage.onpointerup = stage.onpointercancel = null; stage.classList.remove('held'); };
  };

  const toSlide = action('Put this on a slide', attempt(async () => {
    const table = visits(), heading = textItem('Headline', { text: 'Every church walks to its own goal', x: .7, y: .6, w: 11.9, h: .9, size: 44 });
    await takeDeck({ title: TITLE, theme: THEME, tables: [table], slides: [{ notes: '', items: [heading, { ...dataItem('chart', table, { x: .7, y: 1.7, w: 11.9, h: 5.4 }), kind: 'road', goal: 'Goal', road }] }] });
    navigate('builder'); status('Your road is on a slide. Type your own figures under Data.');
  }), true);

  const file = element('input', 'visually-hidden');
  Object.assign(file, { type: 'file', accept: '.csv,.tsv,.txt,.xlsx,.pptx,.json', tabIndex: -1 });
  file.setAttribute('aria-label', 'Open a file');
  const open = files => { if (!files.length) return; receiveFiles([...files]); navigate('builder'); };
  file.onchange = () => open(file.files);

  const hero = element('section', 'home-hero',
    element('div', 'home-say', element('h1', '', 'Turn church figures into a story people can follow'),
      element('div', '', element('p', '', (isSabbath(new Date()) ? 'Happy Sabbath. ' : '') + 'Count, gather and present attendance, visits and baptisms. It works without internet, and your figures stay on this device.'),
        toolbar(go(mine?.title ? 'Continue my presentation' : 'Make a presentation', 'builder', true), file, action('Open a file', () => file.click())))),
    stage,
    element('div', 'home-play', element('div', 'home-ask', element('strong', '', TITLE + ' (sample)'), hint), ...boxes.map(b => b.node), element('div', 'home-do', drawButton, toSlide)));
  const now = new Date(), light = element('button', 'home-light'), skies = ['dawn', 'day', 'dusk', 'night'];
  sky ??= skyAt(now); light.type = 'button';
  const shine = () => { hero.dataset.sky = sky; light.setAttribute('aria-label', 'It is ' + { dawn: 'morning', day: 'daytime', dusk: 'sunset', night: 'night' }[sky] + ' here. Change the time of day'); light.title = 'Change the time of day'; };
  light.onclick = () => { sky = skies[(skies.indexOf(sky) + 1) % 4]; shine(); };
  shine(); stage.prepend(light, hills());

  // Six days of work and one of rest: the seventh stands apart.
  const day = (number, view, title, about) => {
    const b = element('button', 'day', element('strong', '', title), element('span', '', about), scene(number), element('small', '', DAYS[number].from));
    b.type = 'button'; b.dataset.day = number; b.onclick = () => navigate(view); b.title = DAYS[number].words;
    return b;
  };
  const rest = element('div', 'day', element('strong', '', 'Rest'), element('span', '', mine?.saved || 'Your work saves on this device as you go.'), scene(7), element('small', '', DAYS[7].from));
  rest.dataset.day = 7; rest.title = DAYS[7].words;
  const doors = element('div', 'home-week',
    day(1, 'builder', 'Make slides', 'Words, pictures, figures and movement.'), day(2, 'studio', 'Brief the board', 'Gather reports and check a quarter.'), day(3, 'territory', 'See my territory', 'Every town, reached or waiting.'),
    day(4, 'board', 'Show the union', 'Years of history on one live screen.'), day(5, 'learn', 'Learn', 'Short lessons on the real app.'), day(6, 'church', 'Count my church', 'Totals, and who needs a visit.'), rest);
  new IntersectionObserver((found, watch) => { if (found.some(x => x.isIntersecting)) { doors.classList.add('come'); watch.disconnect(); } }, { threshold: .15 }).observe(doors);

  const starts = element('div', 'home-starts', ...STARTS.map(([name, theme, make]) => {
    const table = make(), slide = () => ({ notes: '', items: LAYOUTS[name](table, 'plain').map(x => ({ ...x, id: newId() })) });
    const picture = pictureOf(deckOf(mine?.title ? mine.theme : theme, table, slide().items), 0), b = element('button', 'home-start', picture, element('span', '', name));
    picture.setAttribute('aria-hidden', 'true'); b.type = 'button';
    b.onclick = attempt(async () => { await takeDeck({ title: name, theme, tables: [table], slides: [slide()] }); navigate('builder'); status('Your slide is here. Replace the sample figures with yours.'); });
    return b;
  }));

  if (mine?.title) {
    const last = element('button', 'home-start mine', mine.picture(), element('span', '', mine.title));
    last.type = 'button'; last.firstChild.setAttribute('aria-hidden', 'true'); last.onclick = () => navigate('builder'); starts.prepend(last);
  }
  const page = element('div', 'home', hero,
    element('div', 'home-rest',
      element('h2', '', 'Where do you want to start?'), doors,
      element('div', 'home-head', element('h2', '', 'Start from a slide'), text(mine?.title ? 'It is added after your slides.' : 'Pick one, then replace the sample figures with yours.')), starts,
      element('div', 'home-foot',
        element('div', '', element('h2', '', 'New here?'), text('A short lesson points at the real buttons and waits for you.'), toolbar(action('Start the lesson', () => start(LESSONS[0], ui)), go('All lessons', 'learn'))),
        element('div', '', element('h2', '', 'Quarterly reports'), text('Check reports from churches, approve them and brief the board.'), toolbar(go('Import data', 'sources'), go('Open Studio', 'studio'))),
        element('div', '', element('h2', '', 'Yours, and private'), text('No account and no cost. Nothing leaves this device unless you send it. Save a locked copy so that you never lose your work.')))));
  // A file can be dropped anywhere on the page.
  page.ondragover = event => { if (event.dataTransfer.types.includes('Files')) { event.preventDefault(); page.classList.add('dropping'); } };
  page.ondragleave = event => { if (!page.contains(event.relatedTarget)) page.classList.remove('dropping'); };
  page.ondrop = event => { if (!event.dataTransfer.files.length) return; event.preventDefault(); page.classList.remove('dropping'); open(event.dataTransfer.files); };
  return [page];
}
