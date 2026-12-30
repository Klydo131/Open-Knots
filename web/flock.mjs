// What a local church counts in a quarter, and what the counts say. Totals only: there is no place for a name, a giver or a visit note.
// Everything here is plain data, with no page and no network.
import { makeTable } from './table.mjs';
import { periodName, shift, periodOf } from './history.mjs';
import { LEAST, usual, usualInWords } from './usual.mjs';

export const FORMAT = 'open-knots-church';
// The five groups are the ones the Church Manual (2025, page 185) suggests for a membership review.
export const GROUPS = {
  often: ['Worship often', 'Worship with us often'], sometimes: ['Worship sometimes', 'Worship with us sometimes'], elsewhere: ['At another church', 'Attend another Adventist church'],
  unknown: ['Still to find', 'We do not know where they live now'], reclaim: ['To win back', 'We know where they are, and they no longer come'],
};
export const FIELDS = {
  members: 'Members in the church book', acms: 'Names entered in ACMS', baptism: 'Baptisms this quarter',
  attendance: 'People at worship', sabbath_school: 'People at Sabbath School', youth: 'People at the youth service', visitors: 'First-time visitors this quarter', care_groups: 'Care groups that meet',
  ...Object.fromEntries(Object.entries(GROUPS).map(([key, [, label]]) => [key, label])),
  tithe: 'Members who returned tithe', offerings: 'Members who gave offerings',
  guide: 'New members with a friend beside them', stay3: 'Still with us after 3 months', stay6: 'Still with us after 6 months', stay12: 'Still with us after a year',
  pairs: 'Pairs who can visit', homes: 'Homes each pair can visit in a month',
};
export const PROMISE = { what: 'What we will do', who: 'Which team', when: 'By when' };
// People leave quietly in their first year, so everyone baptized is asked about three times. Each step: the box, how many months ago.
export const STAYS = [['stay3', 3, '3 months'], ['stay6', 6, '6 months'], ['stay12', 12, 'a year']];
export const DONE = { yes: 'Done', part: 'Partly', no: 'Not yet' };
export const KINDS = { tithe: 'Tithe', offering: 'Combined offering', budget: 'Church budget', other: 'Other' };
export const newBook = () => ({ format: FORMAT, version: 1, church: '', town: '', parent: '', quarters: {}, months: {} });

const say = n => n.toLocaleString('en', { maximumFractionDigits: 2 }), many = (n, one, more) => say(n) + ' ' + (n === 1 ? one : more), sum = list => list.reduce((a, b) => a + b, 0);
export const grouped = q => { const list = Object.keys(GROUPS).map(key => q[key]); return list.some(n => n != null) ? sum(list.map(n => n ?? 0)) : null; };
export const toVisit = q => q.unknown == null && q.reclaim == null ? null : (q.unknown ?? 0) + (q.reclaim ?? 0);
export const inHundred = q => q.members && q.attendance != null ? Math.round(q.attendance / q.members * 100) : null;

// Those baptized 3, 6 and 12 months before a quarter, and how many of them still worship.
export const firstYear = (book, period) => STAYS.map(([key, months, after]) => { const from = shift(period, -months); return { key, after, from, joined: book.quarters[from]?.baptism ?? 0, stay: book.quarters[period]?.[key] ?? null }; }).filter(x => x.joined);

// The counts that go up and down by themselves. Members and the five groups move by their changes, so they are not judged this way.
const MOVING = { baptism: 'Baptisms', attendance: 'People at worship', sabbath_school: 'People at Sabbath School', youth: 'People at the youth service', visitors: 'First-time visitors' };
// Each of them beside this church's own past. An empty box ends the past, because it is not a zero. "missing" is how many earlier quarters are still needed.
export function usuals(book, period) {
  return Object.entries(MOVING).flatMap(([key, name]) => {
    const list = []; for (let p = period; list.length < 25 && book.quarters[p]?.[key] != null; p = shift(p, -3)) list.unshift(book.quarters[p][key]);
    if (!list.length) return [];
    const found = usual(list, 4);
    return [{ key, name, value: list.at(-1), missing: Math.max(0, LEAST - list.length + 1), ...(found && { ...found, words: usualInWords(found, say, 4), short: usualInWords(found, say, 4, true) }) }];
  });
}

