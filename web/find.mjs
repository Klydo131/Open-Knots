// One way to find everything. Every tool belongs to one of three steps, and the same three steps stand in the menu, in Find and under every tool.
export const STEPS = [
  { id: 'gather', name: 'Gather', about: 'Count, or bring in a file.' },
  { id: 'connect', name: 'Connect', about: 'Put many reports together.' },
  { id: 'present', name: 'Present', about: 'Show it on slides or on a screen.' },
];
// "words" are other names people use, some in Filipino. They are looked through but never shown.
export const TOOLS = [
  { view: 'church', step: 'gather', name: 'My church', about: 'Count one local church', words: 'members attendance clerk treasurer visit sabbath simbahan iglesia miyembro bilang baptism bautismo binyag' },
  { view: 'territory', step: 'gather', name: 'Territory', about: 'Towns with and without a church', words: 'map towns places reach unreached mission mapa bayan teritoryo' },
  { view: 'sources', step: 'gather', name: 'Import data', about: 'Bring in quarterly reports', words: 'csv upload open file restore backup excel ulat' },
  { view: 'board', step: 'connect', name: 'Union board', about: 'Years of history on one screen', words: 'dashboard history live conference mission union totals growth baptisms bautismo unyon kasaysayan' },
  { view: 'reviews', step: 'connect', name: 'Review', about: 'Check reports church by church', words: 'approve check double count suriin' },
  { view: 'library', step: 'connect', name: 'Library & history', about: 'Approved totals of this session', words: 'snapshot saved archive' },
  { view: 'builder', step: 'present', name: 'Builder', about: 'Make and show slides', words: 'presentation powerpoint slides deck chart picture video canva gumawa presentasyon' },
  { view: 'studio', step: 'present', name: 'Studio', about: 'Brief the board on a quarter', words: 'quarterly briefing story png pdf' },
  { view: 'rooms', name: 'Private and public', about: 'Names stay in, totals go out', words: 'sensitive secret hidden names members register gifts donors consent law room pribado lihim' },
  { view: 'home', name: 'Home', about: 'Start here', words: 'begin start front' },
  { view: 'learn', name: 'Learn', about: 'Short lessons on the real app', words: 'help tutorial guide how install tulong paano' },
  { view: 'overview', name: 'Overview', about: 'Where the quarter stands', words: 'summary status progress reporting' },
  { view: 'directory', name: 'Map & sources', about: 'Public directory of the church', words: 'world division offices institutions' },
  { view: 'model', name: 'Data model', about: 'What each word in a file means', words: 'standard columns definition format template' },
  { view: 'account', name: 'Account', about: 'Password, recovery and sign-in', words: 'login sign in password forgot security lock privacy profile' },
  { view: 'feedback', name: 'Feedback', about: 'What you told us', words: 'problem bug report suggestion notes' },
];
// Tasks that begin inside a tool. "press" names what is pressed there, by its data-step or by its label.
export const TASKS = [
  { name: 'Add a chart to a slide', view: 'builder', press: ['=slides', 'Chart'], words: 'graph bars line pie dots data' },
  { name: 'Add words to a slide', view: 'builder', press: ['=slides', 'Text'], words: 'text title headline type' },
  { name: 'Add a picture to a slide', view: 'builder', press: ['=slides', 'Picture'], words: 'photo image larawan' },
  { name: 'Present live figures', view: 'builder', press: ['=export', 'Present live'], words: 'live real time follow file excel update during show meeting stage' },
  { name: 'Change colors and design', view: 'builder', press: ['=slides', 'Design'], words: 'theme look background kulay' },
  { name: 'Type or paste figures', view: 'builder', press: ['=data'], words: 'table spreadsheet excel sheets cells numbers data' },
  { name: 'Make a PowerPoint, Excel or PDF file', view: 'builder', press: ['=export'], words: 'download export share send print save power bi google slides i-download' },
  { name: 'Bring in the figures of the next period', view: 'builder', press: ['=data'], words: 'replace update new quarter month next report refresh last time what changed bago' },
  { name: 'See whether a change is unusual', view: 'board', press: [], words: 'usual range chance normal real change rose fell trend compare control chart karaniwan' },
  { name: 'Compare churches of different sizes fairly', view: 'board', press: [], words: 'size small large rank ranking best highest lowest members rate expected funnel laki' },
  { name: 'See what became of a decision', view: 'board', press: [], words: 'meeting minutes committee plan follow up action result outcome decided pasya' },
  { name: 'Check slides for mistakes', view: 'builder', press: ['=export'], words: 'proof review wrong numbers error verify spelling contrast check mali' },
  { name: 'Save a locked copy', view: 'builder', press: ['File', 'Save locked project'], words: 'password protect backup encrypt' },
  { name: 'Hand over to the next officer', view: 'church', press: [], words: 'handover new clerk treasurer turnover change records' },
  { name: 'See who to ask about next', view: 'church', press: ['Each quarter'], words: 'new members first year reminder calendar friend baptized plan' },
  { name: 'Count tithe and offerings', view: 'church', press: ['Each month: remittance'], words: 'treasurer money receipt deposit remittance ikapu handog' },
];

