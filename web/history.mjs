// The history of a union: which organizations exist, who belonged to whom and when, what each measure means,
// and which file every figure came from. Everything here is plain data, with no page and no network.
import { ENOUGH, PLACES, fairly, usual, usualInWords } from './usual.mjs';
import { METRICS, quarter } from './model.mjs';
import { cellValue } from './table.mjs';
import { adds } from './project.mjs';

const thing = (label, meaning) => ({ label, kind: 'level', things: true, meaning });

// "flow" adds up over time, such as baptisms. "level" is a count at a date, such as membership, and must not be added over time.
export const MEASURES = {
  membership: { label: 'Membership', kind: 'level', meaning: 'Members on the books at the end of the period.' },
  ...Object.fromEntries(Object.entries(METRICS).map(([key, [label, meaning]]) => [key, { label, kind: 'flow', meaning }])),
  baptism: { label: 'Baptisms', kind: 'flow', meaning: METRICS.baptism[1] },
  dropped: { label: 'Dropped', kind: 'flow', meaning: 'Members removed by church action or at their own request.' },
  missing: { label: 'Missing', kind: 'flow', meaning: 'Members recorded as missing.' },
  adjustment_added: { label: 'Adjustments added', kind: 'flow', meaning: 'Members put back on the books when records were corrected. They did not join in this period.' },
  adjustment_subtracted: { label: 'Adjustments subtracted', kind: 'flow', meaning: 'Members taken off the books when records were corrected. They may have left long before.' },
  church_attendance: { label: 'Church attendance', kind: 'level', mean: true, meaning: 'Average attendance at church in the period.' },
  sabbath_school_attendance: { label: 'Sabbath School attendance', kind: 'level', mean: true, meaning: 'Average attendance at Sabbath School in the period.' },
  churches: { label: 'Churches', kind: 'level', things: true, meaning: 'Organized churches at the end of the period.' },
  companies: { label: 'Companies', kind: 'level', things: true, meaning: 'Companies at the end of the period.' },
  // What unions and missions ask their fields for. The names follow the public forms of a Philippine union.
  acms: { label: 'Names in ACMS', kind: 'level', meaning: 'Members whose names are entered in the Adventist Church Management System.' },
  baptism_reclaimed: { label: 'Baptisms (reclaimed)', kind: 'flow', meaning: 'As the union’s form names it. It is kept apart from baptisms, because the form does not say whether it holds both.' },
  youth_attendance: { label: 'Youth attendance', kind: 'level', mean: true, meaning: 'Average attendance at the youth service in the period.' },
  visitors: { label: 'Visitors', kind: 'flow', meaning: 'People who came for the first time in the period.' },
  tithe_returners: { label: 'Members returning tithe', kind: 'level', meaning: 'Members who returned tithe in the period.' },
  offering_givers: { label: 'Members giving offerings', kind: 'level', meaning: 'Members who gave offerings in the period.' },
  tithes: { label: 'Tithes', kind: 'flow', things: true, money: true, meaning: 'Tithe received in the period.' },
  offerings: { label: 'Offerings', kind: 'flow', things: true, money: true, meaning: 'Offerings received in the period.' },
  population: { label: 'Population', kind: 'level', meaning: 'People who live in the territory.' },
  care_groups: thing('Care groups', 'Care groups that meet.'), compliant_churches: thing('Compliant churches', 'Churches that meet the union’s stewardship standard.'),
  elementary_schools: thing('Elementary schools', 'Elementary schools.'), academies: thing('Academies', 'Secondary schools.'), colleges: thing('Colleges and universities', 'Colleges and universities.'), hospitals: thing('Hospitals', 'Hospitals.'),
  ordained_pastors: thing('Ordained pastors', 'Ordained pastors.'), licensed_ministers: thing('Licensed ministers', 'Licensed ministers.'), regular_interns: thing('Regular ministerial interns', 'Ministerial interns who are regular workers.'), interns: thing('Ministerial interns', 'Ministerial interns who are not regular workers.'),
  district_pastors: thing('District pastors', 'Pastors of a district, ordained or not.'), directors: thing('Department directors', 'Department directors, associates and assistants.'), support_staff: thing('Support staff', 'Office staff such as accountants and auditors.'),
  elementary_teachers: thing('Elementary teachers', 'Teachers in elementary schools.'), secondary_teachers: thing('Secondary teachers', 'Teachers in secondary schools.'), college_professors: thing('College professors', 'Teachers in colleges and universities.'), chaplains: thing('School pastors and chaplains', 'Pastors and chaplains in schools.'),
  elementary_enrolments: { label: 'Elementary enrolments', kind: 'level', meaning: 'Pupils in elementary schools.' }, secondary_enrolments: { label: 'Secondary enrolments', kind: 'level', meaning: 'Students in secondary schools.' }, college_enrolments: { label: 'College enrolments', kind: 'level', meaning: 'Students in colleges and universities.' },
};
const KINDS = { flow: 'flow', 'adds up': 'flow', level: 'level', 'count at a date': 'level' };
const WORDS = { members: 'membership', baptisms: 'baptism', baptized: 'baptism', professions: 'profession_of_faith', pof: 'profession_of_faith',
  names_in_acms: 'acms', acms_membership: 'acms', members_in_acms: 'acms', number_of_members: 'membership', number_of_churches: 'churches', number_of_companies: 'companies', number_of_baptism: 'baptism', number_of_baptisms: 'baptism',
  number_of_compliant_churches: 'compliant_churches', number_of_tithe_returners: 'tithe_returners', tithe: 'tithes', academy: 'academies', college_university: 'colleges', hospital: 'hospitals',
  department_directors_associates_assistants: 'directors', pastors_chaplain: 'chaplains',
  letters_in: 'transfer_in', letters_out: 'transfer_out',
  // The headings of the General Conference's Annual Statistical Report.
  church_membership_at_end_of_year: 'membership', membership_at_end_of_year: 'membership', former_members_baptisms: 'former_member_baptism', letters_received: 'transfer_in', letters_granted: 'transfer_out',
  adjustments_added: 'adjustment_added', adjustments_subtracted: 'adjustment_subtracted', adjustments_removed: 'adjustment_subtracted', church_attendance_average: 'church_attendance', sabbath_school_attendance_average: 'sabbath_school_attendance' };
// The count at the beginning is the count at the end of the period before, so it is not read twice.
const OPENING = new Set(['church_membership_at_beginning_of_year', 'membership_at_beginning_of_year']);
const HEADS = { period: 'period', quarter: 'quarter', year: 'year', month: 'month', date: 'date', day: 'date', sabbath: 'date', week: 'week', week_ending: 'week', organization: 'organization', organisation: 'organization', name: 'organization', conference_or_mission: 'organization', mission_conference: 'organization', misson_conference: 'organization', conference_mission: 'organization',
  code: 'code', level: 'level', type: 'level', parent: 'parent', belongs_to: 'parent', under: 'parent', status: 'status', reported: 'reported', date_reported: 'reported',
  // Words a church chose to send with its figures. They are never a figure, and only the board page shows them.
  church_plan: 'plan', church_plan_team: 'planTeam', church_plan_by: 'planBy', earlier_plan_done: 'planDone' };
export const MAX_FACTS = 300_000, MAX_FILE = 20e6;