// What the figures prove, each with a next step. "check" is something to repair in the figures, "care" is something to do for people.
export function findings(book, period) {
  const q = book.quarters[period] ?? {}, before = book.quarters[shift(period, -3)] ?? {}, found = [], add = (kind, title, text = '') => found.push({ kind, title, text });
  const away = toVisit(q), all = grouped(q), rate = inHundred(q);
  if (before.what && !DONE[q.done]) add('check', 'Last quarter’s plan has no answer yet', 'You planned: ' + before.what + ' Say whether it was done.');
  for (const { after, from, joined, stay } of firstYear(book, period)) {
    const who = many(joined, 'person', 'people') + ' baptized in ' + from;
    if (stay === null) add('care', 'Ask about the ' + who, 'It has been ' + after + '. Do they still worship, here or in another church?');
    else if (stay > joined) add('check', 'More people stayed than were baptized in ' + from, 'Count only those who were baptized in that quarter.');
    else if (stay < joined) add('care', say(joined - stay) + ' of the ' + who + (joined - stay === 1 ? ' is' : ' are') + ' missing after ' + after, 'Find out who, and visit this week.');
    else add('good', (joined === 1 ? 'The person' : 'All ' + say(joined) + ' people') + ' baptized in ' + from + (joined === 1 ? ' is' : ' are') + ' still with us after ' + after);
  }
  if (q.baptism && q.guide > q.baptism) add('check', 'More friends than people baptized', 'Count the new members who have a friend, not the friends.');
  else if (q.baptism && q.guide !== q.baptism) add('care', q.guide == null ? 'Does each new member have a friend?' : many(q.baptism - q.guide, 'new member has', 'new members have') + ' no friend beside them yet', 'Ask one member to sit with them, eat with them and notice when they are absent.');
  if (away) {
    const pace = (q.pairs ?? 0) * (q.homes ?? 0);
    add('care', many(away, 'person', 'people') + ' to look for', pace ? many(q.pairs, 'pair', 'pairs') + ' at ' + many(q.homes, 'home', 'homes') + ' a month can reach everyone in ' + many(Math.ceil(away / pace), 'month', 'months') + '.' : 'Write how many pairs can visit, and this will say how long it takes to reach everyone.');
  } else if (away === 0) add('good', 'Everyone is accounted for', 'Keep visiting. People drift away quietly.');
  // The manual asks the board to follow whether each group grows or shrinks. A shorter list is good news only if people were found.
  const moved = Object.entries(GROUPS).filter(([key]) => q[key] != null && before[key] != null && q[key] !== before[key]).map(([key, [short]]) => short + ' ' + say(before[key]) + ' → ' + say(q[key]));
  if (moved.length) add('fact', 'Since last quarter: ' + moved.join(', '), toVisit(q) !== null && toVisit(before) !== null && away < toVisit(before) && q.members < before.members ? 'The book is shorter too. Make sure that people were found, and not only taken off the list.' : 'A group changes when a person is found, comes back, moves or drifts away.');
  if (rate !== null) add('fact', 'For every 100 names in the book, ' + say(rate) + ' people come to worship', 'Visitors and children are among them, so this is not the share of members who come.');
  if (q.attendance != null && before.attendance != null && q.attendance !== before.attendance) add('fact', say(Math.abs(q.attendance - before.attendance)) + (q.attendance > before.attendance ? ' more' : ' fewer') + ' at worship than last quarter');
  const judged = usuals(book, period).filter(x => x.verdict), calm = judged.filter(x => x.verdict === 'usual');
  for (const x of judged) if (!calm.includes(x)) add('care', x.name + ': ' + say(x.value), x.words);
  if (calm.length) add('fact', 'Within the usual, so these changes may be chance', calm.map(x => x.name + ': ' + say(x.value) + ', ' + x.short.replace('Within the ', '')).join('\n'));
  if (q.members != null && all !== null && all !== q.members) add('check', all < q.members ? many(q.members - all, 'member is', 'members are') + ' in no group yet' : 'The groups hold ' + say(all - q.members) + ' more than the church book', all < q.members ? 'Go through the book together until everyone has a place.' : 'Someone may be counted twice.');
  if (q.members != null && q.acms != null && q.acms !== q.members) add('check', q.acms < q.members ? many(q.members - q.acms, 'member is', 'members are') + ' not in ACMS yet' : 'ACMS holds ' + many(q.acms - q.members, 'name', 'names') + ' more than the church book', q.acms < q.members ? 'Enter them, or find out whether they moved, passed away or were counted twice.' : 'Look for a transfer, a death or a double entry that one of the two is missing.');
  if (q.visitors) add('care', many(q.visitors, 'visitor', 'visitors') + ' came for the first time', 'Who greeted them, and who will invite them back?');
  if (q.members && q.tithe != null) add(q.tithe > q.members ? 'check' : 'fact', q.tithe > q.members ? 'More people returned tithe than there are members' : say(q.tithe) + ' of ' + many(q.members, 'member', 'members') + ' returned tithe', 'Members without an income are counted among the members. This helps with planning and teaching. It never measures a person.');
  return found;
}