const plain = text => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const split = text => plain(text).split(/[^\p{L}\p{N}]+/u).filter(Boolean);
// One wrong, missing, extra or swapped letter.
function near(a, b) {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  const [x, y] = [a.slice(i), b.slice(i)];
  return x.slice(1) === y.slice(1) || x === y.slice(1) || x.slice(1) === y || (x[0] === y[1] && x[1] === y[0] && x.slice(2) === y.slice(2));
}
// Every typed word has to be found. A name that begins with it comes first, then other words. A slip of one letter is forgiven only when nothing else is found.
export const search = (list, typed) => { const exact = rank(list, typed); return exact.length ? exact : rank(list, typed, true); };
function rank(list, typed, loose) {
  const asked = split(typed);
  if (!asked.length) return [];
  return list.map((entry, i) => {
    const name = split(entry.name), rest = split((entry.about ?? '') + ' ' + (entry.words ?? ''));
    let score = 0;
    for (const word of asked) {
      const at = name.findIndex(x => x.startsWith(word));
      const found = at === 0 ? 0 : at > 0 ? 1 : rest.some(x => x.startsWith(word)) ? 3 : loose && word.length > 3 && [...name, ...rest].some(x => near(word, x)) ? 6 : null;
      if (found === null) return null;
      score += found;
    }
    return { entry, score, i };
  }).filter(Boolean).sort((a, b) => a.score - b.score || a.i - b.i).map(x => x.entry);
}

const shown = node => node.getClientRects().length > 0, labelOf = node => (node.textContent.trim() || node.getAttribute('aria-label') || '').replace(/\s+/g, ' ');
// A button inside a closed menu counts too: its menu is opened first.
const closed = node => node.closest('details:not([open])');
function buttonsHere() {
  const seen = new Set();
  return [...document.querySelectorAll('#page :is(button,summary)')].filter(node => {
    const name = labelOf(node);
    if (node.disabled || node.closest('.path,[hidden]') || name.length < 3 || name.length > 44 || !/\p{L}{2}/u.test(name) || seen.has(name) || !(shown(node) || closed(node))) return false;
    seen.add(name);
    return true;
  }).map(node => ({ name: labelOf(node), about: 'On this page', node }));
}
function press(node) {
  for (let menu = closed(node); menu && node.parentNode !== menu; menu = closed(node)) menu.open = true;
  node.scrollIntoView({ block: 'center' });
  node.focus({ preventScroll: true });
  node.click();
}
function doTask(task, navigate) {
  navigate(task.view);
  for (const step of task.press) {
    const node = step[0] === '=' ? document.querySelector('#page [data-step=' + step.slice(1) + ']') : [...document.querySelectorAll('#page :is(button,summary)')].find(x => labelOf(x) === step && (shown(x) || closed(x)));
    if (!node) return;
    if (node.tagName !== 'SUMMARY' || !node.parentNode.open) press(node);
  }
}

