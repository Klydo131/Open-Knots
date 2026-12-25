// The first page: the seven threads that are the sign of Open Knots, the tools, and a quarter of Sabbaths that people can turn from 3D into a table.
import { DAYS, isSabbath, scene } from './days.mjs';
import { calm } from './comfort.mjs';
import { depthParts, depthSvg, turnable } from './depth.mjs';
import { atHome, pictureOf, receiveFiles, takeDeck } from './builder.mjs';
import { LAYOUTS, sampleProject } from './layouts.mjs';
import { LESSONS, start } from './learn.mjs';
import { dataItem, newId, show, textItem } from './project.mjs';
import { clip, makeTable } from './table.mjs';
import { STEPS, threads } from './threads.mjs';

const TITLE = 'One quarter of Sabbaths', SERVICES = ['Sabbath School', 'Worship', 'Youth service'], SABBATHS = Array.from({ length: 13 }, (_, i) => String(i + 1));
// Sample figures, one list for each service. The thirteenth Sabbath is a special one in Adventist churches.
const figures = [[96, 101, 99, 108, 104, 112, 109, 117, 113, 121, 118, 126, 148], [168, 174, 171, 182, 179, 190, 186, 197, 193, 205, 201, 212, 236], [52, 49, 58, 55, 63, 60, 66, 71, 64, 74, 70, 79, 92]];
const HUES = { low: '#28406a', high: '#a9cdf5', line: '#ffffff2b', shade: '#0a0b0d' };

const attendance = () => makeTable('Sample attendance', [['Church', 'Sabbath School', 'Worship service'], ['Hope', 64, 118], ['Grace', 41, 86], ['Riverside', 77, 143], ['Hillview', 35, 62]]);
const years = () => makeTable('Sample years', [['Year', 'Worship service', 'Visitors'], ['2021', 212, 18], ['2022', 248, 25], ['2023', 301, 31], ['2024', 322, 44], ['2025', 367, 52], ['2026', 409, 67]]);
const deckOf = (theme, table, items) => ({ ...sampleProject(), theme, tables: [table], slides: [{ notes: '', items }] });
// Slides to begin with. Each is made from sample figures, which the Builder lets people replace.
const STARTS = [['Chart', 'Dawn', attendance], ['Counted dots', 'Lagoon', attendance], ['Then and now', 'Iris', years], ['Dashboard', 'Paper', attendance], ['Words and chart', 'Marigold', attendance], ['3D and 2D', 'Ember', attendance]];

