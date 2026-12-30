// The page where a local church types its totals: one sheet a quarter and one sheet a month. The sums and sentences come from flock.mjs.
import { madeWith } from './comfort.mjs';
import { DONE, FIELDS, GROUPS, KINDS, PROMISE, ahead, calendar, churchTable, findings, firstYear, fullName, givingTable, grouped, handover, hasFigures, monthsOf, plansToSend, moved, newBook, usuals, openBook, quartersOf, remittance, sampleBook } from './flock.mjs';
import { churchDeck } from './layouts.mjs';
import { keepPlace, lookNow, takeDeck } from './builder.mjs';
import { peopleParts, toSvg } from './art.mjs';
import { ask, handOver, newPassword, passwordBox, showBox } from './ask.mjs';
import { MAX_LOCKED_BYTES, lock, lockedParts, unlock } from './lock.mjs';
import { keeper } from './store.mjs';
import { PLACES } from './places.mjs';
import { showTown } from './territory.mjs';
import { cellValue } from './table.mjs';
import { periodName, shift } from './history.mjs';
import { grown } from './days.mjs';

const today = new Date(), thisMonth = today.getFullYear() + '-' + String(today.getMonth() + 1).padStart(2, '0');
const quarterOf = month => month.slice(0, 4) + ' Q' + Math.ceil(month.slice(5) / 3);
let book = newBook(), quarter = quarterOf(thisMonth), month = thisMonth, sheet = 'quarter', opened = null, sample = false;

const keep = keeper('church', 'My church');
// The sample is never kept, so it cannot replace a church's own figures.
const changed = () => { if (!sample) keep.later(() => JSON.stringify(book)); };

const SECTIONS = [
  ['Your people', 'From the clerk’s record book, on the last day of the quarter.', ['members', 'acms', 'baptism']],
  ['On a usual Sabbath', 'Count three or four Sabbaths and type the average.', ['attendance', 'sabbath_school', 'youth', 'visitors', 'care_groups']],
  ['Where is everyone?', 'Go through the book with the elders and put each member in one group. The Church Manual asks for this every three months.', Object.keys(GROUPS)],
  ['Faithfulness', 'How many members, never who and never how much.', ['tithe', 'offerings']],
];