const has = view => document.querySelector('nav [data-view="' + view + '"]');
export function openFind({ element, navigate, extra = [] }) {
  if (document.querySelector('dialog[open]') || document.body.dataset.gate !== undefined) return;
  const here = buttonsHere(), tools = TOOLS.filter(tool => has(tool.view)), everything = [...tools, ...TASKS, ...extra, ...here];
  const dialog = element('dialog', 'find'), box = element('input', 'action'), list = element('div', 'find-list'), told = element('p', 'visually-hidden');
  Object.assign(box, { type: 'search', placeholder: 'Type a tool, a task or a button', autocomplete: 'off', spellcheck: false, enterKeyHint: 'go' });
  box.setAttribute('aria-label', 'Find'); told.setAttribute('role', 'status');
  const run = entry => { dialog.close(); if (entry.node) press(entry.node); else if (entry.run) entry.run(); else if (entry.press) doTask(entry, navigate); else navigate(entry.view); };
  const row = entry => { const b = element('button', 'find-row', element('strong', '', entry.name), element('span', '', entry.about ?? 'In ' + TOOLS.find(tool => tool.view === entry.view).name)); b.type = 'button'; b.onclick = () => run(entry); return b; };
  const group = (title, about, rows) => rows.length ? [element('section', 'find-group', element('h3', '', title, ...(about ? [element('small', '', about)] : [])), ...rows.map(row))] : [];
  function fill() {
    const typed = box.value.trim(), found = search(everything, typed).slice(0, 12);
    list.classList.toggle('steps', !typed);
    if (!typed) { told.textContent = ''; list.replaceChildren(...STEPS.flatMap(step => group(step.name, step.about, tools.filter(tool => tool.step === step.id))), ...group('Often needed', '', TASKS)); }
    else {
      told.textContent = found.length === 1 ? '1 found' : found.length + ' found';
      list.replaceChildren(...(found.length ? found.map(row) : [element('p', 'hint', 'Nothing has that name. Try one short word, such as chart, map or password.')]));
    }
    list.scrollTop = 0;
  }
  box.oninput = fill;
  dialog.onkeydown = event => {
    // What is typed here must not reach the tool behind.
    event.stopPropagation();
    const rows = [...list.querySelectorAll('.find-row')], at = rows.indexOf(document.activeElement), way = { ArrowDown: 1, ArrowUp: -1 }[event.key];
    if (way) { event.preventDefault(); (rows[at + way] ?? (way < 0 ? box : rows.at(-1)))?.focus(); }
    else if (event.key === 'Enter' && event.target === box) { event.preventDefault(); if (box.value.trim()) rows[0]?.click(); }
    else if (event.key === 'Escape' || isFindKey(event)) { event.preventDefault(); dialog.close(); }
    else if (event.target !== box && event.key.length === 1 && event.key !== ' ' && !event.ctrlKey && !event.metaKey && !event.altKey) box.focus();
  };
  dialog.onclick = event => { if (event.target === dialog) dialog.close(); };
  dialog.onclose = () => dialog.remove();
  const shut = element('button', 'action', 'Close'); shut.type = 'button'; shut.onclick = () => dialog.close();
  dialog.setAttribute('aria-label', 'Find');
  dialog.append(element('div', 'find-top', box, shut), told, list);
  fill();
  document.body.append(dialog);
  dialog.showModal();
  box.focus();
}
export const isFindKey = event => (event.ctrlKey || event.metaKey) && !event.altKey && !event.shiftKey && event.key.toLowerCase() === 'k';

// The same three steps under every tool, so the next one is always in the same place.
export function pathFor(view, { element, navigate }) {
  const mine = TOOLS.find(tool => tool.view === view);
  if (!mine?.step) return null;
  const at = STEPS.findIndex(step => step.id === mine.step);
  return Object.assign(element('section', 'path', ...STEPS.map((step, i) => {
    const part = element('div', 'path-step', element('h2', '', step.name), element('p', '', step.about), element('div', 'path-tools', ...TOOLS.filter(tool => tool.step === step.id && has(tool.view)).map(tool => {
      const b = element('button', 'action', tool.name);
      b.type = 'button'; b.title = tool.about; b.onclick = () => navigate(tool.view);
      if (tool.view === view) b.setAttribute('aria-current', 'page');
      return b;
    })));
    if (i === at) part.dataset.here = '';
    return part;
  })), { ariaLabel: 'Gather, connect, present' });
}
