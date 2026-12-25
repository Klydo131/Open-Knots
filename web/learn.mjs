// The Learn page: how to install the app, and lessons that point at the real buttons and wait for the person to use them.
import { grown } from './days.mjs';
const visible = node => node.getClientRects().length > 0;
const find = selector => () => [...document.querySelectorAll(selector)].find(visible);
const named = (label, where = '#page') => () => [...document.querySelectorAll(where + ' :is(button,summary)')].find(node => visible(node) && (node.textContent.trim() === label || node.getAttribute('aria-label') === label));
const page = (view, say) => ({ at: find('nav [data-view=' + view + ']'), say, click: true });

// Each step points at something. "click" waits for it to be pressed, "until" waits for something to be true, and neither waits for Next.
// A step marked "maybe" is passed over when its button is not there, for example because the sample is already open.
export const LESSONS = [
  { id: 'present', title: 'Make a presentation', about: 'Type figures, add words, pick colors and present.', minutes: 2, steps: [
    page('builder', 'Builder is where you make slides. Press it.'),
    { at: find('[data-step=data]'), say: 'Every presentation starts with figures. Press Data.', click: true },
    { at: find('.sheet'), say: 'This is a small spreadsheet. Press any cell and type to change it. You can also open an Excel file.', maybe: true },
    { at: find('[data-step=slides]'), say: 'Now press Slides to turn the figures into pictures.', click: true },
    { at: find('.slides-strip > button:nth-of-type(3)'), say: 'Press the third slide. Its chart is drawn from the table you just saw.', click: true, maybe: true },
    { at: find('.stage .piece.chart'), say: 'Press the chart. The tools for it appear beside it.', until: () => document.querySelector('.stage .piece.chart[aria-pressed=true]'), maybe: true },
    { at: find('.quick'), say: 'Highlight brings one bar forward. Headline offers a sentence worked out from your figures. Animate chooses what waits for a click.', maybe: true },
    { at: find('.insert-bar'), say: 'These add words, pictures, a chart or a drawing. Try a layout puts the same words and figures in other places.' },
    { at: named('Undo'), say: 'Made a mistake? Undo takes back your last changes, one at a time.' },
    { at: find('[data-step=export]'), say: 'Press Share to see what you can make.', click: true },
    { at: find('.ways'), say: 'PowerPoint, Excel, PDF and more. The notes on each say what does not carry over.' },
    { at: named('Present'), say: 'Press Present to show it. The arrow keys move on, pressing a bar lights it up, G shows all slides, and Esc brings you back here.', click: true },
  ] },
  { id: 'board', title: 'See a union’s whole history', about: 'Play years of figures, then open a locked report.', minutes: 3, steps: [
    page('board', 'The Union board brings the reports of many missions together. Press it.'),
    { at: named('See a sample'), say: 'Start with the sample. Every figure in it is fictional.', click: true, maybe: true },
    { at: find('.board-panel'), say: 'Each band or crowd is one mission or conference. Press one to look closer.' },
    { at: named('Play history'), say: 'Press this to watch the years go by.', click: true },
    { at: named('Try a locked report'), say: 'A careful mission locks its report before sending it. Press this to receive one.', click: true, maybe: true },
    { at: find('.board-locked'), say: 'Nobody can read it without the password. The sample’s password is written here. Type it and press Open it.', until: () => !document.querySelector('.board-locked'), maybe: true },
    { at: find('.board-happening'), say: 'Reports that just came in are listed here.', maybe: true },
    { at: named('Show on screen'), say: 'Press this to fill the whole screen, for a meeting or a wall display. Close brings you back.', click: true },
  ] },
  { id: 'church', title: 'Count your church for a quarter', about: 'Type totals, see what they say and make slides for the church board.', minutes: 3, steps: [
    page('church', 'My church is for one local church. Press it.'),
    { at: named('See a sample'), say: 'Start with the sample. Every figure in it is fictional.', click: true, maybe: true },
    { at: find('.church-form .card'), say: 'Type totals only, never names. An empty box means “not counted”, and it is left out.' },
    { at: find('.flock'), say: 'Each dot is a person. The two rows below are the people to look for.', maybe: true },
    { at: find('.found-list'), say: 'These sentences are worked out from what you typed, with a next step for each one.', maybe: true },
    { at: named('Add to my calendar'), say: 'The app looks ahead: when to ask about new members, and whether a plan was done. This saves the days as reminders, without any figure.' },
    { at: named('Each month: remittance'), say: 'The treasurer has a page too. Press it.', click: true },
    { at: find('.church-live .card'), say: 'It adds the month, compares it with the deposit slip and finds missing receipt numbers.' },
    { at: named('Print to sign'), say: 'This prints one page for the treasurer, the elder and the pastor to sign.' },
    page('territory', 'Now press Territory.'),
    { at: named('See a sample'), say: 'Open the sample map. The towns are real, and every answer is made up.', click: true, maybe: true },
    { at: find('.towns-map'), say: 'Full dot: a church. Half dot: a care group. Ring: none known. Small point: nobody has answered yet. Press a dot to open its town.' },
    { at: named('Send this territory'), say: 'A church sends its answers to the mission, and the mission sends town totals to the union.' },
  ] },
  { id: 'quarter', title: 'Tell the story of a quarter', about: 'Turn one quarter into slides, step by step.', minutes: 2, steps: [
    page('studio', 'Studio shows one quarter as a set of slides. Press it.'),
    { at: find('.film > button:nth-of-type(2)'), say: 'Each small picture is one measure. Press the second one.', click: true, maybe: true },
    { at: find('.scopebar'), say: 'Choose which union, mission or church, and which quarter, to talk about.' },
    { at: named('Story mode'), say: 'Story mode tells the figure in four steps: the total, the months, the comparison and what to discuss. Press it. Studio brings you back.', click: true },
  ] },
  { id: 'safe', title: 'Keep your work safe', about: 'Lock files with a password and get them back.', minutes: 2, steps: [
    page('builder', 'Press Builder first.'),
    { at: find('.saving'), say: 'Your slides are saved on this device as you go. In Chrome or Edge you can also keep a locked copy in Google Drive, OneDrive or Dropbox from here.' },
    { at: named('File'), say: 'Press File.', click: true },
    { at: named('Save locked project'), say: 'This makes a file that opens only with your password. Nobody can recover a forgotten password, so keep it somewhere safe.' },
    page('sources', 'Now press Import data.'),
    { at: find('.keep'), say: 'Imported reports are not saved by themselves. Download a locked backup here before you close the page, and open it here later.' },
  ] },
];

