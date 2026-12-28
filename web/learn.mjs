// The Learn page: how to install the app, and lessons in which a person does a real job on a practice copy, with the real buttons.
import { grown } from './days.mjs';
import { sampleProject } from './layouts.mjs';
import { makeTable } from './table.mjs';
import { calm, pace } from './comfort.mjs';
const visible = node => node.getClientRects().length > 0;
const find = selector => () => [...document.querySelectorAll(selector)].find(visible);
const named = (label, where = '#page') => () => [...document.querySelectorAll(where + ' :is(button,summary)')].find(node => visible(node) && (node.textContent.trim() === label || node.getAttribute('aria-label') === label));
const page = (view, say) => ({ at: find('nav [data-view=' + view + ']'), say, click: true, view });
const type = (node, value) => { node.focus({ preventScroll: true }); node.value = value; node.dispatchEvent(new Event('input', { bubbles: true })); node.dispatchEvent(new Event('change', { bubbles: true })); };
const cell = (row, column) => find('.sheet input[aria-label="' + column + ', row ' + row + '"]');
const hope = project => project.tables[0]?.rows[0]?.[2];

// Slides with three mistakes, as they happen when somebody types in a hurry. All figures are made up.
export function faulty() {
  const deck = sampleProject(), words = (slide, from, to) => { const item = deck.slides[slide].items.find(x => x.text === from); item.text = to; };
  words(2, 'Riverside welcomes the most people', 'Hope welcomes the most people');
  words(2, '143 came to the worship service. That is 25 more than in Hope.', '134 came to the worship service in Riverside.');
  words(4, 'Every church walks to its own goal', 'Grace visited the most homes');
  return deck;
}
export const nextQuarter = () => makeTable('Practice file, next quarter', [['Church', 'Sabbath School', 'Worship service'], ['Hope', 70, 151], ['Grace', 41, 90], ['Riverside', 77, 139], ['Hillview', 35, 62]]);

