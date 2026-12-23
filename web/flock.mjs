// What a local church counts in a quarter, and what the counts say. Totals only: there is no place for a name, a giver or a visit note.
// Everything here is plain data, with no page and no network.
import { makeTable } from './table.mjs';
import { shift, periodOf } from './history.mjs';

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
  pairs: 'Pairs who can visit', homes: 'Homes each pair can visit in a month',
};
export const PROMISE = { what: 'What we will do', who: 'Which team', when: 'By when' };
export const KINDS = { tithe: 'Tithe', offering: 'Combined offering', budget: 'Church budget', other: 'Other' };
export const newBook = () => ({ format: FORMAT, version: 1, church: '', town: '', parent: '', quarters: {}, months: {} });

const say = n => n.toLocaleString('en', { maximumFractionDigits: 2 }), many = (n, one, more) => say(n) + ' ' + (n === 1 ? one : more), sum = list => list.reduce((a, b) => a + b, 0);
export const grouped = q => { const list = Object.keys(GROUPS).map(key => q[key]); return list.some(n => n != null) ? sum(list.map(n => n ?? 0)) : null; };
export const toVisit = q => q.unknown == null && q.reclaim == null ? null : (q.unknown ?? 0) + (q.reclaim ?? 0);
export const inHundred = q => q.members && q.attendance != null ? Math.round(q.attendance / q.members * 100) : null;

// What the figures prove, each with a next step. "check" is something to repair in the figures, "care" is something to do for people.
export function findings(book, period) {
  const q = book.quarters[period] ?? {}, before = book.quarters[shift(period, -3)] ?? {}, found = [], add = (kind, title, text = '') => found.push({ kind, title, text });
  const away = toVisit(q), all = grouped(q), rate = inHundred(q);
  if (away) {
    const pace = (q.pairs ?? 0) * (q.homes ?? 0);
    add('care', many(away, 'person', 'people') + ' to look for', pace ? many(q.pairs, 'pair', 'pairs') + ' at ' + many(q.homes, 'home', 'homes') + ' a month can reach everyone in ' + many(Math.ceil(away / pace), 'month', 'months') + '.' : 'Write how many pairs can visit, and this will say how long it takes to reach everyone.');
  } else if (away === 0) add('good', 'Everyone is accounted for', 'Keep visiting. People drift away quietly.');
  // The manual asks the board to follow whether each group grows or shrinks. A shorter list is good news only if people were found.
  const moved = Object.entries(GROUPS).filter(([key]) => q[key] != null && before[key] != null && q[key] !== before[key]).map(([key, [short]]) => short + ' ' + say(before[key]) + ' → ' + say(q[key]));
  if (moved.length) add('fact', 'Since last quarter: ' + moved.join(', '), toVisit(q) !== null && toVisit(before) !== null && away < toVisit(before) && q.members < before.members ? 'The book is shorter too. Make sure that people were found, and not only taken off the list.' : 'A group changes when a person is found, comes back, moves or drifts away.');
  if (rate !== null) add('fact', 'For every 100 names in the book, ' + say(rate) + ' people come to worship', 'Visitors and children are among them, so this is not the share of members who come.');
  if (q.attendance != null && before.attendance != null && q.attendance !== before.attendance) add('fact', say(Math.abs(q.attendance - before.attendance)) + (q.attendance > before.attendance ? ' more' : ' fewer') + ' at worship than last quarter');
  if (q.members != null && all !== null && all !== q.members) add('check', all < q.members ? many(q.members - all, 'member is', 'members are') + ' in no group yet' : 'The groups hold ' + say(all - q.members) + ' more than the church book', all < q.members ? 'Go through the book together until everyone has a place.' : 'Someone may be counted twice.');
  if (q.members != null && q.acms != null && q.acms !== q.members) add('check', q.acms < q.members ? many(q.members - q.acms, 'member is', 'members are') + ' not in ACMS yet' : 'ACMS holds ' + many(q.acms - q.members, 'name', 'names') + ' more than the church book', q.acms < q.members ? 'Enter them, or find out whether they moved, passed away or were counted twice.' : 'Look for a transfer, a death or a double entry that one of the two is missing.');
  if (q.visitors) add('care', many(q.visitors, 'visitor', 'visitors') + ' came for the first time', 'Who greeted them, and who will invite them back?');
  if (q.members && q.tithe != null) add(q.tithe > q.members ? 'check' : 'fact', q.tithe > q.members ? 'More people returned tithe than there are members' : say(q.tithe) + ' of ' + many(q.members, 'member', 'members') + ' returned tithe', 'Members without an income are counted among the members. This helps with planning and teaching. It never measures a person.');
  return found;
}