const KEY = 'open-knots-learned';
const learned = () => { try { return JSON.parse(localStorage.getItem(KEY)) ?? []; } catch { return []; } };
const remember = id => { try { localStorage.setItem(KEY, JSON.stringify([...new Set([...learned(), id])])); } catch { /* The lesson still ends well. */ } };

let stop = () => {};
export function start(lesson, { element, action, navigate }) {
  stop();
  let index = 0, since = performance.now(), frame = 0, brought = null, over = false;
  const ring = element('div', 'tour-ring'), count = element('p', 'tour-count'), say = element('p', 'tour-say'), next = action('Next', () => go(index + 1), true), quit = action('Stop', () => stop());
  const box = element('section', 'tour', count, say, element('p', 'tour-keys', 'F6 moves between this box and the marked button. Esc stops the lesson.'), element('div', 'toolbar', next, quit));
  box.tabIndex = -1;
  box.setAttribute('aria-label', 'Lesson: ' + lesson.title); say.setAttribute('aria-live', 'polite');
  for (const node of [ring, box]) { node.popover = 'manual'; document.body.append(node); node.showPopover?.(); }
  const target = () => lesson.steps[index]?.at();
  function go(to, keys = false) {
    if (keys) box.focus({ preventScroll: true });
    index = to; since = performance.now(); brought = null;
    const step = lesson.steps[index];
    if (!step) {
      over = true; remember(lesson.id);
      count.textContent = 'Done'; say.textContent = 'You finished “' + lesson.title + '”.';
      next.hidden = true; quit.textContent = 'Close';
      quit.before(action('More lessons', () => { stop(); navigate('learn'); }, true));
      return;
    }
    count.textContent = lesson.title + ' · ' + (index + 1) + ' of ' + lesson.steps.length;
    say.textContent = step.say;
    const waits = step.click || step.until;
    next.textContent = waits ? 'Skip this step' : 'Next';
    next.classList.toggle('primary', !waits);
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
    const step = lesson.steps[index], node = over ? null : target(), waited = performance.now() - since;
    ring.hidden = !node;
    if (!over && !node && step.maybe && waited > 700) return go(index + 1);
    if (!over && step.until && waited > 700 && step.until()) return go(index + 1);
    if (!node) { box.style.left = '16px'; box.style.top = innerHeight - box.offsetHeight - 16 + 'px'; return; }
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
  stop = () => { cancelAnimationFrame(frame); document.removeEventListener('click', press, true); document.removeEventListener('keydown', key, true); ring.remove(); box.remove(); stop = () => {}; };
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
  const heading = element('div', 'page-title', element('div', '', element('h1', '', 'Learn Open Knots'), text('Short lessons on the real app. Each one points at a button and waits for you to press it.')));
  const lessons = LESSONS.map(lesson => {
    const known = done.includes(lesson.id), open = action(known ? 'Do it again' : 'Start', () => start(lesson, ui), !known);
    open.setAttribute('aria-label', open.textContent + ': ' + lesson.title);
    return card(element('h2', '', lesson.title), text(lesson.about), text((known ? 'Done · ' : '') + 'About ' + lesson.minutes + ' minutes', 'hint'), toolbar(open));
  });
  const ways = element('div', 'segmented', ...Object.entries(INSTALL).map(([key, [label]]) => { const b = action(label, () => { way = key; render(); document.querySelector('.learn-install [aria-pressed=true]')?.focus({ preventScroll: true }); }); b.setAttribute('aria-pressed', String(way === key)); return b; }));
  const install = card(element('h2', '', 'Put it on another computer'), ways, text(INSTALL[way][1]), element('ol', 'board-steps', ...INSTALL[way][2].map(line => element('li', '', line))),
    text('This works on Windows, Mac and Linux. Your work does not move by itself: save a locked project and open it on the other computer.', 'hint'));
  install.classList.add('learn-install');
  const guide = element('a', '', 'Open the full guide on GitHub'); // Nothing is loaded from there until it is pressed.
  Object.assign(guide, { href: 'https://github.com/Klydo131/Open-Knots/blob/main/docs/guide.md', target: '_blank', rel: 'noopener noreferrer' });
  return [heading, element('div', 'learn-grid', ...lessons), install,
    card(element('h2', '', 'How an app like this is made'), text('You can describe it to an AI that writes the code, or write the code yourself. The guide shows both, with a small first app to try.'), guide)];
}