// Each step points at something. "click" waits for it to be pressed, "until" waits for something to be true, and neither waits for Next.
// "show" does the step for the person; a step with "click" is shown by pressing the button. "give" puts a button in the box itself.
// A step marked "maybe" is passed over when its button is not there, for example because the sample is already open.
// "practice" makes the copy that the lesson works on, and "own" is where the person goes with what was learned.
export const LESSONS = [
  { id: 'present', view: 'builder', group: 'start', title: 'Make your first slides', about: 'Type a figure, get finished slides, and present them.', minutes: 2, practice: sampleProject,
    own: ['Use my own figures', ({ practice, navigate }) => { practice.data(); navigate('builder'); }], end: 'You can now make slides from any table. Copy cells in Excel or Google Sheets and paste them under Data.', steps: [
    page('builder', 'Builder is where you make slides. Press it.'),
    { at: find('[data-step=data]'), say: 'This is a practice copy, so try anything. Slides start with figures: press Data.', click: true },
    { at: cell(1, 'Sabbath School'), say: 'More people came to Hope this quarter. Press this box, type 90 and press Enter.', until: ({ practice }) => practice.now().tables[0]?.rows[0]?.[1] === 90, show: node => type(node, '90') },
    { at: named('Make slides from this table'), say: 'Now press this. The slides are drawn from your figures.', click: true },
    { at: find('.slides-strip > button:nth-of-type(2)'), say: 'Your slides are ready. The second one already says 90, for Hope. Press it.', click: true },
    { at: find('.slides-strip > button:nth-of-type(3)'), say: 'Press the third slide. The chart is drawn from your table, and its title was worked out from it too.', click: true },
    { at: () => [...document.querySelectorAll('.builder-panel button')].find(node => visible(node) && node.textContent.endsWith('Aurora')), say: 'Press Aurora, a set of colors. All slides change together.', click: true, maybe: true },
    { at: find('.stage .piece.chart'), say: 'Press the chart. The tools for it appear beside it.', until: () => document.querySelector('.stage .piece.chart[aria-pressed=true]'), show: node => node.focus({ preventScroll: true }) },
    { at: named('Animate'), say: 'Animate decides what waits for your click in front of people. Highlight and Headline are here too.', maybe: true },
    { at: named('Undo'), say: 'Undo takes back your last change. Press it as often as you need.' },
    { at: named('Present'), say: 'Press Present. The arrow keys move on, and Esc brings you back.', click: true },
  ] },
  { id: 'next', view: 'builder', group: 'start', title: 'Make next quarter’s report', about: 'Open the new file. Charts and sentences change together.', minutes: 2, practice: sampleProject,
    end: 'Next quarter, open last quarter’s presentation, then the new Excel file with the same churches and columns.', steps: [
    page('builder', 'Press Builder first.'),
    { at: find('.slides-strip > button:nth-of-type(3)'), say: 'This is last quarter’s report. Press the third slide. Riverside has the most people.', click: true },
    { at: find('.stage'), say: 'New totals have come in. Open the practice file. A window shows each old sentence beside its new one. Read them, then press Replace figures.',
      give: ['Open the practice file', ({ practice, render }) => { practice.bring([nextQuarter()]); render(); }], until: ({ practice }) => hope(practice.now()) === 151 },
    { at: find('.slides-strip'), say: 'The charts and titles follow the new figures. A new slide shows what changed. Look through them.' },
    { at: () => [...document.querySelectorAll('.stage .piece.text')].find(node => node.textContent.includes('more than in Hope')), say: 'One sentence is not true any more: “25 more than in Hope”. The app does not guess. It marks the slide and leaves those words to you.', maybe: true },
    { at: named('Undo'), say: 'Not what you wanted? One Undo brings last quarter back.' },
  ] },
  { id: 'mistakes', view: 'builder', group: 'start', title: 'Find three mistakes', about: 'A small challenge. Find wrong figures before the board does.', minutes: 3, practice: faulty,
    end: 'You found all three. Check slides misses mistakes too, so still read every slide once.', steps: [
    page('builder', 'Press Builder first.'),
    { at: find('[data-step=export]'), say: 'Somebody typed this report in a hurry, and three things are wrong. Press Share.', click: true },
    { at: find('.check-slides'), say: 'Check slides compares your words with your tables. It found all three. Read what it says.' },
    { at: named('Change to 143'), say: 'The digits were swapped. Here the right figure is known, so one press corrects it.', until: ({ practice }) => practice.wrong().length < 3, show: node => node.click() },
    { say: 'Your turn: correct the other two. Press Go to slide, press the wrong words, then Edit. The tables are right.', left: ({ practice }) => practice.wrong().length, until: ({ practice }) => !practice.wrong().length },
  ] },
  { id: 'church', view: 'church', group: 'church', title: 'Count your church for a quarter', about: 'Type totals, see what they say, and close the month.', minutes: 3, steps: [
    page('church', 'My church is for one local church. Press it.'),
    { at: named('See a sample'), say: 'Start with the sample. Every figure in it is fictional.', click: true, maybe: true },
    { at: find('.church-form .card'), say: 'Type totals only, never names. An empty box means “not counted”, and it is left out.' },
    { at: find('.flock'), say: 'Each dot is a person. The two rows below are the people to look for.', maybe: true },
    { at: find('.found-list'), say: 'These sentences are worked out from what you typed, with a next step for each one.', maybe: true },
    { at: named('Add to my calendar'), say: 'The app looks ahead: when to ask about new members, and whether a plan was done. This saves the days as reminders, without any figure.' },
    { at: named('Each month: remittance'), say: 'The treasurer has a page too. Press it.', click: true },
    { at: find('.church-live .card'), say: 'It adds the month, compares it with the deposit slip and finds missing receipt numbers.' },
    { at: named('Print to sign'), say: 'This prints one page for the treasurer, the elder and the pastor to sign.' },
  ] },
  { id: 'territory', view: 'territory', group: 'church', title: 'See your territory', about: 'Find the towns that still wait for a church.', minutes: 2, steps: [
    page('territory', 'Territory is a map of your towns. Press it.'),
    { at: named('See a sample'), say: 'Open the sample map. The towns are real, and every answer is made up.', click: true, maybe: true },
    { at: find('.towns-map'), say: 'Full dot: a church. Half dot: a care group. Ring: none known. Small point: nobody has answered yet. Press a dot to open its town.' },
    { at: named('Send this territory'), say: 'A church sends its answers to the mission, and the mission sends town totals to the union.' },
  ] },
  { id: 'safe', view: 'sources', group: 'church', title: 'Keep your work safe', about: 'Lock files with a password and get them back.', minutes: 2, steps: [
    page('builder', 'Press Builder first.'),
    { at: find('.saving'), say: 'Your slides are saved on this device as you go. In Chrome or Edge you can also keep a locked copy in Google Drive, OneDrive or Dropbox from here.' },
    { at: named('File'), say: 'Press File.', click: true },
    { at: named('Save locked project'), say: 'This makes a file that opens only with your password. Nobody can recover a forgotten password, so keep it somewhere safe.' },
    page('sources', 'Now press Import data.'),
    { at: find('.keep'), say: 'Imported reports are not saved by themselves. Download a locked backup here before you close the page, and open it here later.' },
  ] },
  { id: 'board', view: 'board', group: 'union', title: 'See a union’s whole history', about: 'Play years of figures, then open a locked report.', minutes: 3, steps: [
    page('board', 'The Union board brings the reports of many missions together. Press it.'),
    { at: named('See a sample'), say: 'Start with the sample. Every figure in it is fictional.', click: true, maybe: true },
    { at: find('.board-panel'), say: 'Each band or crowd is one mission or conference. Press one to look closer.' },
    { at: named('Play history'), say: 'Press this to watch the years go by.', click: true },
    { at: named('Try a locked report'), say: 'A careful mission locks its report before sending it. Press this to receive one.', click: true, maybe: true },
    { at: find('.board-locked'), say: 'Nobody can read it without the password. The sample’s password is written here. Type it and press Open it.', until: () => !document.querySelector('.board-locked'), maybe: true,
      show: node => { type(node.querySelector('input'), node.textContent.match(/“(.+?)”/)[1]); [...node.querySelectorAll('button')].find(b => b.textContent === 'Open it').click(); } },
    { at: find('.board-happening'), say: 'Reports that just came in are listed here.', maybe: true },
    { at: named('Show on screen'), say: 'Press this to fill the whole screen, for a meeting or a wall display. Close brings you back.', click: true },
  ] },
  { id: 'quarter', view: 'studio', group: 'union', title: 'Tell the story of a quarter', about: 'Turn one quarter into slides, step by step.', minutes: 2, steps: [
    page('studio', 'Studio shows one quarter as a set of slides. Press it.'),
    { at: find('.film > button:nth-of-type(2)'), say: 'Each small picture is one measure. Press the second one.', click: true, maybe: true },
    { at: find('.scopebar'), say: 'Choose which union, mission or church, and which quarter, to talk about.' },
    { at: named('Story mode'), say: 'Story mode tells the figure in four steps: the total, the months, the comparison and what to discuss. Press it. Studio brings you back.', click: true },
  ] },
];