// What will need asking in this quarter and the next four, before it becomes a problem.
export function ahead(book, now) {
  return [0, 3, 6, 9, 12].flatMap(months => {
    const period = shift(now, months), q = book.quarters[period] ?? {}, plan = book.quarters[shift(period, -3)]?.what;
    return [...firstYear(book, period).filter(x => x.stay === null).map(x => ({ period, kind: 'stay', from: x.from, text: 'Ask about the ' + many(x.joined, 'person', 'people') + ' baptized in ' + x.from + '. It will be ' + x.after + '.' })),
      ...(plan && !DONE[q.done] ? [{ period, kind: 'plan', text: 'Ask whether this was done: ' + plan }] : [])];
  });
}
// The same as reminders for any calendar. Calendars are often copied to a company's computers, so no figure, no plan and no name of a church goes in.
export function calendar(book, now, today) {
  const pad = n => String(n).padStart(2, '0'), stamp = d => d.getUTCFullYear() + pad(d.getUTCMonth() + 1) + pad(d.getUTCDate()), next = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate() + 1);
  const soon = ahead(book, now), events = [0, 3, 6, 9, 12].flatMap(months => {
    const period = shift(now, months), first = new Date(Date.UTC(period.slice(0, 4), period[6] * 3 - 1, 1));
    // The first Sunday of the last month leaves three weeks before the quarter closes.
    first.setUTCDate(1 + (7 - first.getUTCDay()) % 7);
    const day = new Date(Math.max(first, next)), mine = soon.filter(x => x.period === period);
    return [['groups', 'Go through the church book with the elders'], ...mine.filter(x => x.kind === 'stay').map(x => [x.from, 'Ask how those baptized in ' + x.from + ' are doing']), ...(months && book.quarters[shift(period, -3)]?.what ? [['plan', 'Ask whether last quarter’s plan was done']] : [])]
      .map(([id, title]) => ['BEGIN:VEVENT', 'UID:' + (period + '-' + id).replaceAll(' ', '-') + '@open-knots', 'DTSTAMP:' + stamp(today) + 'T000000Z', 'DTSTART;VALUE=DATE:' + stamp(day), 'SUMMARY:' + title, 'DESCRIPTION:Open Knots\\, My church\\, ' + period, 'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + title, 'TRIGGER:PT9H', 'END:VALARM', 'END:VEVENT']);
  });
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Open Knots//My church//EN', ...events.flat(), 'END:VCALENDAR', ''].join('\r\n');
}
// What the next officer needs to know on the first day. Officers change every year or two, and what only one person knew is lost.
export function handover(book, now) {
  const kept = quartersOf(book).filter(p => p <= now), months = monthsOf(book), open = [], q = book.quarters[kept.at(-1)] ?? {}, runs = (first, last, step) => { const list = []; for (let p = first; p && p <= last; p = shift(p, step)) list.push(p); return list; };
  const gaps = runs(kept[0], kept.at(-1), 3).filter(p => !kept.includes(p)), lost = runs(months[0], months.at(-1), 1).filter(m => !months.includes(m));
  if (gaps.length) open.push('No figures for ' + gaps.join(', ') + '.');
  for (const [key, label] of [['members', 'members'], ['attendance', 'worship attendance']]) { const none = kept.filter(p => book.quarters[p][key] == null); if (none.length) open.push('No count of ' + label + ' for ' + none.join(', ') + '.'); }
  if (lost.length) open.push('No remittance sheet for ' + lost.map(periodName).join(', ') + '.');
  for (const m of months) { const { faults } = remittance(m, book.months[m]); if (faults.length) open.push(periodName(m) + ': ' + faults.join(' ')); }
  if (q.members != null && q.acms != null && q.members !== q.acms) open.push('The church book and ACMS differ by ' + say(Math.abs(q.members - q.acms)) + '.');
  if (toVisit(q)) open.push(many(toVisit(q), 'member', 'members') + ' to look for.');
  return { kept, months, open, soon: ahead(book, now) };
}

// The quarters that hold a figure, oldest first.
export const hasFigures = book => Boolean(book.church || book.town || book.parent || Object.values(book.quarters).some(q => Object.keys(q).length) || monthsOf(book).length || Object.values(book.months).some(m => m.deposit != null));
export const quartersOf = book => Object.keys(book.quarters).filter(p => Object.keys(FIELDS).some(key => book.quarters[p][key] != null)).sort();
export const trendTable = (book, key, name, until) => { const list = quartersOf(book).filter(p => p <= until && book.quarters[p][key] != null); return list.length > 1 ? makeTable(name, [['Quarter', name], ...list.map(p => [p, book.quarters[p][key]])]) : null; };

// The name with its town, because many churches share a name and the board tells them apart by it.
export const fullName = book => [book.church.trim(), book.town.trim()].filter(Boolean).join(', ');

// The file for the union. The five groups and the visits stay at the church. So does the plan, unless the church ticks it for this one file.
// Then the plan of the quarter goes along with the one before it, because the answer “Done” means nothing without its question.
const SENT = { members: 'Membership', acms: 'Names in ACMS', baptism: 'Baptisms', attendance: 'Church attendance', sabbath_school: 'Sabbath School attendance', youth: 'Youth attendance', visitors: 'Visitors', care_groups: 'Care groups', tithe: 'Members returning tithe', offerings: 'Members giving offerings' };
export const plansToSend = (book, period) => quartersOf(book).filter(p => (p === period || p === shift(period, -3)) && (book.quarters[p].what || p === period && book.quarters[p].done && book.quarters[shift(p, -3)]?.what));
export function churchTable(book, plans = []) {
  const list = quartersOf(book), used = Object.keys(SENT).filter(key => list.some(p => book.quarters[p][key] != null));
  const plan = p => { const q = plans.includes(p) ? book.quarters[p] : {}; return [q.what || null, q.what && q.who || null, q.what && q.when || null, p === plans.at(-1) && book.quarters[shift(p, -3)]?.what && DONE[q.done] || null]; };
  return { name: 'Church figures', columns: ['Period', 'Organization', 'Level', 'Parent', ...used.map(key => SENT[key]), ...(plans.length ? ['Church plan', 'Church plan team', 'Church plan by', 'Earlier plan done'] : [])], rows: list.map(p => [p, fullName(book), 'Church', book.quarters[p].parent || book.parent || null, ...used.map(key => book.quarters[p][key] ?? null), ...(plans.length ? plan(p) : [])]) };
}

// One month of what goes to the mission. A line is one Sabbath: a date, the receipt numbers and the amounts. Money is counted in centavos, so no sum is off by a rounding.
const cents = n => Math.round((n ?? 0) * 100);
export function remittance(month, sheet) {
  const filled = line => Object.values(line).some(v => v != null && v !== ''), lines = sheet.lines.filter(filled), totals = Object.fromEntries(Object.keys(KINDS).map(kind => [kind, sum(lines.map(line => cents(line[kind]))) / 100])), total = sum(Object.values(totals).map(cents)) / 100;
  const faults = [], runs = [];
  sheet.lines.forEach((line, i) => {
    if (!filled(line)) return;
    const at = 'Line ' + (i + 1) + ': ';
    if (!line.date) faults.push(at + 'write the date of the collection.'); else if (!line.date.startsWith(month)) faults.push(at + 'the date is not in this month.');
    if (!Object.keys(KINDS).some(kind => line[kind])) faults.push(at + 'there is no amount.');
    if (line.from == null && line.to == null) return void faults.push(at + 'write the receipt numbers.');
    const from = line.from ?? line.to, to = line.to ?? line.from;
    if (to < from) faults.push(at + 'the last receipt comes before the first.'); else runs.push([from, to]);
  });
  runs.sort((a, b) => a[0] - b[0]);
  let last = null;
  for (const [from, to] of runs) {
    const span = (a, b) => a === b ? 'Receipt ' + a : 'Receipts ' + a + ' to ' + b;
    if (last !== null && from > last + 1) faults.push(span(last + 1, from - 1) + (from - 1 === last + 1 ? ' is not in any line. Look for it, or note it as spoiled.' : ' are not in any line. Look for them, or note them as spoiled.'));
    if (last !== null && from <= last) faults.push(span(from, Math.min(last, to)) + (Math.min(last, to) === from ? ' is' : ' are') + ' in two lines.');
    last = Math.max(last ?? to, to);
  }
  const off = sheet.deposit == null ? null : (cents(sheet.deposit) - cents(total)) / 100;
  if (off) faults.push('The deposit slip is ' + say(Math.abs(off)) + (off > 0 ? ' more' : ' less') + ' than these lines.');
  return { lines, totals, total, off, faults };
}
export const monthsOf = book => Object.keys(book.months).filter(m => remittance(m, book.months[m]).lines.length).sort();
export function givingTable(book) {
  return { name: 'Remittances', columns: ['Period', 'Organization', 'Level', 'Parent', 'Tithes', 'Offerings'], rows: monthsOf(book).map(m => { const { totals, lines } = remittance(m, book.months[m]), sent = kind => lines.some(line => line[kind] != null) ? totals[kind] : null; return [m, fullName(book), 'Church', book.months[m].parent || book.parent || null, sent('tithe'), sent('offering')]; }) };
}
// A church that changes its mission keeps its past where it was. A corrected spelling changes every quarter.
export function moved(book, from, period) {
  const first = period.slice(0, 4) + '-' + String(period[6] * 3 - 2).padStart(2, '0');
  for (const [p, q] of Object.entries(book.quarters)) if (p < period) q.parent ??= from;
  for (const [m, sheet] of Object.entries(book.months)) if (m < first) sheet.parent ??= from;
}

// A saved file may come from anywhere, so only what is known is taken from it.
export function openBook(text) {
  let raw;
  try { raw = JSON.parse(text); } catch { raw = null; }
  if (raw?.format !== FORMAT || raw.version !== 1) throw new Error('This is not a saved “My church” file.');
  const words = (v, max) => typeof v === 'string' ? v.slice(0, max) : '', whole = v => Number.isSafeInteger(v) && v >= 0 ? v : null, money = v => typeof v === 'number' && Number.isFinite(v) && v >= 0 && v < 1e12 ? v : null;
  const book = { ...newBook(), church: words(raw.church, 120), town: words(raw.town, 120), parent: words(raw.parent, 120) }, entries = v => Object.entries(v && typeof v === 'object' ? v : {}).filter(([, x]) => x && typeof x === 'object').slice(0, 400);
  for (const [p, q] of entries(raw.quarters)) if (/ Q/.test(p) && periodOf(p) === p) book.quarters[p] = { ...Object.fromEntries(Object.keys(FIELDS).map(key => [key, whole(q[key])]).filter(([, v]) => v !== null)), ...Object.fromEntries([...Object.keys(PROMISE), 'parent', 'done'].map(key => [key, words(q[key], 200)]).filter(([, v]) => v)) };
  for (const [m, sheet] of entries(raw.months)) if (/-/.test(m) && periodOf(m) === m && Array.isArray(sheet.lines)) book.months[m] = { ...(words(sheet.parent, 120) && { parent: words(sheet.parent, 120) }), deposit: money(sheet.deposit),
    lines: sheet.lines.slice(0, 60).filter(line => line && typeof line === 'object').map(line => ({ date: typeof line.date === 'string' && /^\d{4}-\d\d-\d\d$/.test(line.date) ? line.date : '', from: whole(line.from), to: whole(line.to), ...Object.fromEntries(Object.keys(KINDS).map(kind => [kind, money(line[kind])])) })) };
  return book;
}

// Fictional figures, to look around with.
export function sampleBook(period) {
  // Ten older quarters of the counts that go up and down, so that the page can say what is usual here.
  const older = [[109, 70, 28, 8], [114, 73, 30, 12], [107, 69, 27, 7], [112, 71, 31, 10], [110, 74, 29, 9], [117, 72, 32, 13], [111, 70, 30, 8], [115, 76, 31, 10], [113, 73, 29, 9], [119, 75, 33, 12]].map(([attendance, sabbath_school, youth, visitors], i) => [shift(period, (i - 12) * 3), { attendance, sabbath_school, youth, visitors }]);
  const back = [[212, 171, 3, 118, 74, 31, 9], [214, 183, 4, 121, 78, 33, 11], [216, 196, 5, 127, 80, 36, 14]].map(([members, acms, baptism, attendance, sabbath_school, youth, visitors], i) => [shift(period, (i - 2) * 3), { members, acms, baptism, attendance, sabbath_school, youth, visitors, care_groups: 6 + i }]);
  Object.assign(back[1][1], { what: 'Call everyone we have not seen for a month.', who: 'Sabbath School teachers', stay3: 3, often: 104, sometimes: 44, elsewhere: 12, unknown: 25, reclaim: 29 });
  Object.assign(back[2][1], { often: 109, sometimes: 41, elsewhere: 13, unknown: 17, reclaim: 24, tithe: 88, offerings: 132, done: 'part', guide: 3, stay3: 3, stay6: 2, pairs: 6, homes: 2, what: 'Visit every home on the list', who: 'Elders and deaconesses', when: 'The last Sabbath of the next quarter' });
  const month = period.slice(0, 5) + String(period[6] * 3 - 2).padStart(2, '0'), day = n => month.replace(' ', '-') + '-' + String(n).padStart(2, '0');
  return { ...newBook(), church: 'Riverside Church (sample)', town: 'Example Town', parent: 'Example Mission', quarters: Object.fromEntries([...older, ...back]), months: { [month.replace(' ', '-')]: { deposit: 48250.5, lines: [
    { date: day(3), from: 101, to: 118, tithe: 14200, offering: 5150.5, budget: null, other: null }, { date: day(10), from: 119, to: 131, tithe: 9800, offering: 3600, budget: null, other: null }, { date: day(17), from: 133, to: 149, tithe: 11500, offering: 4000, budget: null, other: null }] } } };
}