// The quarters that hold a figure, oldest first.
export const hasFigures = book => Boolean(book.church || book.town || book.parent || Object.values(book.quarters).some(q => Object.keys(q).length) || monthsOf(book).length || Object.values(book.months).some(m => m.deposit != null));
export const quartersOf = book => Object.keys(book.quarters).filter(p => Object.keys(FIELDS).some(key => book.quarters[p][key] != null)).sort();
export const trendTable = (book, key, name, until) => { const list = quartersOf(book).filter(p => p <= until && book.quarters[p][key] != null); return list.length > 1 ? makeTable(name, [['Quarter', name], ...list.map(p => [p, book.quarters[p][key]])]) : null; };

// The name with its town, because many churches share a name and the board tells them apart by it.
export const fullName = book => [book.church.trim(), book.town.trim()].filter(Boolean).join(', ');

// The file for the union. The five groups, the visits and the promise stay at the church.
const SENT = { members: 'Membership', acms: 'Names in ACMS', baptism: 'Baptisms', attendance: 'Church attendance', sabbath_school: 'Sabbath School attendance', youth: 'Youth attendance', visitors: 'Visitors', care_groups: 'Care groups', tithe: 'Members returning tithe', offerings: 'Members giving offerings' };
export function churchTable(book) {
  const list = quartersOf(book), used = Object.keys(SENT).filter(key => list.some(p => book.quarters[p][key] != null));
  return { name: 'Church figures', columns: ['Period', 'Organization', 'Level', 'Parent', ...used.map(key => SENT[key])], rows: list.map(p => [p, fullName(book), 'Church', book.quarters[p].parent || book.parent || null, ...used.map(key => book.quarters[p][key] ?? null)]) };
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
  for (const [p, q] of entries(raw.quarters)) if (/ Q/.test(p) && periodOf(p) === p) book.quarters[p] = { ...Object.fromEntries(Object.keys(FIELDS).map(key => [key, whole(q[key])]).filter(([, v]) => v !== null)), ...Object.fromEntries([...Object.keys(PROMISE), 'parent'].map(key => [key, words(q[key], 200)]).filter(([, v]) => v)) };
  for (const [m, sheet] of entries(raw.months)) if (/-/.test(m) && periodOf(m) === m && Array.isArray(sheet.lines)) book.months[m] = { ...(words(sheet.parent, 120) && { parent: words(sheet.parent, 120) }), deposit: money(sheet.deposit),
    lines: sheet.lines.slice(0, 60).filter(line => line && typeof line === 'object').map(line => ({ date: typeof line.date === 'string' && /^\d{4}-\d\d-\d\d$/.test(line.date) ? line.date : '', from: whole(line.from), to: whole(line.to), ...Object.fromEntries(Object.keys(KINDS).map(kind => [kind, money(line[kind])])) })) };
  return book;
}

// Fictional figures, to look around with.
export function sampleBook(period) {
  const back = [[212, 171, 3, 118, 74, 31, 9], [214, 183, 4, 121, 78, 33, 11], [216, 196, 5, 127, 80, 36, 14]].map(([members, acms, baptism, attendance, sabbath_school, youth, visitors], i) => [shift(period, (i - 2) * 3), { members, acms, baptism, attendance, sabbath_school, youth, visitors, care_groups: 6 + i }]);
  Object.assign(back[1][1], { often: 104, sometimes: 44, elsewhere: 12, unknown: 25, reclaim: 29 });
  Object.assign(back[2][1], { often: 109, sometimes: 41, elsewhere: 13, unknown: 17, reclaim: 24, tithe: 88, offerings: 132, pairs: 6, homes: 2, what: 'Visit every home on the list', who: 'Elders and deaconesses', when: 'The last Sabbath of the next quarter' });
  const month = period.slice(0, 5) + String(period[6] * 3 - 2).padStart(2, '0'), day = n => month.replace(' ', '-') + '-' + String(n).padStart(2, '0');
  return { ...newBook(), church: 'Riverside Church (sample)', town: 'Example Town', parent: 'Example Mission', quarters: Object.fromEntries(back), months: { [month.replace(' ', '-')]: { deposit: 48250.5, lines: [
    { date: day(3), from: 101, to: 118, tithe: 14200, offering: 5150.5, budget: null, other: null }, { date: day(10), from: 119, to: 131, tithe: 9800, offering: 3600, budget: null, other: null }, { date: day(17), from: 133, to: 149, tithe: 11500, offering: 4000, budget: null, other: null }] } } };
}