const GROUPS = { start: ['Slides and reports', 'For everyone. Begin here.'], church: ['Your local church', 'For the clerk, the treasurer and the elder.'], union: ['Mission, conference and union', 'For people who gather many reports.'] };

const KEY = 'open-knots-learned';
const learned = () => { try { return JSON.parse(localStorage.getItem(KEY)) ?? []; } catch { return []; } };
const remember = id => { try { localStorage.setItem(KEY, JSON.stringify([...new Set([...learned(), id])])); } catch { /* The lesson still ends well. */ } };
const newest = list => { const done = learned(); return list.find(lesson => !done.includes(lesson.id)); };
// The lesson that helps on this page: the first one that was not finished yet, or the first one again.
export const nextFor = view => { const list = LESSONS.filter(lesson => lesson.view === view); return newest(list) ?? list[0]; };

let stop = () => {};
export async function start(lesson, ui) {
  const { element, action, navigate, practice } = ui;
  stop();
  if (lesson.practice) { await practice.begin(lesson.practice()); if (ui.view() === 'builder') ui.render(); }
  let index = 0, since = performance.now(), frame = 0, brought = null, over = false, showing = false;
  const ring = element('div', 'tour-ring'), hand = element('div', 'tour-hand'), count = element('p', 'tour-count'), bar = element('i'), say = element('p', 'tour-say'), next = action('Next', () => forward(), true), give = action('', () => { const step = lesson.steps[index]; if (!step.until(ui)) step.give[1](ui); }, true), quit = action('Stop', () => stop());
  const box = element('section', 'tour', count, element('div', 'tour-bar', bar), say, element('p', 'tour-keys', 'F6 moves between this box and the marked button. Esc stops the lesson.'), element('div', 'toolbar', give, next, quit));
  box.tabIndex = -1; hand.hidden = true;
  box.setAttribute('aria-label', 'Lesson: ' + lesson.title); say.setAttribute('aria-live', 'polite');
  for (const node of [ring, box, hand]) { node.popover = 'manual'; document.body.append(node); node.showPopover?.(); }
  const target = () => lesson.steps[index]?.at?.(), waits = step => step.click || step.until, shows = step => step.click || step.show;
  const placed = step => lesson.title + ' · ' + (step.left ? step.left(ui) + ' left' : index + 1 + ' of ' + lesson.steps.length);
  function go(to, keys = false) {
    if (keys) box.focus({ preventScroll: true });
    index = to; since = performance.now(); brought = null;
    const step = lesson.steps[index];
    bar.style.transform = 'scaleX(' + Math.min(1, index / lesson.steps.length) + ')';
    give.hidden = !step?.give;
    if (!step) return finish();
    if (step.view && ui.view() === step.view) return go(index + 1, keys);
    count.textContent = placed(step);
    say.textContent = step.say;
    if (step.give) give.textContent = step.give[0];
    next.hidden = Boolean(step.give);
    next.textContent = !waits(step) ? 'Next' : shows(step) ? 'Show me' : 'Skip this step';
    next.classList.toggle('primary', !waits(step));
  }
  function finish() {
    over = true; remember(lesson.id);
    count.textContent = 'Done'; next.hidden = true; quit.textContent = 'Close';
    say.textContent = (lesson.end ?? 'You finished “' + lesson.title + '”.') + (lesson.practice ? ' Your own presentation is back, unchanged.' : '');
    const after = newest(LESSONS), buttons = [];
    if (lesson.own) buttons.push(action(lesson.own[0], () => { stop(); lesson.own[1](ui); }, true));
    if (after) buttons.push(action('Next lesson: ' + after.title, () => start(after, ui).catch(() => {}), !lesson.own));
    quit.before(...buttons);
  }
  // "Show me" moves a pointer to the button and presses it, so nobody is left behind and nothing is skipped.
  async function forward() {
    const at = index, step = lesson.steps[at], node = target();
    if (showing) return;
    if (!waits(step) || !shows(step) || !node) return go(at + 1);
    showing = true;
    try {
      if (!calm()) {
        const from = next.getBoundingClientRect(), to = node.getBoundingClientRect(), place = r => 'translate(' + (r.left + Math.min(r.width / 2, 200)) + 'px,' + (r.top + Math.min(r.height / 2, 120)) + 'px)';
        hand.hidden = false;
        await hand.animate([{ transform: place(from), opacity: 0 }, { opacity: 1, offset: .2 }, { transform: place(to), opacity: 1, offset: .8 }, { transform: place(to) + ' scale(.6)', opacity: 1 }], { duration: 750 * pace(), easing: 'cubic-bezier(.4,0,.2,1)' }).finished;
      }
      if (index === at && !over) (step.show ?? (it => it.click()))(target() ?? node);
    } finally { showing = false; hand.hidden = true; }
  }
  const press = event => { const step = lesson.steps[index]; if (step?.click && target()?.contains(event.target)) setTimeout(go, 0, index + 1, event.detail === 0); };
  // A press made with the keyboard brings the keyboard back to the box, so the next step is close by.
  const key = event => {
    if (event.key === 'Escape' && box.contains(document.activeElement)) { event.preventDefault(); stop(); }
    else if (event.key === 'F6' && !box.hidden) {
      event.preventDefault();
      const node = target(), into = node && (node.matches('button,summary,a,input,textarea') ? node : node.querySelector('button,summary,a,input,textarea,[tabindex]'));
      (box.contains(document.activeElement) && into ? into : box).focus();
    }
  };
  function follow() {
    frame = requestAnimationFrame(follow);
    // A window over the page has its own buttons, so the lesson waits until it is closed.
    box.hidden = ring.hidden = Boolean(document.querySelector('dialog[open]'));
    if (box.hidden) { since = performance.now(); return; }
    // Whoever left the practice copy, or finished with it, is back in the real work.
    if (lesson.practice && !over && !practice.on) return stop();
    if (over && practice.end() && ui.view() === 'builder') ui.render();
    const step = lesson.steps[index], node = over ? null : target(), waited = performance.now() - since;
    ring.hidden = !node;
    if (!over && !node && step.maybe && waited > 700) return go(index + 1);
    if (!over && step.until && waited > 700 && step.until(ui)) return go(index + 1);
    if (!over && step.left && count.textContent !== placed(step)) count.textContent = placed(step);
    if (!node) { box.style.left = '12px'; box.style.top = (innerWidth <= 760 && !over ? 12 : innerHeight - box.offsetHeight - 12) + 'px'; return; }
    if (brought !== index) { brought = index; const r = node.getBoundingClientRect(); if (r.top < 0 || r.bottom > innerHeight) node.scrollIntoView({ block: r.height > innerHeight * .6 ? 'start' : 'center' }); }
    const r = node.getBoundingClientRect(), gap = 12, w = box.offsetWidth, h = box.offsetHeight;
    Object.assign(ring.style, { left: r.left - 6 + 'px', top: r.top - 6 + 'px', width: r.width + 12 + 'px', height: r.height + 12 + 'px' });
    // Below it, above it or beside it, inside the window. A target too large for that is covered as little as possible.
    const inside = (x, y) => [Math.max(12, Math.min(innerWidth - w - 12, x)), Math.max(12, Math.min(innerHeight - h - 12, y))];
    const covered = ([x, y]) => Math.max(0, Math.min(x + w, r.right) - Math.max(x, r.left)) * Math.max(0, Math.min(y + h, r.bottom) - Math.max(y, r.top));
    const spots = [[r.left, r.bottom + gap], [r.left, r.top - gap - h], [r.right + gap, r.top], [r.left - gap - w, r.top], [innerWidth, innerHeight], [0, innerHeight], [innerWidth, 0], [0, 0]].map(spot => inside(...spot));
    const [x, y] = spots.reduce((best, spot) => covered(spot) < covered(best) ? spot : best);
    box.style.left = x + 'px'; box.style.top = y + 'px';
  }
  stop = () => { cancelAnimationFrame(frame); document.removeEventListener('click', press, true); document.removeEventListener('keydown', key, true); ring.remove(); box.remove(); hand.remove(); stop = () => {};
    if (lesson.practice && practice.end() && ui.view() === 'builder') ui.render(); };
  document.addEventListener('click', press, true); document.addEventListener('keydown', key, true);
  go(0, true); follow();
}