export function home(ui) {
  const { element, action, text, toolbar, status, navigate } = ui, mine = atHome();
  const attempt = task => async () => { status(''); try { await task(); } catch (error) { status(error.message, true); } };
  const go = (title, view, primary) => action(title, () => navigate(view), primary);

  const stage = element('div', 'quarter-stage'), said = element('p', 'quarter-said'), rest = 'Drag it to turn it. Point at a column to read it.';
  let w = 640 / 72, h = 296 / 72;
  const draw = (at, into) => { return depthSvg(depthParts({ rows: SERVICES, columns: SABBATHS, cells: figures, ...at, w, h, colors: HUES, show, cut: clip, size: w < 6 ? 10.5 : 13 }), w, h, '#f3f1ec', '"Instrument Sans",sans-serif', into); };
  const view = turnable({ rows: () => 3, calm, draw, tip: (event, cell) => { said.textContent = cell ? SERVICES[cell[0]] + ', Sabbath ' + SABBATHS[cell[1]] + ': ' + figures[cell[0]][cell[1]] : rest; } });
  said.textContent = rest; stage.append(view.node); new ResizeObserver(() => { w = Math.max(300, stage.clientWidth) / 72; h = Math.max(200, stage.clientHeight - 44) / 72; view.redraw(); }).observe(stage);
  const toSlide = action('Put this on a slide', attempt(async () => {
    const table = makeTable('Sample quarter', [['Sabbath', ...SERVICES], ...SABBATHS.map((name, i) => ['Sabbath ' + name, ...figures.map(list => list[i])])]), heading = textItem('Headline', { text: 'One quarter, thirteen Sabbaths', x: .7, y: .6, w: 11.9, h: .9, size: 44 });
    await takeDeck({ title: TITLE, theme: 'Aurora', tables: [table], slides: [{ notes: '', items: [heading, { ...dataItem('chart', table, { x: .7, y: 1.6, w: 11.9, h: 5.6 }), kind: 'depth', values: SERVICES, title: ' ' }] }] });
    navigate('builder'); status('Your picture is on a slide. Type your own figures under Data.');
  }));

  const file = element('input', 'visually-hidden');
  Object.assign(file, { type: 'file', accept: '.csv,.tsv,.txt,.xlsx,.pptx,.json', tabIndex: -1 });
  file.setAttribute('aria-label', 'Open a file');
  const open = files => { if (!files.length) return; receiveFiles([...files]); navigate('builder'); };
  file.onchange = () => open(file.files);

  const told = element('p', 'home-told', STEPS[1][1]), steps = STEPS.map(([name], i) => { const b = action(name, () => sign.go(i)); b.setAttribute('aria-pressed', String(i === 1)); return b; });
  const sign = threads({ calm, onStep: i => { told.textContent = STEPS[i][1]; steps.forEach((b, k) => b.setAttribute('aria-pressed', String(k === i))); } });
  const hero = element('section', 'home-hero', sign.canvas, element('div', 'home-frame',
    element('div', 'home-say', element('h1', '', 'Turn church figures into a story people can follow'),
      element('p', '', (isSabbath(new Date()) ? 'Happy Sabbath. ' : '') + 'Count, gather and present attendance, visits and baptisms. It works without internet, and your figures stay on this device.'),
      toolbar(go(mine?.title ? 'Continue my presentation' : 'Make a presentation', 'builder', true), file, action('Open a file', () => file.click()))),
    element('div', 'home-steps', element('div', 'home-tabs', ...steps), told)));
  sign.drag(hero);
  const quarter = element('section', 'quarter', element('div', 'quarter-say', element('h2', '', 'See the shape, then read the figures'), element('p', '', 'Three services over one quarter, in sample figures. In 3D the season stands up like land. In 2D the same picture lies down as a table with every figure.'), toSlide, said), stage);

  // Six days of work and one of rest: the seventh stands apart.
  const day = (number, view, title, about) => {
    const b = element('button', 'day', scene(number), element('strong', '', title), element('span', '', about), element('small', '', DAYS[number].from));
    b.type = 'button'; b.dataset.day = number; b.onclick = () => navigate(view); b.title = DAYS[number].words;
    return b;
  };
  const quiet = element('div', 'day', element('strong', '', 'Rest'), element('span', '', mine?.saved || 'Your work saves on this device as you go.'), element('small', '', DAYS[7].from));
  quiet.dataset.day = 7; quiet.title = DAYS[7].words;
  const doors = element('div', 'home-week',
    day(1, 'builder', 'Make slides', 'Words, pictures, figures and movement.'), day(2, 'studio', 'Brief the board', 'Gather reports and check a quarter.'), day(3, 'territory', 'See my territory', 'Every town, reached or waiting.'),
    day(4, 'board', 'Show the union', 'Years of history on one live screen.'), day(5, 'learn', 'Learn', 'Short lessons on the real app.'), day(6, 'church', 'Count my church', 'Totals, and who needs a visit.'), quiet);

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
  const seek = action('Find a tool, a task or a lesson', () => ui.find());
  seek.classList.add('home-find'); seek.prepend(document.querySelector('#find svg').cloneNode(true));
  const page = element('div', 'home', hero,
    element('div', 'home-rest',
      element('div', 'home-head', element('h2', '', 'Where do you want to start?'), seek), doors, quarter,
      element('div', 'home-head', element('h2', '', 'Start from a slide'), text(mine?.title ? 'It is added after your slides.' : 'Pick one, then replace the sample figures with yours.')), starts,
      element('div', 'home-foot',
        element('div', '', element('h2', '', 'New here?'), text('A short lesson points at the real buttons and waits for you.'), toolbar(action('Start the lesson', () => start(LESSONS[0], ui)), go('All lessons', 'learn'))),
        element('div', '', element('h2', '', 'Quarterly reports'), text('Check reports from churches, approve them and brief the board.'), toolbar(go('Import data', 'sources'), go('Open Studio', 'studio'))),
        element('div', '', element('h2', '', 'Yours, and private'), text('No account needed, and no cost. Nothing leaves this device unless you send it. Save a locked copy so that you never lose your work.')))));
  // A file can be dropped anywhere on the page.
  page.ondragover = event => { if (event.dataTransfer.types.includes('Files')) { event.preventDefault(); page.classList.add('dropping'); } };
  page.ondragleave = event => { if (!page.contains(event.relatedTarget)) page.classList.remove('dropping'); };
  page.ondrop = event => { if (!event.dataTransfer.files.length) return; event.preventDefault(); page.classList.remove('dropping'); open(event.dataTransfer.files); };
  return [page];
}