export function church(ui) {
  const { element, action, text, toolbar, card, status, download, navigate, active } = ui, render = () => keepPlace(ui.render);
  if (!opened) { opened = keep.open(openBook).then(found => { if (found) book = found; }).finally(() => { opened = 'yes'; if (active()) render(); }); }
  if (opened !== 'yes') return [element('h1', '', 'Opening your church…')];
  const attempt = task => async () => { status(''); try { await task(); } catch (error) { status(error.message, true); } };
  const button = (title, task, primary) => action(title, attempt(task), primary), field = (label, control) => element('label', 'field', label, control);
  const say = n => n.toLocaleString('en', { minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2 });
  const live = element('div', 'church-live'), saving = element('span', 'church-kept'), name = () => book.church || 'Our church';
  const q = () => book.quarters[quarter] ?? {}, m = () => book.months[month] ??= { deposit: null, lines: [] };

  // Boxes whose text is not a number. They count as empty, so the page says so instead of agreeing.
  const boxes = [], unread = () => boxes.filter(([, box]) => box.getAttribute('aria-invalid') === 'true').map(([label, box]) => [box.closest('fieldset')?.querySelector('legend').textContent, label].filter(Boolean).join(', ') + ': this cannot be read, so it is not counted.');
  // An empty box means "not counted". It never becomes a zero.
  function figure(label, value, put, { money = false, previous } = {}) {
    const box = Object.assign(element('input'), { inputMode: money ? 'decimal' : 'numeric', autocomplete: 'off', value: value == null ? '' : money ? say(value).replaceAll(',', '') : value, placeholder: previous == null ? '' : 'Last time ' + say(previous) });
    box.oninput = () => {
      const typed = box.value.trim(), n = cellValue(typed), good = typed === '' || typeof n === 'number' && n >= 0 && n < 1e12 && (money ? Math.abs(n * 100 - Math.round(n * 100)) < 1e-4 : Number.isSafeInteger(n));
      box.setAttribute('aria-invalid', String(!good)); box.title = good ? '' : money ? 'Type an amount, such as 1250.50' : 'Type a whole number';
      put(good && typed !== '' ? n : null); changed(); paint();
    };
    boxes.push([label, box]);
    return label ? field(label, box) : box;
  }
  const words = (label, value, put, hint = '') => { const box = Object.assign(element('input'), { value, placeholder: hint, maxLength: ['Church', 'City or town', 'Mission or conference'].includes(label) ? 120 : 200, autocomplete: 'off' }); box.oninput = () => { put(box.value); changed(); paint(); }; return field(label, box); };
  const setQuarter = (key, value) => { const now = book.quarters[quarter] ??= {}; if (value === null || value === '') delete now[key]; else now[key] = value; };

  function dots() {
    const rows = Object.entries(GROUPS).map(([key, [label]]) => [label, q()[key] ?? 0]);
    if (!grouped(q())) return [text('Fill in “Where is everyone?” and each member appears here as a dot.', 'hint')];
    const w = 6, h = 4.6, { rows: drawn, size, each, name: side } = peopleParts({ labels: rows.map(r => r[0]), series: [{ values: rows.map(r => r[1]) }] }, w, h), ns = 'http://www.w3.org/2000/svg', node = document.createElementNS(ns, 'svg');
    node.setAttribute('viewBox', '0 24 432 300'); node.setAttribute('class', 'flock'); node.setAttribute('role', 'img'); node.setAttribute('aria-label', rows.map(r => r.join(': ')).join(', '));
    drawn.forEach((row, i) => {
      const make = (tag, set, words) => { const n = document.createElementNS(ns, tag); for (const [k, v] of Object.entries(set)) n.setAttribute(k, v); if (words) n.textContent = words; node.append(n); }, y = (row.y + .42) * 72 + size / 3;
      if (row.d.length) make('path', { d: toSvg(row.d), class: i > 2 ? 'away' : 'near' });
      make('text', { x: 0, y, 'font-size': size * .82 }, row.label); make('text', { x: Math.min(row.end * 72, 432 - 24), y, 'font-size': size, class: 'count' }, say(row.value));
    });
    return [node, ...(each > 1 ? [text('One dot is ' + each + ' people.', 'hint')] : [])];
  }
  function paint() {
    saving.textContent = sample ? 'Sample. Every figure is fictional.' : keep.note;
    slides.disabled = opens.disabled = sheet === 'quarter' && !Object.keys(FIELDS).some(key => q()[key] != null);
    if (active()) grown(boxes.length ? boxes.filter(([, box]) => box.value.trim()).length / boxes.length : 0);
    if (sheet === 'quarter') {
      const found = [...unread().map(title => ({ kind: 'check', title })), ...findings(book, quarter)];
      // Said only while no count has a long enough past, so that nobody waits for a sentence that cannot come yet.
      const moving = usuals(book, quarter), wait = moving.length && !moving.some(x => x.verdict) ? Math.min(...moving.map(x => x.missing)) : 0;
      live.replaceChildren(card(element('h2', '', 'Every dot is a person'), ...dots(), element('p', 'verse', '“Be thou diligent to know the state of thy flocks.” ', element('cite', '', 'Proverbs 27:23'))),
        card(element('h2', '', 'What the figures say'), ...(found.length ? [element('ul', 'found-list', ...found.map(x => element('li', x.kind, element('strong', '', x.title), x.text && element('span', '', x.text))))] : [text('Type what you know. Empty boxes are left out, and nothing is guessed.', 'hint')]), ...(wait ? [text('With ' + wait + ' more ' + (wait === 1 ? 'quarter' : 'quarters') + ' in a row, older ones included, this page can say whether a change is unusual or may be chance.', 'hint')] : [])), looking());
      return;
    }
    const sum = remittance(month, m());
    sum.faults.unshift(...unread());
    const ready = sum.lines.length && !sum.faults.length;
    print.disabled = !sum.lines.length;
    live.replaceChildren(card(element('h2', '', periodName(month)), element('p', 'church-total', say(sum.total)),
      element('dl', 'church-sums', ...Object.entries(KINDS).filter(([key]) => sum.totals[key]).flatMap(([key, label]) => [element('dt', '', label), element('dd', '', say(sum.totals[key]))])),
      ...(sum.faults.length ? [element('ul', 'found-list', ...sum.faults.map(fault => element('li', 'check', fault)))] : [text(!sum.lines.length ? 'Type one line for each Sabbath.' : m().deposit == null ? 'Dates, receipts and amounts are complete. Type the deposit slip to compare it.' : 'Dates, receipts, amounts and deposit agree.', ready ? 'callout' : 'hint')]),
      element('p', 'verse', '“It is required in stewards, that a man be found faithful.” ', element('cite', '', '1 Corinthians 4:2'))));
  }

  const ready = () => { if (!book.church.trim() || !book.town.trim()) throw new Error('Type the name of your church and its town first. The mission’s board knows a church by both, so write them the same way each time.'); if (unread().length) throw new Error(unread()[0]); };
  const send = (title, file, table, note) => handOver(ui, title, file, table, note, ready);
  // The plan is asked about each time and shown word for word, so nobody sends more than they read.
  const sendReport = () => {
    const plans = plansToSend(book, quarter), tick = Object.assign(element('input'), { type: 'checkbox' });
    const box = element('div', 'send-plan', element('label', 'check', tick, element('span', '', 'Also send our plan, so that the mission can help')),
      element('ul', '', ...plans.map(p => { const q = book.quarters[p], done = p === plans.at(-1) && book.quarters[shift(p, -3)]?.what && DONE[q.done]; return element('li', '', [q.what && 'After ' + p + ': ' + q.what + ([q.who, q.when].some(Boolean) ? ' (' + [q.who, q.when].filter(Boolean).join(', ') + ')' : ''), done && 'The plan before it: ' + done].filter(Boolean).join('. ')); })),
      text('The mission reads exactly these words. If a name of a person is in them, change it first.', 'hint'));
    return handOver(ui, 'Download for the Union board', fileName(quarter.replace(' ', '-') + '.csv'), () => churchTable(book, tick.checked ? plans : []), 'It holds every quarter on this page, small counts included.', ready, ...(plans.length ? [box] : []));
  };
  const fileName = end => (sample ? 'SAMPLE ' : '') + (fullName(book) || 'church').replace(/[^\p{L}\p{N} -]/gu, '').trim().replace(/\s+/g, '-') + '-' + end;
  const deck = open => button(open ? 'Slides for the whole church' : 'Slides for the church board', async () => { await takeDeck(churchDeck(book, quarter, lookNow(), open)); navigate('builder'); status('Your slides are here. Undo takes them back.'); }, !open);
  const slides = deck(false), opens = deck(true);
  const printPaper = (...parts) => {
    const paper = element('div', 'remit-paper', madeWith(), ...parts);
    document.body.append(paper);
    addEventListener('afterprint', () => paper.remove(), { once: true });
    globalThis.print();
  };
  const print = button('Print to sign', () => {
    const sum = remittance(month, m()), kinds = Object.keys(KINDS).filter(key => sum.totals[key]), row = (tag, ...cells) => element('tr', '', ...cells.map(value => element(tag, '', value)));
    printPaper(element('h1', '', 'Monthly remittance'), element('p', '', name() + (book.parent ? ', ' + book.parent : '') + ' · ' + periodName(month) + (sample ? ' · SAMPLE' : '')),
      element('table', '', element('thead', '', row('th', 'Date', 'Receipts', ...kinds.map(key => KINDS[key]), 'Total')), element('tbody', '', ...sum.lines.map(line => row('td', line.date, [line.from, line.to].filter(n => n != null).join(' to '), ...kinds.map(key => say(line[key] ?? 0)), say(remittance(month, { lines: [line], deposit: null }).total))), row('th', 'Total', '', ...kinds.map(key => say(sum.totals[key])), say(sum.total)))),
      element('p', '', 'Deposit slip: ' + (m().deposit == null ? 'not typed' : say(m().deposit))), ...(sum.faults.length ? [element('h2', '', 'To settle'), element('ul', '', ...sum.faults.map(x => element('li', '', x)))] : []),
      element('div', 'signs', ...['Church treasurer', 'Church elder', 'District pastor'].map(who => element('p', '', who + ', date'))), element('p', 'small', 'Attach the deposit slip and the receipts. This page has no names of givers.'));
  }, true);

  const now = quarterOf(thisMonth), whenOf = x => x.period === now ? 'This quarter' : x.period;
  // What belongs to the quarter on the screen is already said under “What the figures say”.
  const soonList = () => {
    const list = ahead(book, now).filter(x => x.period !== quarter);
    return list.length ? element('ul', 'found-list', ...[...new Set(list.map(x => x.period))].map(period => element('li', 'care', element('strong', '', whenOf({ period })), ...list.filter(x => x.period === period).map(x => element('span', '', x.text))))) : text('When you count a baptism or write a plan, the day to ask about it appears here.', 'hint');
  };
  const looking = () => element('section', 'card look-ahead', element('h2', '', 'Look ahead'), text('What to ask, before someone is missing.', 'hint'), soonList(), toolbar(button('Add to my calendar', () => {
    download((sample ? 'SAMPLE-' : '') + 'church-reminders.ics', new Blob([calendar(book, now, new Date())], { type: 'text/calendar' }));
    status('Reminders saved for this quarter and the next four. Open the file with your calendar. It holds no figures and no names.');
  })));
  const printHandover = () => {
    const h = handover(book, now), part = (title, list, none) => [element('h2', '', title), list.length ? element('ul', '', ...list.map(x => element('li', '', x))) : element('p', '', none)];
    printPaper(element('h1', '', 'For the next officer'), element('p', '', name() + (book.parent ? ', ' + book.parent : '') + (sample ? ' · SAMPLE' : '')),
      ...part('Kept in the file', [h.kept.length && 'Quarters: ' + h.kept.join(', '), h.months.length && 'Remittance: ' + h.months.map(periodName).join(', ')].filter(Boolean), 'Nothing yet.'),
      ...part('Still open', h.open, 'Nothing that these figures show.'), ...part('Coming next', h.soon.map(x => whenOf(x) + ': ' + x.text), 'Nothing yet.'),
      ...part('To hand over', ['The church book, the receipt books and all other records', 'The locked file from “Save a locked file”', 'Its password, spoken or on paper, never in the same message as the file', 'ACMS access: ask the mission to change it to the new officer', 'Then press “Clear everything” on the old device'], ''),
      element('div', 'signs', ...['Officer until now', 'Next officer', 'Church elder'].map(who => element('p', '', who + ', date'))), element('p', 'small', 'For church officers only. Small counts can point to a person.'));
  };

  const picker = Object.assign(element('input'), { type: 'file', accept: '.json', hidden: true });
  picker.setAttribute('aria-label', 'Saved church file');
  picker.onchange = attempt(async () => {
    const file = picker.files[0]; picker.value = '';
    if (!file) return;
    if (file.size > MAX_LOCKED_BYTES) throw new Error('This file is too large to be a saved church.');
    const content = await file.text(), parts = lockedParts(content);
    const put = next => { const last = quartersOf(next).at(-1), latest = monthsOf(next).at(-1); if (!sample && hasFigures(book) && !confirm('Replace everything on this page with the file? Save a file of them first if you still need them.')) return; book = next; sample = false; if (last) quarter = last; month = latest ?? month; changed(); render(); };
    if (!parts) return put(openBook(content));
    const box = passwordBox(element, 'off');
    ask({ element, action, toolbar }, 'Open ' + file.name, 'Open', async () => { const plain = await unlock(parts, box.value).catch(() => null); if (plain === null) throw new Error('That password does not open this file.'); put(openBook(plain)); }, field('Password', box), showBox(element, box));
  });
  const saveLocked = () => button('Save a locked file', () => { const secret = newPassword({ element, text }); ask({ element, action, toolbar }, 'Save a locked file', 'Save', async () => { download(fileName('kept.json'), new Blob([await lock(JSON.stringify(book), secret.password())], { type: 'application/json' })); status('Locked file saved.'); }, secret.boxes); });
  const more = card(element('details', 'tool', element('summary', '', 'Open and clear'), text('Your figures stay in this browser on this device. Anyone who uses the same browser can read them' + (location.protocol === 'file:' ? ', and so can any other HTML file that is opened in it. Use the installed app for real figures. On' : ', so on') + ' a shared computer save a locked file and clear the page.'), toolbar(
    button('Open a saved file', () => picker.click()), picker,
    button('Clear everything', async () => {
      if (!confirm('Remove every quarter and month from this page and this device? This cannot be undone.')) return;
      await keep.forget(); book = newBook(); sample = false; render(); status('Everything is cleared.');
    }))));

  const tabs = element('div', 'segmented', ...[['quarter', 'Each quarter'], ['month', 'Each month: remittance']].map(([key, label]) => { const b = action(label, () => { sheet = key; render(); }); b.setAttribute('aria-pressed', String(sheet === key)); return b; }));
  const move = (label, step) => { const b = action(step < 0 ? '‹' : '›', () => { if (sheet === 'quarter') quarter = shift(quarter, step * 3); else month = shift(month, step); render(); }); b.setAttribute('aria-label', label); return b; };
  const when = element('div', 'church-when', move(sheet === 'quarter' ? 'Quarter before' : 'Month before', -1), element('strong', '', sheet === 'quarter' ? quarter : periodName(month)), move(sheet === 'quarter' ? 'Next quarter' : 'Next month', 1));
  const empty = !hasFigures(book);
  const placeNamed = v => PLACES.find(p => (p.name + ', ' + p.province).toLowerCase() === v.trim().toLowerCase());
  const top = element('div', 'page-title', element('div', '', element('h1', '', 'My church'), text('Know your flock and care for each one. Type totals only, never names.')),
    toolbar(...(empty && !sample ? [button('See a sample', () => { keep.now(); book = sampleBook(quarter); sample = true; month = monthsOf(book)[0]; render(); })] : []), ...(sheet === 'quarter' ? [slides, opens] : [print]), button('Our territory', () => { const p = placeNamed(book.town); if (p) showTown(p); navigate('territory'); }), ...(sample ? [button('Close the sample', async () => { sample = false; book = await keep.again(openBook) ?? newBook(); render(); })] : [])));
  // The town stands behind the name in every file, because many churches share a name.
  const townBox = words('City or town', book.town, v => { book.town = v; const p = placeNamed(v); if (p && !book.parent) { book.parent = p.field; who.querySelectorAll('input')[2].value = p.field; } }, 'San Jose, Batangas'), towns = element('datalist', '', ...PLACES.map(p => Object.assign(element('option'), { value: p.name + ', ' + p.province })));
  towns.id = 'towns'; townBox.querySelector('input').setAttribute('list', 'towns');
  const mission = words('Mission or conference', book.parent, v => { book.parent = v; }), missionBox = mission.querySelector('input');
  let from = book.parent;
  missionBox.onfocus = () => { from = book.parent; };
  missionBox.onchange = () => {
    if (from.trim() && book.parent.trim() && from !== book.parent && Object.keys(book.quarters).some(p => p < quarter) && confirm('Did your church move to ' + book.parent + ' in ' + quarter + '? Press OK, and earlier quarters stay with ' + from + '. Press Cancel if you only corrected the name.')) { moved(book, from, quarter); changed(); }
    from = book.parent;
  };
  const who = element('div', 'scopebar', words('Church', book.church, v => { book.church = v; }), townBox, mission, element('div', 'field', sheet === 'quarter' ? 'Quarter' : 'Month', when));
  let form;
  if (sheet === 'quarter') {
    const before = book.quarters[shift(quarter, -3)] ?? {}, one = key => figure(FIELDS[key], q()[key], v => setQuarter(key, v), { previous: before[key] });
    const section = ([title, about, keys]) => card(element('h2', '', title), text(about, 'hint'), element('div', 'church-fields', ...keys.map(one))), first = firstYear(book, quarter), [people, ...others] = SECTIONS;
    const year = card(element('h2', '', 'Their first year'), text('Give each new member a friend. Then count how many still worship, here or in another church.', 'hint'),
      element('div', 'church-fields', one('guide'), ...first.map(x => figure('Of ' + say(x.joined) + ' baptized in ' + x.from + ', still with us', q()[x.key], v => setQuarter(x.key, v)))), ...(first.length ? [] : [text('The app asks about them 3, 6 and 12 months after baptism.', 'hint')]));
    const answer = before.what ? [element('div', 'church-answer', element('p', '', 'Last quarter you planned: ', element('strong', '', before.what)), element('div', 'segmented', ...Object.entries(DONE).map(([key, label]) => { const b = action(label, () => { setQuarter('done', q().done === key ? '' : key); changed(); render(); }); b.setAttribute('aria-pressed', String(q().done === key)); return b; })),
      ...(['part', 'no'].includes(q().done) && !q().what ? [button('Plan it again', () => { setQuarter('what', before.what); if (before.who) setQuarter('who', before.who); changed(); render(); })] : []))] : [];
    form = [section(people), year, ...others.map(section),
      card(element('h2', '', 'What will we do?'), ...answer, text('Choose one thing with the church board. It becomes the last slide.', 'hint'), element('div', 'church-fields promise-fields', one('pairs'), one('homes'), ...Object.entries(PROMISE).map(([key, label]) => words(label, q()[key] ?? '', v => setQuarter(key, v), { what: 'Visit every home on the list', who: 'Elders and deaconesses', when: 'The last Sabbath of March' }[key]))),
        text('Members are never dropped for not attending or not giving money. They are visited. (Church Manual, 2025)', 'callout')),
      card(element('h2', '', 'Send it on'), text('The report holds members, ACMS, baptisms, attendance, visitors, care groups and the two counts of givers. The five groups and the first year stay here. So does your plan, unless you tick it.', 'hint'),
        toolbar(button('Download for the Union board', () => sendReport())))];
  } else {
    const lines = m().lines, line = (row, i) => {
      const date = Object.assign(element('input'), { type: 'date', value: row.date }), gone = action('Remove', () => { lines.splice(i, 1); changed(); render(); });
      date.oninput = () => { row.date = date.value; changed(); paint(); };
      gone.setAttribute('aria-label', 'Remove line ' + (i + 1));
      const box = element('fieldset', 'remit-line', element('legend', '', 'Line ' + (i + 1)), field('Date collected', date), figure('First receipt', row.from, v => { row.from = v; }), figure('Last receipt', row.to, v => { row.to = v; }), ...Object.entries(KINDS).map(([key, label]) => figure(label, row[key], v => { row[key] = v; }, { money: true })), gone);
      return box;
    };
    const add = button('Add a Sabbath', () => { lines.push({ date: '', from: null, to: null, tithe: null, offering: null, budget: null, other: null }); changed(); render(); document.querySelector('.remit-line:last-of-type input')?.focus(); }, !lines.length);
    add.disabled = lines.length >= 60;
    form = [card(element('h2', '', 'What was collected'), text('One line for each Sabbath, from the receipts. Never write who gave.', 'hint'), ...lines.map(line), toolbar(add)),
      card(element('h2', '', 'What was deposited'), element('div', 'church-fields', figure('Total on the deposit slip', m().deposit, v => { m().deposit = v; }, { money: true })), text('This sheet checks the sums and the receipt numbers. How offerings are shared follows your mission’s own plan, so it is not worked out here.', 'hint')),
      card(element('h2', '', 'Send it on'), text('The mission’s board then shows which churches have sent the month and which it still waits for.', 'hint'),
        toolbar(button('Download monthly totals', () => send('Download monthly totals', fileName('remittances.csv'), givingTable(book), 'It holds tithe and combined offering for each month on this page. No receipt numbers.'))))];
  }
  keep.tell = () => { if (saving.isConnected) saving.textContent = sample ? 'Sample. Every figure is fictional.' : keep.note; };
  paint();
  return [top, element('div', 'church-bar', tabs, saving), who, towns, element('div', 'church', element('div', 'church-form', ...form,
    card(element('h2', '', 'Hand over to the next officer'), text('One page with what is kept, what is open and what comes next, and one locked file with everything.', 'hint'), toolbar(button('Print the handover page', printHandover), saveLocked())), more), live)];
}