const INSTALL = {
  file: ['One file', 'Easiest. Nothing to install.', ['Get the file Open_Knots.html from the person who shared Open Knots with you.', 'Save it on your computer, for example in Documents.', 'Double-click it. It opens in your browser and works without internet.']],
  app: ['Installed app', 'Opens in its own window, like other programs.', ['Install Node.js from nodejs.org. Choose the version marked LTS.', 'On github.com/Klydo131/Open-Knots choose Code, then Download ZIP. Unpack it.', 'Open a terminal in that folder, type node server.mjs and press Enter.', 'Open http://127.0.0.1:4876 in Chrome or Edge and choose Install app at the top.', 'From now on, open Open Knots from your programs. The terminal can stay closed.']],
};
let way = 'file';
export function learn(ui) {
  const { element, action, text, toolbar, card, render } = ui, done = learned();
  queueMicrotask(() => grown(LESSONS.filter(l => done.includes(l.id)).length / LESSONS.length));
  const heading = element('div', 'page-title', element('div', '', element('h1', '', 'Learn Open Knots'), text('Learn by doing a real job with sample figures. Your own slides are never touched.')));
  const first = newest(LESSONS), state = lesson => (done.includes(lesson.id) ? 'Done' : 'About ' + lesson.minutes + ' minutes');
  const lead = first && element('section', 'learn-next', element('div', '', element('p', 'hint', done.length ? done.length + ' of ' + LESSONS.length + ' lessons done' : 'New here? Begin with this one.'), element('h2', '', first.title), text(first.about + ' ' + state(first) + '.')), action(done.length ? 'Start the next lesson' : 'Start', () => ui.teach(first), true));
  const row = lesson => {
    const known = done.includes(lesson.id), open = element('button', 'lesson', element('span', 'lesson-mark', known ? '✓' : String(LESSONS.indexOf(lesson) + 1)), element('span', '', element('strong', '', lesson.title), element('span', '', lesson.about)), element('small', '', known ? 'Do it again' : state(lesson)));
    open.type = 'button'; open.onclick = () => ui.teach(lesson); if (known) open.dataset.done = '';
    return open;
  };
  const lessons = Object.entries(GROUPS).map(([key, [name, about]]) => card(element('h2', '', name), text(about, 'hint'), ...LESSONS.filter(lesson => lesson.group === key).map(row)));
  const ways = element('div', 'segmented', ...Object.entries(INSTALL).map(([key, [label]]) => { const b = action(label, () => { way = key; render(); document.querySelector('.learn-install [aria-pressed=true]')?.focus({ preventScroll: true }); }); b.setAttribute('aria-pressed', String(way === key)); return b; }));
  const install = card(element('h2', '', 'Put it on another computer'), ways, text(INSTALL[way][1]), element('ol', 'board-steps', ...INSTALL[way][2].map(line => element('li', '', line))),
    text('This works on Windows, Mac and Linux. Your work does not move by itself: save a locked project and open it on the other computer.', 'hint'));
  install.classList.add('learn-install');
  const guide = element('a', '', 'Open the full guide on GitHub'); // Nothing is loaded from there until it is pressed.
  Object.assign(guide, { href: 'https://github.com/Klydo131/Open-Knots/blob/main/docs/guide.md', target: '_blank', rel: 'noopener noreferrer' });
  return [heading, ...(lead ? [lead] : []), element('div', 'learn-grid', ...lessons), install,
    card(element('h2', '', 'How an app like this is made'), text('You can describe it to an AI that writes the code, or write the code yourself. The guide shows both, with a small first app to try.'), guide)];
}