const key = value => String(value ?? '').normalize('NFC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '_').replace(/^_|_$/g, '');

// A period is text: "2026", "2026 Q3", "2026-07", "2026-07-04w" for the week that ends on that Sabbath, or "2026-07-04" for a day.
// A week runs from Sunday to Sabbath and belongs to the month of its Sabbath. So every day is in one week, one month, one quarter and one year,
// and nothing is counted twice. A date in a Period column is read as a month, as before, unless days are asked for.
const QUARTERS = { '1s': 1, '2n': 2, '3r': 3, '4t': 4, fi: 1, se: 2, th: 3, fo: 4 };
export function periodOf(raw, days = false) {
  const s = String(raw ?? '').trim().replace(/[T ]0?0:00:00(\.0+)?Z?$/, '');
  let m;
  if (/^(1[89]|20)\d\d$/.test(s)) return s;
  if ((m = s.match(/^((?:1[89]|20)\d\d)[ -]?Q([1-4])$/i))) return m[1] + ' Q' + m[2];
  if ((m = s.match(/^Q([1-4])[ -]?((?:1[89]|20)\d\d)$/i))) return m[2] + ' Q' + m[1];
  // "1st Quarter 2025", "First Quarter of 2025" and "2025 1st Quarter".
  if ((m = s.match(/^(1st|2nd|3rd|4th|first|second|third|fourth) (?:quarter|qtr\.?),?(?: of)? ((?:1[89]|20)\d\d)$/i))) return m[2] + ' Q' + QUARTERS[m[1].slice(0, 2).toLowerCase()];
  if ((m = s.match(/^((?:1[89]|20)\d\d),? (1st|2nd|3rd|4th|first|second|third|fourth) (?:quarter|qtr\.?)$/i))) return m[1] + ' Q' + QUARTERS[m[2].slice(0, 2).toLowerCase()];
  if ((m = s.match(/^(week|day) ((?:1[89]|20)\d\d-\d\d-\d\d)$/i)) || (m = s.match(/^()((?:1[89]|20)\d\d-\d\d-\d\d)w$/))) return Number.isNaN(dayOf(m[2])) ? null : m[1].toLowerCase() === 'day' ? m[2] : weekOf(m[2]);
  if ((m = s.match(/^([a-z]{3,9})\.?[ -]((?:1[89]|20)\d\d)$/i)) && MONTHS.includes(m[1].slice(0, 3).toLowerCase())) return m[2] + '-' + String(MONTHS.indexOf(m[1].slice(0, 3).toLowerCase()) + 1).padStart(2, '0');
  if (days === true && /^(1[89]|20)\d\d-\d\d-\d\d$/.test(s)) return Number.isNaN(dayOf(s)) ? null : s;
  if ((m = s.match(/^((?:1[89]|20)\d\d)-(0[1-9]|1[0-2])(-\d\d)?$/))) return m[1] + '-' + m[2];
  return null;
}
// Time is counted in parts of a month. 140 can be divided by the four or five Sabbaths of a month and by seven days.
const MONTH = 140, YEAR = 12 * MONTH, DAY = 864e5;
const dateAt = n => new Date(n * DAY).toISOString().slice(0, 10), numberOf = day => Date.parse(day.slice(0, 10)) / DAY, weekday = n => ((n + 4) % 7 + 7) % 7;
const weekOf = day => { const n = numberOf(day); return dateAt(n + 6 - weekday(n)) + 'w'; };
// The first Sabbath of a month, and how many it has.
const sabbaths = month => { const first = Date.UTC(Math.floor(month / 12), month % 12, 1) / DAY, next = Date.UTC(Math.floor(month / 12), month % 12 + 1, 1) / DAY, start = first + 6 - weekday(first); return [start, Math.ceil((next - start) / 7)]; };
// 0 for a day, 1 for a week, 2 for a month, 3 for a quarter and 4 for a year.
const RANK = { year: 4, quarter: 3, month: 2, week: 1, day: 0 };
const rank = p => p.length === 4 ? 4 : p[5] === 'Q' ? 3 : p.length === 7 ? 2 : p.length === 11 ? 1 : 0;
const spans = new Map();
export function span(p) {
  if (spans.has(p)) return spans.get(p);
  const kind = rank(p), y = Number(p.slice(0, 4)) * 12;
  let found;
  if (kind > 1) found = kind === 4 ? [y * MONTH, YEAR] : kind === 3 ? [(y + (p[6] - 1) * 3) * MONTH, 3 * MONTH] : [(y + Number(p.slice(5)) - 1) * MONTH, MONTH];
  else {
    const n = numberOf(p), last = n + 6 - weekday(n), day = dateAt(last), month = Number(day.slice(0, 4)) * 12 + Number(day.slice(5, 7)) - 1, [first, many] = sabbaths(month), size = MONTH / many, at = month * MONTH + (last - first) / 7 * size;
    found = kind ? [at, size] : [at + weekday(n) * size / 7, size / 7];
  }
  spans.set(p, found);
  return found;
}
// The period of a kind that holds a point in time.
function periodAt(point, kind) {
  const month = Math.floor(point / MONTH), y = Math.floor(month / 12), m = month % 12;
  if (kind > 1) return kind === 4 ? String(y) : kind === 3 ? y + ' Q' + (Math.floor(m / 3) + 1) : y + '-' + String(m + 1).padStart(2, '0');
  const [first, many] = sabbaths(month), size = MONTH / many, week = Math.floor((point - month * MONTH) / size), last = first + week * 7;
  return kind ? dateAt(last) + 'w' : dateAt(last - 6 + Math.floor((point - month * MONTH - week * size) / (size / 7)));
}
// The same kind of period, so many of them later.
export function step(p, n) {
  const kind = rank(p);
  if (kind < 2) return dateAt(numberOf(p) + n * (kind ? 7 : 1)) + (kind ? 'w' : '');
  const [at, size] = span(p);
  return periodAt(at + n * size, kind);
}
// So many months later. For a week or a day a year is 52 weeks, so a Sabbath is compared with a Sabbath.
export const shift = (p, months) => rank(p) < 2 ? step(p, Math.round(months * 52 / 12) * (rank(p) ? 1 : 7)) : periodAt(span(p)[0] + months * MONTH, rank(p));
export const inYear = p => [364, 52, 12, 4, 1][rank(p)], startsYear = p => span(p)[0] % YEAR === 0;
// "Year" and "Quarter" or "Month" may stand in columns of their own.
const MONTHS = 'jan feb mar apr may jun jul aug sep oct nov dec'.split(' ');
function periodIn(cell, days) {
  // Power BI splits a date into Year, Quarter, Month and Day.
  if (/^\d{1,2}$/.test(cell('date') ?? '') && cell('year') !== null && cell('month') !== null) {
    const month = periodIn(name => name === 'date' || name === 'quarter' ? null : cell(name));
    return month && periodOf(month + '-' + String(cell('date')).padStart(2, '0'), true);
  }
  if (cell('date') !== null) return periodOf(cell('date'), true);
  if (cell('week') !== null) { const day = periodOf(cell('week'), true); return day && rank(day) < 2 ? weekOf(day) : null; }
  if (cell('period') !== null) return periodOf(cell('period'), days);
  const year = String(cell('year') ?? '').trim(), quarter = String(cell('quarter') ?? '').trim(), month = String(cell('month') ?? '').trim(), part = month || quarter;
  if (!part || !year) return periodOf(part || year);
  if (month) { const n = MONTHS.indexOf(month.slice(0, 3).toLowerCase()) + 1 || Number(month); return periodOf(month) ?? periodOf(year + '-' + String(n).padStart(2, '0')); }
  return periodOf(quarter) ?? periodOf(year + ' Q' + quarter.replace(/^Q(uarter|tr)? ?|(st|nd|rd|th)?( quarter)?$/gi, ''));
}
// 31 February would otherwise be read as 3 March.
const dayOf = day => { const time = /^\d{4}-\d\d-\d\d$/.test(day) ? Date.parse(day) : NaN; return time && new Date(time).toISOString().startsWith(day) ? time : NaN; };
const end = p => { const [at, size] = span(p); return at + size; };
const inside = p => {
  const kind = rank(p), [at, size] = span(p), many = kind === 4 ? 4 : kind === 3 ? 3 : kind === 2 ? sabbaths(at / MONTH)[1] : kind ? 7 : 0;
  return Array.from({ length: many }, (_, i) => periodAt(at + i * size / many, kind - 1));
};
export const STEPS = { year: 12, quarter: 3, month: 1, week: 12 / 52, day: 12 / 364 };
const NAMES = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');
export const shortName = p => rank(p) < 2 ? NAMES[p.slice(5, 7) - 1] + ' ' + Number(p.slice(8, 10)) : periodName(p);
export const periodName = p => rank(p) > 2 ? p : rank(p) === 2 ? NAMES[p.slice(5) - 1] + ' ' + p.slice(0, 4) : (rank(p) ? 'Week to ' : 'Sun Mon Tue Wed Thu Fri Sabbath'.split(' ')[weekday(numberOf(p))] + ', ') + shortName(p) + ', ' + p.slice(0, 4);

// files: [{ name, when, tables: [{ name, columns, rows }] }]. A later report replaces an earlier one, and the earlier figure is kept as a correction.
const TIMES = ['period', 'date', 'week', 'year', 'quarter', 'month'], NAMED = ['measure', 'indicator', 'attribute', 'metric'], VALUED = ['value', 'amount', 'count', 'total'];
const isHead = names => { const found = names.map(name => Object.hasOwn(HEADS, name) ? HEADS[name] : ''); return found.includes('organization') && TIMES.some(name => found.includes(name)); };
// Other programs put a title or a note above the headings, or give one row to each figure. Both are turned into one row for each
// organization and period, with a column for each measure. "lines" keeps the row numbers a person sees in the file.
export function tidy(t) {
  let { columns, rows } = t, lines = t.lines ?? rows.map((_, i) => i + 2);
  if (!isHead(columns.map(key))) {
    const at = rows.slice(0, 20).findIndex(row => isHead(row.map(key)));
    if (at < 0) return t;
    columns = columns.map((_, i) => String(rows[at][i] ?? '').trim()); rows = rows.slice(at + 1); lines = lines.slice(at + 1);
  }
  const heads = columns.map(key), name = heads.findIndex(head => NAMED.includes(head)), value = heads.findIndex(head => VALUED.includes(head));
  if (name >= 0 && value >= 0 && !heads.includes('kind')) {
    const rest = columns.map((_, i) => i).filter(i => i !== name && i !== value), measures = [], known = new Map(), made = new Map();
    rows.forEach((row, n) => {
      const measure = String(row[name] ?? '').trim(), same = JSON.stringify(rest.map(i => row[i] ?? null));
      // More than a report can hold is refused later, so nothing more is put together here.
      if (!measure || measures.length > 200) return;
      const id = key(measure);
      if (!known.has(id)) { known.set(id, measures.length); measures.push(measure); }
      const at = known.get(id), all = made.get(same) ?? made.set(same, Object.assign([], { next: [] })).get(same), turn = all.next[at] ?? 0;
      all.next[at] = turn + 1;
      // A figure given twice stays two rows, so the board can say that one replaced the other.
      let line = all[turn];
      if (!line) all.push(line = { at: lines[n], cells: {}, head: rest.map(i => row[i] ?? null) });
      line.cells[at] = row[value] ?? null;
    });
    const all = [...made.values()].flat().sort((a, b) => a.at - b.at);
    return { ...t, columns: [...rest.map(i => columns[i]), ...measures], rows: all.map(line => [...line.head, ...measures.map((_, i) => line.cells[i] ?? null)]), lines: all.map(line => line.at) };
  }
  return { ...t, columns, rows, lines };
}
export function buildHistory(files) {
  const h = { ask: [], read: [], measures: { ...MEASURES }, orgs: new Map(), corrections: [], moves: [], issues: [], plans: new Map(), first: Infinity, last: -Infinity, facts: 0, cache: new Map(), kids: new Map() };
  const issue = (file, text) => { if (h.issues.length < 200) h.issues.push({ file, text }); };
  const sheets = [];
  for (const file of files) for (const raw of file.tables) {
    const t = tidy(raw), names = t.columns.map(key), where = file.name + (file.tables.length > 1 ? ', ' + t.name : '');
    // That report has two columns named Adjustments: first the added ones, then the subtracted ones. One alone could be either.
    const pair = names.flatMap((name, i) => /^adjustments(_2)?$/.test(name) ? [i] : []), heads = pair.length === 2 ? names.with(pair[0], 'adjustments_added').with(pair[1], 'adjustments_subtracted') : names;
    if (heads.includes('measure') && heads.includes('kind')) {
      const at = name => heads.indexOf(name);
      for (const row of t.rows) {
        const id = key(row[at('measure')]), said = String(row[at('kind')] ?? '').trim().toLowerCase(), kind = Object.hasOwn(KINDS, said) && KINDS[said];
        if (!id) continue;
        if (!kind) issue(where, 'The kind of “' + row[at('measure')] + '” must be “adds up” or “count at a date”.');
        else if (Object.hasOwn(MEASURES, id) || Object.hasOwn(WORDS, id)) issue(where, '“' + row[at('measure')] + '” already has a fixed meaning here.');
        else h.measures[id] = { label: String(row[at('measure')]).trim(), kind, meaning: String(row[at('meaning')] ?? '') };
      }
    } else sheets.push({ t, heads, where, file });
  }
  const named = new Map([...Object.entries(h.measures).flatMap(([id, m]) => [[id, id], [key(m.label), id]]), ...Object.entries(METRICS).map(([id, [label]]) => [key(label), id]), ...Object.entries(WORDS)]);
  // An organization may be written by code in one file and by name in another.
  const codes = new Map(), read = [];
  for (const { t, heads, where, file } of sheets) {
    const at = {}, columns = [], summed = [];
    // "Organization" itself comes before "Name", wherever the two columns stand.
    heads.forEach((head, i) => { if (Object.hasOwn(HEADS, head)) { if (HEADS[head] === head && heads.indexOf(head) === i) at[head] = i; else at[HEADS[head]] ??= i; } else if (named.has(head)) columns.push([named.get(head), i]); else {
      // Power BI names a figure after how it was put together. Baptisms may be added up and attendance averaged. Members may not be added up over time.
      const [, how, what] = head.match(/^(sum|average)_of_(.+)$/) ?? [], m = named.get(what);
      if (m && (how === 'sum' ? h.measures[m].kind === 'flow' : h.measures[m].mean)) columns.push([m, i]); else if (m) summed.push(t.columns[i]);
    } });
    if ((at.period ?? at.date ?? at.week ?? at.year ?? at.quarter ?? at.month) === undefined || at.organization === undefined) { issue(where, 'Not read. A sheet needs a Period and an Organization column.'); continue; }
    if (heads.length > 200) { issue(where, 'Not read. A report can have up to 200 columns.'); continue; }
    const strange = t.columns.filter((_, i) => heads[i] && !Object.hasOwn(HEADS, heads[i]) && !named.has(heads[i]) && !OPENING.has(heads[i]) && !summed.includes(t.columns[i]) && !columns.some(([, at]) => at === i));
    if (summed.length) issue(where, 'Not read: ' + summed.join(', ') + '. In Power BI choose “Don’t summarize” for this field and export it again, because the program may have put several periods together.');
    // A ratio of one organization and a ratio of another do not add up to anything.
    const figures = name => { const i = t.columns.indexOf(name), full = t.rows.filter(row => row[i] != null && row[i] !== ''); return full.length && full.every(row => typeof cellValue(row[i]) === 'number'); };
    const ratios = strange.filter(name => !adds(name) || ['liquidity', 'working_capital'].includes(key(name))), open = strange.filter(name => !ratios.includes(name) && figures(name)), rest = strange.filter(name => !ratios.includes(name) && !open.includes(name));
    for (const name of open) if (!h.ask.some(x => key(x) === key(name))) h.ask.push(name);
    if (open.length) issue(where, 'Not read: ' + open.join(', ') + '. Choose on the board how ' + (open.length === 1 ? 'it is' : 'they are') + ' counted.');
    if (ratios.length) issue(where, 'Not read: ' + ratios.join(', ') + '. Ratios and percentages of several organizations cannot be added up.');
    if (rest.length) issue(where, 'Not read: ' + rest.join(', ') + '. ' + (rest.length === 1 ? 'This column does' : 'These columns do') + ' not hold figures only.');
    // Spreadsheets write a month as its first or last day. Any other date in the column means that these are days.
    const days = at.period !== undefined && t.rows.some(row => { const day = String(row[at.period] ?? '').trim(), n = dayOf(day) / DAY; return !Number.isNaN(n) && !day.endsWith('-01') && !dateAt(n + 1).endsWith('-01'); });
    const line = n => t.lines?.[n] ?? n + 2, seen = { file: where, path: file.name, rows: 0, orgs: new Set(), periods: [], figures: columns.map(([m]) => h.measures[m].label) };
    h.read.push(seen);
    t.rows.forEach((row, n) => {
      const cell = name => at[name] === undefined ? null : row[at[name]] ?? null, name = String(cell('organization') ?? '').trim(), // A dash in an empty cell is not a code or a parent.
        filled = name => key(cell(name)) ? String(cell(name)).trim() : '', code = filled('code');
      if (row.every(value => value === null) || /^applied filters/i.test(row.find(value => value !== null))) return;
      const period = periodIn(cell, days);
      if (!period || !key(name)) return issue(where, 'Row ' + line(n) + ': ' + (period ? 'the organization is empty.' : 'write the period as 2026, 2026 Q3, 2026-07 or, for a day, 2026-07-04.'));
      if (code) codes.set(key(name), key(code));
      const day = String(cell('reported') ?? ''), date = dayOf(day), when = date || file.when;
      if (day && !date) issue(where, 'Row ' + (n + 2) + ': “' + day + '” is not used as a report date. Write it as 2026-10-06.');
      seen.rows++; seen.periods.push(period);
      read.push({ seen, period, name, code, level: cell('level'), parent: filled('parent'), draft: /draft|pending/i.test(cell('status') ?? ''), closed: /\b(closed|merged|ended)\b/i.test(cell('status') ?? ''),
        plan: [['what', 'plan'], ['who', 'planTeam'], ['when', 'planBy'], ['done', 'planDone']].map(([to, from]) => [to, String(cell(from) ?? '').replace(/\s+/g, ' ').trim().replace(/^'(?=[=+\-@])/, '').slice(0, 200)]),
        when: when || 0, file: where, line: line(n), figures: columns.map(([m, i]) => [m, row[i] ?? null]) });
    });
  }
  const idOf = name => codes.get(key(name)) ?? key(name);
  const org = (id, name) => { if (!h.orgs.has(id)) h.orgs.set(id, { id, name, level: '', links: [], from: Infinity, to: -Infinity, until: -Infinity, open: -Infinity, closed: null, figures: new Map() }); return h.orgs.get(id); };
  read.sort((a, b) => a.when - b.when || a.file.localeCompare(b.file, 'en') || a.line - b.line);
  const homes = new Map();
  for (const row of read) {
    const at = span(row.period)[0], till = end(row.period), o = org(row.code ? key(row.code) : idOf(row.name), row.name);
    row.seen.orgs.add(o.id);
    if (/ Q/.test(row.period) && row.plan.some(([, words]) => words)) h.plans.set(o.id + '|' + row.period, { org: o.id, period: row.period, ...Object.fromEntries(row.plan) });
    if (till >= o.to) { o.name = row.name; if (row.level) o.level = String(row.level); }
    o.from = Math.min(o.from, at); o.to = Math.max(o.to, till); o.until = Math.max(o.until, till);
    h.first = Math.min(h.first, at); h.last = Math.max(h.last, till);
    // A closed organization still counts in the period it last reported for.
    if (row.closed) o.closed = Math.max(o.closed ?? -Infinity, row.figures.some(([, value]) => value !== null) ? till : at); else o.open = Math.max(o.open, till);
    if (row.parent) { const home = o.id + '|' + row.period, was = homes.get(home);
      if (was && was.id !== idOf(row.parent)) issue(row.file, '“' + row.name + '” is under both ' + was.name + ' and ' + row.parent + ' in ' + row.period + '. If these are two organizations, give each one its own code.');
      homes.set(home, { id: idOf(row.parent), name: row.parent });
    }
    if (row.parent) { const parent = org(idOf(row.parent), row.parent).id; if (parent !== o.id) {
      o.links.push({ at, till, parent, period: row.period });
      // An organization is active while anything under it still reports.
      const p = h.orgs.get(parent);
      p.until = Math.max(p.until, till);
    } else issue(row.file, 'Row ' + row.line + ': an organization cannot belong to itself.'); }
    for (const [measure, raw] of row.figures) {
      // Dots stand for “nothing reported” in the church's own tables.
      if (raw === null || /^[.…\s]+$/.test(raw)) continue;
      const value = cellValue(raw), known = Object.hasOwn(MEASURES, measure);
      if (/^\d{1,3}(\.\d{3})+$/.test(raw) && typeof raw === 'string') { issue(row.file, 'Row ' + row.line + ': “' + raw + '” can be read two ways. Write it without the dot.'); continue; }
      if (typeof value !== 'number' || (known && (value < 0 || !Number.isInteger(value) && !h.measures[measure].money))) {
        // What stands there may be a small count with a word beside it, so for people it is not repeated.
        issue(row.file, 'Row ' + row.line + ': ' + (h.measures[measure].things ? '“' + raw + '”' : 'the figure') + ' for ' + h.measures[measure].label + ' is not a ' + (known && !h.measures[measure].money ? 'whole number.' : 'number.')); continue;
      }
      if (!o.figures.has(measure)) o.figures.set(measure, new Map());
      const list = o.figures.get(measure), old = list.get(row.period);
      if (old && old.value !== value) {
        if (old.file === row.file && old.when === row.when) issue(row.file, 'Row ' + row.line + ': a second figure for ' + h.measures[measure].label + ', ' + row.name + ', ' + row.period + '. The later row is used.');
        h.corrections.push({ org: o.id, measure, period: row.period, was: old.value, now: value, before: old.file, file: row.file, when: row.when });
      }
      if (!old && ++h.facts > MAX_FACTS) throw new Error('This history is larger than ' + MAX_FACTS.toLocaleString('en') + ' figures.');
      list.set(row.period, { value, draft: row.draft, file: row.file, when: row.when });
    }
  }
  for (const o of h.orgs.values()) {
    // Rows arrive in the order they were reported. A stable sort keeps the latest report last when two describe the same time.
    o.links = o.links.sort((a, b) => a.at - b.at || b.till - a.till).filter((link, i, all) => all[i + 1]?.at !== link.at || all[i + 1]?.till !== link.till)
      // A quarter knows better than its year who an organization belonged to.
      .filter((link, i, all) => !(all[i + 1]?.at < link.till && all[i + 1].till - all[i + 1].at < link.till - link.at)).filter((link, i, all) => !i || all[i - 1].parent !== link.parent);
  }
  for (const o of h.orgs.values()) if (o.closed !== null && o.open > o.closed) o.closed = null;
  for (const o of h.orgs.values()) if (o.links.length && o.from < o.links[0].at) {
    issue('', o.name + ' has no parent before ' + o.links[0].period + '. The first one given, ' + h.orgs.get(o.links[0].parent).name + ', is used for the earlier years too.');
    o.links[0].at = o.from;
  }
  // A loop, such as A under B under A, would never end.
  for (const o of h.orgs.values()) o.links = o.links.filter(link => {
    for (let up = link.parent, n = 0; up; up = parentAt(h, up, link.at + 1), n++) if (up === o.id || n > 20) { issue('', o.name + ' and ' + h.orgs.get(link.parent).name + ' are written as belonging to each other.'); return false; }
    return true;
  });
  for (const o of h.orgs.values()) {
    o.links.forEach((link, i) => { if (i) h.moves.push({ org: o.id, period: link.period, at: link.at, from: o.links[i - 1].parent, to: link.parent }); });
    for (const { parent, at } of o.links) {
      const p = h.orgs.get(parent);
      p.born = Math.min(p.born ?? Infinity, at);
      if (!h.kids.has(parent)) h.kids.set(parent, new Set());
      h.kids.get(parent).add(o);
    }
  }
  for (const o of h.orgs.values()) o.born = Math.min(o.born ?? Infinity, o.from);
  h.corrections.sort((a, b) => b.when - a.when);
  h.moves.sort((a, b) => a.at - b.at);
  return h;
}

// The parent an organization had just before the given month.
const parentAt = (h, id, till) => h.orgs.get(id).links.findLast(link => link.at < till)?.parent ?? null;
export const topOrgs = h => [...h.orgs.values()].filter(o => !parentAt(h, o.id, Infinity)).map(o => o.id);
export const parentOf = (h, id) => parentAt(h, id, Infinity);

// Who belonged to an organization in a period. Before it existed, its present members stand in, so its history does not start from nothing.
export function members(h, id, period) {
  const memo = 'm|' + id + '|' + period;
  if (h.cache.has(memo)) return h.cache.get(memo);
  const [at] = span(period), till = end(period), before = till <= h.orgs.get(id).born;
  const ids = [...h.kids.get(id) ?? []].filter(o => parentAt(h, o.id, before ? Infinity : till) === id && Math.min(o.from, o.born) < till && o.until >= at - YEAR && (o.closed ?? Infinity) >= till).map(o => o.id);
  const found = { ids, before };
  h.cache.set(memo, found);
  return found;
}
export const hasMembers = (h, id) => h.kids.has(id);

// The shortest period that anybody reports a measure for.
function leastOf(h, measure) {
  if (!h.cache.has('least')) { const least = new Map(); for (const o of h.orgs.values()) for (const [m, figures] of o.figures) for (const p of figures.keys()) least.set(m, Math.min(least.get(m) ?? 4, rank(p))); h.cache.set('least', least); }
  return h.cache.get('least').get(measure) ?? 9;
}
// The figure for one organization, measure and period: as reported, or added up from shorter periods or from its members.
// { value, complete, note, draft, basis } or null when nothing was reported.
export function valueOf(h, id, measure, period) {
  const memo = id + '|' + measure + '|' + period;
  if (h.cache.has(memo)) return h.cache.get(memo);
  // Nobody reports this measure for so short a period, so there is nothing to look for.
  if (rank(period) < leastOf(h, measure)) return null;
  const result = work(h, id, measure, period);
  h.cache.set(memo, result);
  return result;
}
const isMean = (h, measure, period) => Boolean(h.measures[measure].mean) && rank(period) > 1;
function work(h, id, measure, period) {
  const own = h.orgs.get(id).figures.get(measure)?.get(period);
  if (own) return { value: own.value, complete: true, note: '', draft: own.draft, basis: 'reported', own: true, file: own.file };
  const level = h.measures[measure].kind === 'level', kind = rank(period), parts = kind > 2 || leastOf(h, measure) < kind ? inside(period) : [], unit = ['', 'days', 'weeks', 'months', 'quarters'][kind];
  const found = parts.map(p => valueOf(h, id, measure, p)), have = found.filter(Boolean);
  let time = null;
  // The attendance of a month is the average of its weeks. For a week, the Sabbath counts.
  const mean = isMean(h, measure, period), full = have.length === parts.length;
  if (have.length && mean) time = { value: Math.round(have.reduce((total, x) => total + x.value, 0) / have.length), complete: full && have.every(x => x.complete), draft: have.some(x => x.draft), basis: 'time', note: full ? have.find(x => x.note)?.note ?? '' : 'average of ' + have.length + ' of ' + parts.length + ' ' + unit };
  else if (have.length && level) {
    const at = found.findLastIndex(Boolean), latest = found[at];
    time = { ...latest, complete: latest.complete && at === parts.length - 1, basis: 'time', note: at === parts.length - 1 ? latest.note : 'as of ' + periodName(parts[at]) };
  } else if (have.length) {
    // Baptisms and visitors do not come every day. A week is whole once its Sabbath is in.
    const whole = kind === 1 ? Boolean(found.at(-1)) : full;
    time = { value: sum(have), complete: whole && have.every(x => x.complete), draft: have.some(x => x.draft), basis: 'time',
      note: whole ? have.find(x => x.note)?.note ?? '' : kind === 1 ? 'until ' + periodName(parts[found.findLastIndex(Boolean)]) : have.length + ' of ' + parts.length + ' ' + unit };
  }
  if (time) time.own = have.some(x => x.own);
  const { ids, before } = members(h, id, period), kids = ids.map(kid => valueOf(h, kid, measure, period));
  // A union that began during the year: the earlier part was counted by the union before it.
  if (time && !level && !before && !time.own && parts.some(p => members(h, id, p).before)) return { ...time, complete: false, note: [time.note, 'includes the part of the year before it began'].filter(Boolean).join(', ') };
  if (time?.complete && !(mean && !time.own)) return time;
  const known = kids.filter(Boolean);
  if (!known.length) return time;
  // For a count at a date, an organization that has not reported yet is still at its last known figure.
  const old = level ? ids.filter((_, i) => !kids[i]).map(kid => lastKnown(h, kid, measure, period)).filter(Boolean) : [];
  const all = known.length === ids.length;
  const added = { value: sum([...known, ...old]), complete: all && known.every(x => x.complete), draft: known.some(x => x.draft), basis: 'members',
    note: all ? known.every(x => x.complete) ? '' : known.filter(x => x.complete).length + ' of ' + ids.length + ' complete' : known.length + ' of ' + ids.length + ' reported' + (old.length ? ', the rest at the last known figure' : '') };
  // Members can only stand in for a year when they were the same all year, and never replace what the organization reported itself.
  const same = parts.every(p => members(h, id, p).ids.join() === ids.join()), owned = found.some(x => x?.own);
  return !time || (level ? !owned : same && !owned) ? added : time;
}
const sum = list => Math.round(list.reduce((total, x) => total + x.value, 0) * 1e6) / 1e6;
// A count stays known for a year. Between weeks or days it stays known for a month.
const reach = p => [28, 4, 12, 4, 1][rank(p)];
function lastKnown(h, id, measure, period) {
  for (let n = 1; n <= reach(period); n++) { const old = valueOf(h, id, measure, step(period, -n)); if (old) return old; }
  return null;
}

// Counts of 1 to 4 people can point to a person, so they are not shown.
export const tooSmall = (h, measure, value) => !h.measures[measure].things && Number.isInteger(value) && value > 0 && value < 5;

// Which figures are hidden, decided once for every view: organization, quarter, year and measure. A small count could be worked out from
// a sum that holds, such as four quarters and their year, so in every such sum other figures are hidden until more than one answer fits.
const at = (id, measure, period) => id + '|' + measure + '|' + period;
const figure = (h, cell) => h.cache.get(cell) ?? valueOf(h, ...cell.split('|'));
const carry = p => rank(p) === 4 ? null : periodAt(span(p)[0], rank(p) + 1);
// Each sum is a total, written with -1, and its parts, each with its figure. It is built once, and only kept when it holds.
// The next period, or with a minus the one before, that has a membership.
function nearest(h, id, p, by) {
  if (rank(p) < leastOf(h, 'membership')) return null;
  const memo = 'n|' + id + '|' + p + '|' + by, next = step(p, by);
  if (!h.cache.has(memo)) h.cache.set(memo, span(next)[0] < h.first - 11 * MONTH || span(next)[0] >= h.last ? null : valueOf(h, id, 'membership', next) ? next : nearest(h, id, next, by));
  return h.cache.get(memo);
}
const SUMS = {
  time: (h, id, measure, p) => { if (isMean(h, measure, p)) return []; const parts = inside(p).filter(q => valueOf(h, id, measure, q)); return (h.measures[measure].kind === 'level' ? parts.slice(-1) : parts).map(q => [at(id, measure, q), 1]); },
  members: (h, id, measure, p) => members(h, id, p).ids.map(kid => {
    if (valueOf(h, kid, measure, p)) return [at(kid, measure, p), 1];
    for (let n = 1; h.measures[measure].kind === 'level' && n <= reach(p); n++) if (valueOf(h, kid, measure, step(p, -n))) return [at(kid, measure, step(p, -n)), 1];
  }).filter(Boolean),
  // From one membership to the one before it, over every period between them that has no membership of its own.
  change: (h, id, _, p) => {
    const parts = [], start = nearest(h, id, p, -1);
    if (!start) return [];
    for (let q = p; q !== start; q = step(q, -1)) {
      const there = m => valueOf(h, id, m, q), apart = there('dropped') || there('missing');
      parts.push(...ADDED.filter(there).map(m => [at(id, m, q), 1]), ...SUBTRACTED.filter(m => there(m) && !(apart && m === 'membership_removed')).map(m => [at(id, m, q), -1]));
    }
    return [[at(id, 'membership', start), 1], ...parts];
  },
  removed: (h, id, _, p) => ['dropped', 'missing'].map(m => [at(id, m, p), 1]),
};
function sumOf(h, kind, id, measure, p) {
  const total = at(id, measure, p), memo = kind + '|' + total;
  if (h.cache.has(memo)) return h.cache.get(memo);
  const parts = figure(h, total) ? SUMS[kind](h, id, measure, p) : [], sum = [[total, -1], ...parts].map(([key, sign]) => [key, sign, figure(h, key)?.value]);
  const holds = parts.length && sum.every(([,, n]) => n !== undefined) && Math.abs(sum.reduce((all, [, sign, n]) => all + sign * n, 0)) < 1e-6;
  h.cache.set(memo, holds ? sum : null);
  return holds ? sum : null;
}
function sumsWith(h, cell) {
  const [id, measure, period] = cell.split('|'), level = h.measures[measure].kind === 'level', change = ADDED.includes(measure) || SUBTRACTED.includes(measure);
  const found = [sumOf(h, 'time', id, measure, period), carry(period) && sumOf(h, 'time', id, measure, carry(period)), sumOf(h, 'members', id, measure, period)];
  for (const top of new Set(h.orgs.get(id).links.map(link => link.parent))) for (let on = 0; on <= (level ? reach(period) : 0); on++) found.push(sumOf(h, 'members', top, measure, step(period, on)));
  if (measure === 'membership' || change) {
    const next = nearest(h, id, period, 1);
    found.push(sumOf(h, 'change', id, 'membership', period), next && sumOf(h, 'change', id, 'membership', next));
  }
  if (['dropped', 'missing', 'membership_removed'].includes(measure)) found.push(sumOf(h, 'removed', id, 'membership_removed', period));
  return found.filter(sum => sum?.some(([key]) => key === cell));
}
// The hidden figures that these sums settle together, by elimination. Whole numbers below a prime keep it exact.
function solved(sums, hidden) {
  const prime = 67108859, rows = new Map(), seen = new Set(), holds = new Map();
  const inverse = a => { let [r, s, x, y] = [a, prime, 1, 0]; while (s) { const q = Math.floor(r / s); [r, s, x, y] = [s, r - q * s, y, x - q * y]; } return (x % prime + prime) % prime; };
  const less = (line, row, by, lead) => { for (const [key, n] of row) { const now = ((line.get(key) ?? 0) + prime - by * n % prime) % prime; if (now) { line.set(key, now); if (lead) holds.get(key)?.add(lead) ?? holds.set(key, new Set([lead])); } else line.delete(key); } };
  for (const sum of sums) {
    if (seen.has(sum)) continue;
    seen.add(sum);
    const secret = sum.filter(([key]) => hidden.has(key));
    const line = new Map(secret.map(([key, sign]) => [key, sign < 0 ? prime - 1 : 1]));
    for (const [key] of secret) if (rows.has(key)) less(line, rows.get(key), line.get(key));
    if (!line.size) continue;
    const [lead, first] = line.entries().next().value, by = inverse(first);
    for (const [key, n] of line) { line.set(key, n * by % prime); holds.get(key)?.add(lead) ?? holds.set(key, new Set([lead])); }
    for (const other of [...holds.get(lead)]) if (other !== lead && rows.get(other)?.has(lead)) less(rows.get(other), line, rows.get(other).get(lead), other);
    rows.set(lead, line);
  }
  return [...rows].filter(([, row]) => row.size === 1).map(([key]) => key);
}
function hiddenIn(h) {
  if (h.cache.has('hidden')) return h.cache.get('hidden');
  const hidden = new Set(), wait = [], sums = new Map(), hide = key => {
    if (hidden.has(key)) return;
    hidden.add(key); wait.push(key);
    // An average is rounded, so it is not in the sums. It is hidden with any part of it.
    const [id, measure, period] = key.split('|'), up = carry(period);
    if (up && isMean(h, measure, up) && figure(h, at(id, measure, up))?.basis === 'time') hide(at(id, measure, up));
  };
  const value = key => figure(h, key).value, small = key => value(key) < 5 && tooSmall(h, key.split('|')[1], value(key));
  const sumsOf = key => { if (!sums.has(key)) sums.set(key, sumsWith(h, key)); return sums.get(key); };
  // One hidden figure is the difference. Hidden figures of at least 1 that add up to their number are all 1. Of two, someone may guess that one is 1 to 4 and the other no larger than the smallest one shown.
  const open = sum => {
    const secret = sum.filter(([key]) => hidden.has(key));
    if (secret.length < 2) return secret.length === 1;
    if (secret.some(([, sign]) => sign !== secret[0][1])) return false;
    const all = secret.reduce((total, [,, n]) => total + n, 0), most = Math.min(...sum.slice(1).filter(([key, sign, n]) => sign === secret[0][1] && !hidden.has(key) && n > 0).map(([,, n]) => n));
    return secret.length > 2 ? all <= secret.length : [1, 2, 3, 4].filter(few => all - few > 0 && all - few <= most).length < 2;
  };
  // The next one to hide opens as few other sums as it can, and is a part before a total and a change before a membership.
  const cost = (key, total) => sumsOf(key).filter(sum => !sum.some(([other]) => other !== key && hidden.has(other))).length + (total ? 1 : 0) + (key.split('|')[1] === 'membership' ? 9 : 0) + (hasMembers(h, key.split('|')[0]) ? 2 : 0);
  for (const o of h.orgs.values()) for (const [measure, figures] of o.figures) for (const [period, fact] of figures) if (tooSmall(h, measure, fact.value)) hide(at(o.id, measure, period));
  const hideOneOf = sum => {
    const next = sum.filter(([key,, n]) => n && !hidden.has(key)).sort((a, b) => Math.abs(a[2]) - Math.abs(b[2])).slice(0, 12).map(([key]) => [key, cost(key, key === sum[0][0])]).sort((a, b) => a[1] - b[1])[0];
    if (next) hide(next[0]);
    return Boolean(next);
  };
  do {
    // Each sum is looked at once a round, however many of its figures were hidden.
    while (wait.length) for (const sum of new Set(wait.splice(0).flatMap(sumsOf))) {
      for (const [key,, n] of sum) if (n > 0 && n < 5 && small(key)) hide(key);
      while (open(sum) && hideOneOf(sum));
    }
    // Several sums together can still have one answer, as in a puzzle.
    for (const key of solved([...hidden].flatMap(sumsOf), hidden)) if (small(key)) sumsOf(key).some(hideOneOf);
  } while (wait.length);
  h.cache.set('hidden', hidden);
  return hidden;
}
// The figure as anyone may see it. Every view and every table asks here.
export function shown(h, id, measure, period) {
  const x = valueOf(h, id, measure, period), hidden = Boolean(x) && (tooSmall(h, measure, x.value) || hiddenIn(h).has(at(id, measure, period)));
  return x && { ...x, value: hidden ? null : x.value, hidden };
}

// What a later report changed, as anyone may see it. An old figure of 1 to 4 could be worked out from the other old figures of that time, so then none of them is shown.
export function correctionsOf(h, id) {
  const covers = (a, b) => span(a)[0] < end(b) && span(b)[0] < end(a), small = h.corrections.filter(c => tooSmall(h, c.measure, c.was));
  return h.corrections.filter(c => c.org === id || members(h, id, c.period).ids.includes(c.org)).map(c => {
    const now = shown(h, c.org, c.measure, c.period);
    return { ...c, was: now.hidden || small.some(x => covers(x.period, c.period)) ? null : c.was, now: now.hidden ? null : c.now };
  });
}

// The members of an organization side by side.
export function breakdown(h, id, measure, period) {
  const memo = 'b|' + id + '|' + measure + '|' + period;
  if (h.cache.has(memo)) return h.cache.get(memo);
  const total = shown(h, id, measure, period), { ids, before } = members(h, id, period);
  const rows = ids.map(kid => ({ id: kid, name: h.orgs.get(kid).name, value: null, hidden: false, ...shown(h, kid, measure, period) }));
  const adds = total?.own && !total.hidden && rows.length && rows.every(row => row.complete && !row.hidden) ? sum(rows) : null;
  const found = { total, rows, before, adds: adds !== null && adds !== total.value ? adds : null };
  h.cache.set(memo, found);
  return found;
}
// The same members through time, as bands for a drawing. Largest first, judged by the newest figures, so nobody changes places while time runs.
// A cell is null when the organization was not here, or { kind, value }: "in" as reported, "held" at its last shown figure for at most a year, "hidden" without a figure.
export function bandsOf(h, id, measure, list, most = Infinity) {
  const memo = ['bands', id, measure, list[0], list.at(-1), list.length, most].join('|');
  if (h.cache.has(memo)) return h.cache.get(memo);
  const views = list.map(p => breakdown(h, id, measure, p)), before = views.map(view => view.before), found = new Map();
  const put = (key, name, i, value, hidden) => { if (!found.has(key)) found.set(key, { id: key, name, cells: list.map(() => null) }); found.get(key).cells[i] = hidden ? { kind: 'hidden' } : value === null ? { kind: 'late' } : { kind: 'in', value }; };
  views.forEach((view, i) => view.rows.forEach(row => put(row.id, row.name, i, row.value, row.hidden)));
  // An organization without members, or one that reports only for itself, is one band.
  if (![...found.values()].some(band => band.cells.some(cell => cell?.kind === 'in' || cell?.kind === 'hidden'))) {
    found.clear();
    views.forEach(({ total }, i) => { if (total) put(id, h.orgs.get(id).name, i, total.value, total.hidden); });
  }
  const far = reach(list[0] ?? '2000');
  for (const { cells } of found.values()) for (let i = 0, last = -Infinity; i < cells.length; i++) {
    // Someone who belongs here now and has nothing to show is still named, without a thickness.
    if (cells[i]?.kind === 'late') cells[i] = i - last <= far ? { kind: 'held', value: cells[last].value } : i === cells.length - 1 ? { kind: 'held', value: 0 } : null;
    else last = cells[i]?.kind === 'in' ? i : -Infinity;
  }
  const size = band => { const cell = band.cells.at(-1); return [cell ? cell.value ?? 0 : -1, Math.max(0, ...band.cells.map(x => x?.value ?? 0))]; };
  const all = [...found.values()].filter(band => band.cells.some(Boolean)).map(band => ({ band, size: size(band) })).sort((a, b) => b.size[0] - a.size[0] || b.size[1] - a.size[1]).map(x => x.band);
  const bands = all.slice(0, most), rest = all.slice(most), kids = [...h.kids.get(id) ?? []].map(o => o.id);
  // The color belongs to the organization and stays when another measure puts it in another place.
  [...bands].sort((a, b) => kids.indexOf(a.id) - kids.indexOf(b.id)).forEach((band, i) => { band.color = i; });
  if (rest.length) bands.push({ id: '', name: rest.length + (rest.length === 1 ? ' other' : ' others'), color: -1,
    cells: list.map((_, i) => { const known = rest.map(band => band.cells[i]).filter(cell => cell?.value !== undefined); return known.length ? { kind: known.some(cell => cell.kind === 'in') ? 'in' : 'held', value: sum(known) } : null; }) });
  const result = { bands, before };
  h.cache.set(memo, result);
  return result;
}
// Who has sent anything for this period.
// With a measure, only that figure counts as a report: a church that sent its remittance may still owe its membership.
export function reporting(h, id, period, measure) {
  const [at] = span(period), till = end(period);
  return members(h, id, period).ids.map(kid => {
    const o = h.orgs.get(kid), facts = (measure ? [o.figures.get(measure) ?? []] : [...o.figures.values()]).flatMap(list => [...list].filter(([p]) => span(p)[0] >= at && end(p) <= till).map(([, fact]) => fact));
    const under = facts.length ? [] : reporting(h, kid, period, measure), part = measure && facts.length && !valueOf(h, kid, measure, period)?.complete;
    return { id: kid, name: o.name, state: part ? 'partly' : facts.some(f => f.draft) ? 'draft' : facts.length || under.length && under.every(x => ['reported', 'draft'].includes(x.state)) ? 'reported' : under.some(x => x.state !== 'waiting') ? 'partly' : 'waiting' };
  });
}

export function periods(h, name, most = { week: 156, day: 182 }[name] ?? 600) {
  const memo = 'p|' + name + '|' + most;
  if (!h.cache.has(memo)) h.cache.set(memo, listPeriods(h, name, most));
  return [...h.cache.get(memo)];
}
function listPeriods(h, name, most) {
  const kind = RANK[name], list = [];
  let from = Infinity, to = -Infinity;
  for (const o of h.orgs.values()) for (const figures of o.figures.values()) for (const p of figures.keys()) if (rank(p) <= kind) { from = Math.min(from, span(p)[0]); to = Math.max(to, end(p)); }
  if (to === -Infinity) return list;
  for (let p = periodAt(to - 1, kind); list.length < most && end(p) > from; p = step(p, -1)) list.unshift(p);
  return list;
}
// Whether anybody reports a measure for so short a step.
export const reaches = (h, measure, name) => leastOf(h, measure) <= RANK[name];
export const stepOf = p => Object.keys(STEPS)[4 - rank(p)];
export const stepsIn = h => Object.keys(STEPS).filter(step => periods(h, step).length);
export const measuresOf = (h, id, name) => {
  const seen = new Set(), look = (at, depth) => { for (const m of h.orgs.get(at).figures.keys()) seen.add(m); if (depth < 6) for (const o of h.kids.get(at) ?? []) look(o.id, depth + 1); };
  look(id, 0);
  return Object.keys(h.measures).filter(m => seen.has(m) && (!name || reaches(h, m, name)));
};

// The figures leaders ask for first. The one that is open is always among them.
const FIRST = ['membership', 'church_attendance', 'baptism', 'visitors', 'profession_of_faith', 'churches', 'tithes'];
export function tileMeasures(measures, open, most = 5) {
  const list = [...new Set([...FIRST.filter(m => measures.includes(m)), ...measures])].slice(0, most);
  return list.includes(open) ? list : [...list.slice(0, most - 1), open];
}

const number = new Intl.NumberFormat('en', { maximumFractionDigits: 2 });
export const say = value => number.format(value);
// A year earlier is a fairer comparison than the quarter before, because church years have seasons.
// Months, weeks and days often have no year behind them yet, so the month or week before is the second choice.
export const earlier = period => [shift(period, -12), ...(rank(period) < 3 ? [step(period, rank(period) ? -1 : -7)] : [])];
// The newest figure up to a period for a measure that is reported less often. Its own period is told with it.
export function latestFor(h, id, measure, period) {
  for (let kind = rank(period); kind <= 4; kind++) {
    let p = periodAt(span(period)[0], kind);
    for (let n = 0; n <= reach(p); n++, p = step(p, -1)) { const x = shown(h, id, measure, p); if (x) return { ...x, period: p }; }
  }
  return null;
}
export function comparison(h, id, measure, period) {
  const now = shown(h, id, measure, period);
  if (!now?.complete || now.hidden) return '';
  for (const before of earlier(period)) {
    const then = shown(h, id, measure, before);
    if (!then?.complete || then.hidden) continue;
    const gap = Math.round((now.value - then.value) * 1e6) / 1e6, when = rank(before) === 1 ? 'the week to ' + shortName(before) : periodName(before);
    return gap ? say(Math.abs(gap)) + (gap > 0 ? ' more than ' : ' fewer than ') + when : 'The same as ' + when;
  }
  return '';
}
// Whether the figure is unusual for this organization, judged only by its own past and only by figures that everyone may see here.
// A count at a date, such as membership, moves by its changes, so it is not judged this way.
export function usualOf(h, id, measure, period) {
  const kind = h.measures[measure], list = [], fits = p => { const x = shown(h, id, measure, p); return x?.complete && !x.hidden ? x.value : null; };
  if (kind.kind === 'level' && !kind.mean) return null;
  // Only quarters with the same organizations in it are compared, so a reorganization is not taken for growth.
  const inside = p => members(h, id, p).ids.join('|'), same = inside(period), now = fits(period), newest = shown(h, id, measure, period), waiting = now === null && newest && !newest.hidden;
  if (now === null && !waiting) return null;
  for (let p = step(period, -1); list.length < 24; p = step(p, -1)) { const value = inside(p) === same ? fits(p) : null; if (value === null) break; list.unshift(value); }
  // While reports are missing there is nothing to judge yet, but what to expect is known.
  const around = inYear(period), found = usual([...list, now ?? list.at(-1)], around === 4 || around === 12 ? around : 0, !kind.things);
  if (!found) return null;
  if (waiting) return { ...found, around, verdict: 'waiting', words: 'When every report is in, ' + (found.low > 0 ? say(found.low) + ' to ' : 'up to ') + say(found.high) + ' is usual' + (found.season ? ' for this time of year' : '') + '.', short: '' };
  return { ...found, around, words: usualInWords(found, say, around), short: usualInWords(found, say, around, true) };
}
// Counts of people that can be put beside the number of members. Money, buildings and averages do not go up and down like that,
// and nobody guesses what a column is that this app has never seen.
export const sizeable = measure => MEASURES[measure]?.kind === 'flow' && !MEASURES[measure].things;
// The members of an organization beside each other, each compared with what its number of members leads us to expect.
// Only complete figures that everyone may see are used, so that nothing hidden can be worked out from what is expected.
// With "years", whole calendar years are added up instead of the period: the newest full one, and the ones before it.
// Four quarters in a row would show what a hidden quarter was. Calendar years are part of the sums that hiddenIn protects.
export function fairOf(h, id, measure, period, years = 0) {
  if (!sizeable(measure) || !h.measures.membership) return null;
  let last = period;
  if (years) {
    while (rank(last) < 4) last = carry(last);
    const full = p => { const rows = breakdown(h, id, measure, p).rows, ready = rows.filter(row => row.complete).length; return ready >= PLACES && ready * 2 >= rows.length; };
    if (!full(last)) last = step(last, -1);
  }
  const when = Array.from({ length: years || 1 }, (_, i) => step(last, i + 1 - (years || 1))), fit = [], left = [], use = x => x?.complete && !x.hidden && x.value !== null;
  const seen = m => when.map(p => new Map(breakdown(h, id, m, p).rows.map(row => [row.id, row]))), people = seen('membership'), counts = seen(measure);
  for (const { id: kid, name } of breakdown(h, id, measure, last).rows) {
    const sizes = people.map(at => at.get(kid)), values = counts.map(at => at.get(kid)), add = list => list.reduce((all, x) => all + x.value, 0);
    if (sizes.every(use) && values.every(use) && sizes.every(x => x.value > 0)) fit.push({ id: kid, name, value: add(values), size: Math.round(add(sizes) / when.length) }); else left.push(name);
  }
  if (fit.length < PLACES) return null;
  const rows = fairly(fit), middle = [...fit.map(x => x.value), ...left.map(() => 0)].sort((a, b) => a - b)[fit.length + left.length >> 1];
  return { measure, years, left, few: middle < ENOUGH, when: periodName(when[0]) + (years > 1 ? ' to ' + periodName(last) : ''), rows: rows?.sort((a, b) => b.size - a.size) ?? [] };
}
// The period on the screen, a whole year and three years. "best" is the shortest one with enough in it, or the longest there is.
export function fairTimes(h, id, measure, period) {
  const times = [...(rank(period) < 4 ? [0] : []), 1, 3].map(years => fairOf(h, id, measure, period, years)).filter(Boolean), spoken = times.filter(x => x.rows.length);
  return { times, best: spoken.find(x => !x.few) ?? spoken.at(-1) ?? times[0] };
}
export const fairTable = (h, id, fair) => ({ name: h.orgs.get(id).name + ' by size ' + fair.when, columns: ['Organization', 'Membership', h.measures[fair.measure].label, 'For every 1,000 members' + (fair.years ? ' in a year' : ''), 'Expected from', 'Expected to'],
  rows: fair.rows.map(x => [x.name, x.size, x.value, Math.round(x.value / x.size / (fair.years || 1) * 10000) / 10, x.low, x.high]) });
// One plain sentence for people who look at a picture for a moment. It uses only figures that are complete and may be shown,
// and it never names who has less than others.
const newest = (h, id, measure, list) => list.findLast(p => { const x = shown(h, id, measure, p); return x?.complete && !x.hidden; });
export function inWords(h, id, measure, list) {
  const last = newest(h, id, measure, list);
  if (!last) return '';
  const value = shown(h, id, measure, last).value, change = comparison(h, id, measure, last), all = list.map(p => [p, shown(h, id, measure, p)]).filter(([, x]) => x);
  let said = say(value) + ' in ' + periodName(last) + (change ? ', ' + change[0].toLowerCase() + change.slice(1) : '') + '.';
  // The highest is told only when no hidden or unfinished figure could be higher.
  if (h.measures[measure].kind === 'flow' && all.length > 3 && !all.some(([, x]) => x.hidden)) {
    const high = Math.max(...all.map(([, x]) => x.value)), top = all.filter(([, x]) => x.value === high);
    if (top.length === 1 && top[0][1].complete) said += top[0][0] === last ? ' That is the highest here.' : ' The highest was ' + say(high) + ' in ' + periodName(top[0][0]) + '.';
  }
  return said;
}
export function togetherInWords(h, id, measure, list) {
  const last = newest(h, id, measure, list), before = last && shift(last, -12);
  if (!last) return '';
  const ids = members(h, id, last).ids, pairs = ids.map(kid => [shown(h, kid, measure, last), shown(h, kid, measure, before)]).filter(pair => pair.every(x => x?.complete && !x.hidden)), more = pairs.filter(([now, then]) => now.value > then.value).length;
  if (pairs.length < 2) return '';
  return (pairs.length < ids.length ? 'Of the ' + pairs.length + ' that can be compared, ' + (more || 'none') : more === ids.length ? 'All ' + more : (more || 'None') + ' of ' + ids.length) + ' had more in ' + periodName(last) + ' than in ' + periodName(before) + '.';
}
// How the membership went from one count to the next, in the order of the church's own report form: the count before, what was added, what was subtracted, the count now.
export const ADDED = ['baptism', 'former_member_baptism', 'profession_of_faith', 'transfer_in', 'adjustment_added'], SUBTRACTED = ['transfer_out', 'death', 'dropped', 'missing', 'adjustment_subtracted', 'membership_removed'];
// Who is counted, down to the organizations that report their own membership. Two counts can be compared only when this is the same.
const counted = (h, id, p, deep = 0) => h.orgs.get(id).figures.get('membership')?.has(p) && deep ? id : id + '(' + (deep > 9 ? '' : members(h, id, p).ids.map(kid => counted(h, kid, p, deep + 1)).sort().join()) + ')';
export function changeOf(h, id, period, many = inYear(period)) {
  const memo = ['c', id, period, many].join('|');
  if (h.cache.has(memo)) return h.cache.get(memo);
  const result = explain(h, id, period, many);
  h.cache.set(memo, result);
  return result;
}
function explain(h, id, period, many) {
  const list = Array.from({ length: many }, (_, i) => step(period, i + 1 - many)), start = step(list[0], -1);
  const opening = shown(h, id, 'membership', start), closing = shown(h, id, 'membership', period);
  if (!opening?.complete || !closing?.complete || opening.hidden || closing.hidden || counted(h, id, start) !== counted(h, id, period)) return null;
  const read = measure => {
    // A year that ends in any quarter is a sum the other views do not know, so one hidden part hides it.
    const found = list.map(p => valueOf(h, id, measure, p)), have = found.filter(Boolean), value = sum(have);
    return { measure, label: h.measures[measure].label, value, reported: have.length > 0, full: have.length === found.length && have.every(x => x.complete), draft: have.some(x => x.draft), hidden: tooSmall(h, measure, value) || list.some(p => shown(h, id, measure, p)?.hidden) };
  };
  let added = ADDED.map(read), subtracted = SUBTRACTED.map(read);
  // Removals are the same people as dropped and missing, told in one figure.
  const apart = subtracted.some(x => ['dropped', 'missing'].includes(x.measure) && x.reported);
  subtracted = subtracted.filter(x => x.measure !== (apart ? 'membership_removed' : ''));
  const all = [...added, ...subtracted], absent = all.filter(x => !x.reported && !['membership_removed', 'former_member_baptism', 'adjustment_added', 'adjustment_subtracted'].includes(x.measure)).map(x => x.label), there = all.filter(x => x.reported);
  if (!there.length) return null;
  // The two counts are shown, so one hidden figure alone could be worked out. The next smallest is hidden with it.
  if (there.filter(x => x.hidden && x.value).length === 1) { const next = there.filter(x => !x.hidden && x.value).sort((a, b) => a.value - b.value)[0]; if (next) next.hidden = true; }
  const secret = there.some(x => x.hidden), full = there.every(x => x.full), total = side => sum(side.filter(x => x.reported && !x.hidden));
  added = added.filter(x => x.reported); subtracted = subtracted.filter(x => x.reported);
  const clean = side => side.map(x => x.hidden ? { ...x, value: null } : x);
  return { from: list[0], to: period, start, opening: opening.value, closing: closing.value, net: closing.value - opening.value, added: clean(added), subtracted: clean(subtracted), totals: [total(added), total(subtracted)],
    secret, full, absent, draft: opening.draft || closing.draft || there.some(x => x.draft), gap: secret || !full ? null : closing.value - opening.value - total(added) + total(subtracted) };
}
// The newest year that every report is in for, or the newest one that can be told at all.
export function latestChange(h, id, list) {
  let first = null;
  for (const p of list.slice(-5).reverse()) { const found = changeOf(h, id, p); if (found?.full) return found; first ??= found; }
  return first;
}
// Counts that the reported changes do not explain, one organization and period at a time.
export const gapsIn = (h, id, change) => {
  const found = [];
  for (let p = change.from; span(p)[0] <= span(change.to)[0]; p = step(p, 1)) for (const kid of h.kids.has(id) ? members(h, id, p).ids : [id]) {
    const one = changeOf(h, kid, p, 1);
    if (one?.gap) found.push({ id: kid, name: h.orgs.get(kid).name, period: p, gap: one.gap, absent: one.absent });
  }
  return found;
};
export function changeTable(h, id, change) {
  const row = (side, sign) => x => [x.label, side, x.hidden ? 'Hidden' : sign * x.value];
  return { name: h.orgs.get(id).name + ' change', columns: ['Step', 'Part', 'People'], rows: [['Members, ' + periodName(change.start), 'Count', change.opening], ...change.added.map(row('Added', 1)), ...change.subtracted.map(row('Subtracted', -1)),
    ...(change.gap ? [['Not explained', 'Difference', change.gap]] : []), ['Members, ' + periodName(change.to), 'Count', change.closing]] };
}
// Moves into or out of an organization, one line for each time it happened.
export function movesOf(h, id) {
  const lines = new Map();
  for (const move of h.moves) if (move.from === id || move.to === id) {
    const other = h.orgs.get(move.to === id ? move.from : move.to).name, tail = move.to === id ? ' moved here from ' + other : ' moved to ' + other;
    const at = move.period + tail;
    if (!lines.has(at)) lines.set(at, { period: move.period, names: [], tail });
    lines.get(at).names.push(h.orgs.get(move.org).name);
  }
  return [...lines.values()].map(line => ({ period: line.period, text: list(line.names) + line.tail + '.' }));
}
const list = names => names.length < 2 ? names.join('') : names.slice(0, -1).join(', ') + ' and ' + names.at(-1);

// What is different after the files were read again, grouped by report.
export function changesBetween(before, after) {
  const groups = new Map();
  for (const o of after.orgs.values()) for (const [measure, figures] of o.figures) for (const [period, fact] of figures) {
    const old = before.orgs.get(o.id)?.figures.get(measure)?.get(period);
    if (old && old.value === fact.value && old.draft === fact.draft) continue;
    const at = o.id + '|' + period;
    if (!groups.has(at)) groups.set(at, { org: o.id, name: o.name, period, file: fact.file, isNew: true, measures: [] });
    const group = groups.get(at);
    if (old) group.isNew = false;
    group.measures.push(measure);
  }
  let gone = 0;
  for (const o of before.orgs.values()) for (const [measure, figures] of o.figures) for (const period of figures.keys()) if (!after.orgs.get(o.id)?.figures.get(measure)?.has(period)) gone++;
  return { groups: [...groups.values()], gone };
}

// Members as reported beside the names that are really entered in ACMS. Two totals are compared only when every report is in.
export function recordsOf(h, id, list) {
  const both = (kid, p) => { const [a, b] = ['membership', 'acms'].map(m => shown(h, kid, m, p)); return a?.complete && b?.complete && !a.hidden && !b.hidden ? { reported: a.value, named: b.value, gap: a.value - b.value } : null; };
  const time = list.map(period => ({ period, ...both(id, period) })).filter(x => x.gap !== undefined), last = list.at(-1);
  const rows = last ? members(h, id, last).ids.map(kid => ({ id: kid, name: h.orgs.get(kid).name, ...both(kid, last) })) : [];
  if (!time.length && !rows.some(row => row.gap !== undefined)) return null;
  // The pace is what the last year really did. It is a sum, not a promise.
  const now = time.at(-1), then = now && time.find(x => span(x.period)[0] >= span(now.period)[0] - YEAR), steps = now && then !== now ? Math.round((span(now.period)[0] - span(then.period)[0]) / span(now.period)[1]) : 0, pace = steps ? (Math.abs(then.gap) - Math.abs(now.gap)) / steps : 0;
  return { time, rows, now, left: now?.gap && pace > 0 ? Math.ceil(Math.abs(now.gap) / pace) : null };
}
export const recordsTable = (h, id, records) => ({ name: h.orgs.get(id).name + ' records', columns: ['Period', 'Members reported', 'Names in ACMS', 'Difference'], rows: records.time.map(x => [periodName(x.period), x.reported, x.named, x.gap]) });

// Tables for the Builder, with the same small-count rule as the screen.
export function historyTable(h, id, measure, step) {
  return { name: h.orgs.get(id).name + ' ' + h.measures[measure].label, columns: ['Period', h.measures[measure].label, 'Coverage'],
    rows: periods(h, step).map(p => { const x = shown(h, id, measure, p); return [periodName(p), x ? x.hidden ? 'Hidden' : x.value : null, x ? x.note || (x.draft ? 'Draft' : 'Complete') : 'No report']; }) };
}
// One organization's own totals for the level above. The organizations in it are not named, and a total that still waits for someone is marked as a draft.
export function totalsTable(h, id, step, parent) {
  const measures = measuresOf(h, id), rows = [], o = h.orgs.get(id);
  for (const p of periods(h, step, 600)) {
    // Years before it began are the history of its fields under another union, which reports them itself.
    const early = members(h, id, p).before, all = measures.map(m => { const x = valueOf(h, id, m, p); return early && !x?.own ? null : x; });
    for (const draft of [false, true]) {
      const cells = all.map(x => x && (!x.complete || Boolean(x.draft)) === draft ? x.value : null);
      if (cells.some(v => v !== null)) rows.push([rank(p) > 1 ? p : (rank(p) ? 'Week ' : 'Day ') + p.slice(0, 10), o.name, o.level || null, parent || null, draft ? 'Draft' : 'Final', ...cells]);
    }
  }
  return { name: 'Totals', columns: ['Period', 'Organization', 'Level', 'Parent', 'Status', ...measures.map(m => h.measures[m].label)], rows };
}
export function membersTable(h, id, measures, period) {
  const views = measures.map(m => breakdown(h, id, m, period));
  return { name: h.orgs.get(id).name + ' ' + period, columns: ['Organization', ...measures.map(m => h.measures[m].label)],
    rows: members(h, id, period).ids.map((kid, i) => [h.orgs.get(kid).name, ...views.map(view => view.rows[i].hidden ? 'Hidden' : view.rows[i].value)]) };
}

// Quarters approved in Review, by local field, in the form this history reads. Church figures are left out: they are often too small to share.
export function approvedTable(state, union) {
  const title = slug => slug.split('-').filter(Boolean).map(word => word[0].toUpperCase() + word.slice(1)).join(' ');
  const lines = new Map();
  for (const row of state.rows) {
    const period = quarter(row.date);
    if (row.reporter !== 'register' || row.union !== union || !state.approvals.has(row.union + '|' + period)) continue;
    const at = [period, row.union, row.mission].join('|');
    if (!lines.has(at)) lines.set(at, { head: [period, title(row.mission), 'Local field', title(row.union), 'Approved'], sums: {} });
    const { sums } = lines.get(at);
    sums[row.metric] = (sums[row.metric] ?? 0) + row.count;
  }
  const used = Object.keys(METRICS).filter(m => [...lines.values()].some(line => m in line.sums));
  return { name: 'Approved figures', columns: ['Period', 'Organization', 'Level', 'Parent', 'Status', ...used.map(m => METRICS[m][0])],
    rows: [...lines].sort(([a], [b]) => a.localeCompare(b, 'en')).map(([, line]) => [...line.head, ...used.map(m => line.sums[m] ?? null)]) };
}

// What a file must look like. The page, the Excel template and the guide all show this one list.
export const STANDARD = [
  ['Period', 'When. A year, a quarter, a month, or a day written year-month-day. Use a column named Date for days and Week ending for weeks.', '2026 Q3'],
  ['Organization', 'Who the figures are about, spelled the same way every time.', 'Example Mission'],
  ['Level', 'Church, Company, District, Mission, Conference or Union.', 'Mission'],
  ['Parent', 'What it belongs to. The app adds up the parent from the parts.', 'Example Union Mission'],
  ['Code', 'Only when two organizations have the same name. A short code of your own.', 'EM-01'],
  ['Status', 'Approved, Draft or Closed. Empty counts as approved.', 'Approved'],
  ['Reported', 'The day of the report. A later report replaces an earlier one.', '2026-10-08'],
  ['One column for each figure', 'Whole numbers only. Leave a cell empty when nothing was counted, and write 0 when the count was zero.', '140'],
];
export const RULES = ['One row for one organization in one period.', 'The headings are in one row, with no merged cells.', 'Write dates as 2026-10-03, because 10/3 means October in one country and March in another.',
  'Give the count for that period only, not the total since January.', 'Totals only. Never names, birthdays or membership numbers of people.', 'Do not add a row that sums up the others.'];
export const PROGRAMS = [
  ['Excel', 'Fill in the template and save it as an Excel workbook (.xlsx).'],
  ['Google Sheets', 'Open the template in Google Sheets. When it is filled in, choose File, Download, Microsoft Excel (.xlsx).'],
  ['Power BI', 'Show the figures as a table, set each figure to “Don’t summarize”, then choose Export data from the menu of the table. The filter note that Power BI adds is skipped.'],
  ['Other programs', 'Export as Excel or as CSV UTF-8. One row for each figure works too, with the columns Period, Organization, Measure and Value.'],
];

// For what is counted each Sabbath or on any other day.
export const DAY_TEMPLATE = { name: 'Counts by date', columns: ['Date', 'Organization', 'Level', 'Parent', 'Church attendance', 'Sabbath School attendance', 'Visitors', 'Baptisms'],
  rows: [['2026-10-03', 'Example Church', 'Church', 'Example Mission', 118, 74, 6, 0], ['2026-10-07', 'Example Church', 'Church', 'Example Mission', null, null, 5, 0]] };
export const TEMPLATE = { name: 'Union history', columns: ['Period', 'Organization', 'Level', 'Parent', 'Status', 'Reported', 'Membership', 'Baptisms', 'Professions of faith', 'Transfers in', 'Adjustments added', 'Transfers out', 'Deaths', 'Dropped', 'Missing', 'Adjustments subtracted', 'Churches', 'Companies'],
  rows: [['2026 Q3', 'Example Mission', 'Mission', 'Example Union Mission', 'Draft', '2026-10-08', 12000, 140, 22, 60, 15, 55, 18, 9, 12, 25, 96, 40]] };

// Fictional figures. The union begins in 2025, when four fields leave an older union, as really happens.
export function sampleFiles(withLast = false) {
  const fields = [['North Mission', 'Mission', 31000, 260, 188], ['East Conference', 'Conference', 42000, 330, 240], ['West Mission', 'Mission', 18500, 150, 121], ['Palm Islands Mission', 'Mission', 6200, 48, 57]];
  const head = ['Period', 'Organization', 'Level', 'Parent', 'Status', 'Membership', 'Baptisms', 'Professions of faith', 'Transfers in', 'Transfers out', 'Deaths', 'Dropped', 'Missing', 'Churches'];
  const wave = (n, i) => ((n * 7 + i * 5) % 9 - 4) / 40, season = [.82, 1.18, .94, 1.06];
  const files = fields.map(([name, level, base, pace, churches], i) => {
    let total = base;
    const rows = [];
    for (let n = 0; n < 23; n++) {
      const y = 2021 + Math.floor(n / 4), q = n % 4, added = Math.round(pace * season[q] * (1 + n / 60 + wave(n, i))), faith = Math.round(i === 3 ? 3 + n % 6 : pace * .14 * (1 + wave(n + 3, i))), lost = Math.round(base / 640 * (1 + wave(n + 5, i)));
      const [came, went, dropped, missing] = [.34, .29, .24, .15].map((part, k) => Math.round(pace * part * (1 + wave(n + 2 * k + 1, i))));
      total += added + faith + came - went - lost - dropped - missing;
      rows.push([y + ' Q' + (q + 1), name, level, n < 16 ? 'Island Union Conference' : 'Coastal Union Mission', n === 22 ? 'Draft' : 'Approved', total, added, faith, came, went, lost, dropped, missing, churches + Math.floor(n / 5)]);
    }
    const late = i === 3 && !withLast ? rows.slice(0, -1) : rows;
    return { name: name + '.xlsx', when: Date.UTC(2026, 9, 5 + i), tables: [{ name: 'Figures', columns: head, rows: late }] };
  });
  files.push(...sampleChurches(files));
  files.push({ name: 'Church plans.csv', when: Date.UTC(2026, 9, 9), tables: [{ name: 'Plans', columns: ['Period', 'Organization', 'Church plan', 'Church plan team', 'Church plan by', 'Earlier plan done'], rows: [
    ['2026 Q2', 'Riverside Church', 'Call everyone we have not seen for a month.', 'Sabbath School teachers', 'The end of September', null], ['2026 Q2', 'Lakeside Church', 'Start two new care groups.', 'Personal ministries', 'August', null], ['2026 Q2', 'Coral Bay Church', 'Hold a health day at the market.', 'Health ministries', 'July', null],
    ['2026 Q3', 'Riverside Church', 'Visit every home on the list.', 'Elders and deaconesses', 'The last Sabbath of December', 'Partly'], ['2026 Q3', 'Lakeside Church', 'Train a leader for each care group.', 'Personal ministries', 'November', 'Done'], ['2026 Q3', 'Coral Bay Church', 'Hold the health day after the storms.', 'Health ministries', 'November', 'Not yet']] }] });
  const fix = files[1].tables[0].rows[20];
  files.push({ name: 'East Conference correction.csv', when: Date.UTC(2026, 9, 12), tables: [{ name: 'Correction', columns: ['Period', 'Organization', 'Baptisms'], rows: [[fix[0], fix[1], fix[6] - 11]] }] });
  return files;
}
// Three churches in each field, with what they count each Sabbath and on Wednesdays. The other churches of the field are one line, so the members add up.
function sampleChurches(files) {
  const names = [['Riverside', 'Hillcrest', 'Bayview'], ['Lakeside', 'Mountain View', 'Garden City'], ['Harbor', 'Sunrise', 'Greenfield'], ['Coral Bay', 'Palm Grove', 'Lighthouse']], start = numberOf('2026-04-04'), wave = (n, k) => (Math.sin(n / 2.6 + k) + Math.sin(n * 1.7 + k * 2) * .45) / 22;
  return files.slice(0, 4).map((file, i) => {
    const mission = file.tables[0].rows[0][1], all = file.tables[0].rows.filter(row => Number(row[0].slice(0, 4)) > 2024), weeks = 26, list = names[i].map((name, k) => ({ name: name + ' Church', level: 'Church', members: 420 - 60 * k - 35 * i, k: k + 3 * i, some: 1 }));
    const rest = { name: 'Other churches of ' + mission, level: 'Churches', members: file.tables[0].rows[0][5], k: i + 5, some: Math.round(file.tables[0].rows[0][13] / 9) };
    const counts = [], members = [];
    for (let w = 0; w < weeks; w++) for (const c of [...list, rest]) {
      const here = Math.round(c.members * (.56 + wave(w, c.k) + w / 900));
      counts.push([dateAt(start + 7 * w), c.name, c.level, mission, here, Math.round(here * .62), (6 + (w * 3 + c.k * 5) % 9) * c.some]);
      if (w < weeks - 1) counts.push([dateAt(start + 7 * w + 4), c.name, c.level, mission, null, null, (5 + (w + c.k) % 4) * c.some]);
    }
    all.forEach((row, q) => {
      const own = list.map(c => [c.members - 24 + 6 * q, 8 + (c.k + q * 2) % 7]);
      list.forEach((c, k) => members.push([row[0], c.name, 'Church', mission, ...own[k]]));
      members.push([row[0], rest.name, rest.level, mission, row[5] - own.reduce((n, x) => n + x[0], 0), row[6] - own.reduce((n, x) => n + x[1], 0)]);
    });
    return { name: mission + ' churches.xlsx', when: file.when, tables: [{ name: 'By date', columns: ['Date', 'Organization', 'Level', 'Parent', 'Church attendance', 'Sabbath School attendance', 'Visitors'], rows: counts }, { name: 'By quarter', columns: ['Period', 'Organization', 'Level', 'Parent', 'Membership', 'Baptisms'], rows: members }] };
  });
}

// The Excel template: a sheet to fill in, and a sheet that explains it.
export const templateBook = table => ({ title: table.name, theme: 'Paper', slides: [], media: {}, tables: [{ ...table, name: 'Data', lists: { Level: ['Church', 'Company', 'District', 'Mission', 'Conference', 'Union'], Status: ['Approved', 'Draft', 'Closed'] } }],
  about: [['How to fill in the Data sheet'], ['The row that is there is an example. Write over it.'], ...RULES.map(rule => [rule]), [], ['Column', 'What to write', 'Example'],
    ...STANDARD, [], ['Figure', 'What it means', 'Over time'], ...Object.values(MEASURES).map(m => [m.label, m.meaning, m.kind === 'flow' ? 'Adds up' : m.mean ? 'Average' : 'Count at a date']), [], ['Program', 'What to do'], ...PROGRAMS] });
