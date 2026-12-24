import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeTable } from '../web/table.mjs';
import { buildHistory, valueOf, members, breakdown, reporting, comparison, movesOf, changesBetween, periodOf, periods, stepsIn, topOrgs, measuresOf,
  approvedTable, historyTable, membersTable, sampleFiles, bandsOf, changeOf, latestChange, gapsIn, changeTable, correctionsOf, TEMPLATE, inWords, togetherInWords } from '../web/history.mjs';
import { createState, ingest, HEADER } from '../web/model.mjs';

const file = (name, when, columns, ...rows) => ({ name, when, tables: [{ name: 'Sheet', columns, rows }] });
const HEAD = ['Period', 'Organization', 'Parent', 'Membership', 'Baptisms'];

test('periods are read in the ways people write them', () => {
  assert.deepEqual([2026, '2026 Q3', 'q3 2026', '2026-Q3', '2026-07', '2026-07-31', '2026-13', 'July', ''].map(periodOf),
    ['2026', '2026 Q3', '2026 Q3', '2026 Q3', '2026-07', '2026-07', null, null, null]);
});
test('baptisms add up over the year, and membership does not', () => {
  const h = buildHistory([file('a', 1, HEAD, ['2025 Q1', 'A', 'U', 100, 10], ['2025 Q2', 'A', 'U', 110, 10], ['2025 Q3', 'A', 'U', 120, 10], ['2025 Q4', 'A', 'U', 130, 10], ['2026 Q1', 'A', 'U', 140, 7])]);
  assert.equal(valueOf(h, 'a', 'baptism', '2025').value, 40);
  assert.equal(valueOf(h, 'a', 'membership', '2025').value, 130);
  assert.equal(valueOf(h, 'a', 'baptism', '2025').complete, true);
  assert.deepEqual([valueOf(h, 'a', 'baptism', '2026').value, valueOf(h, 'a', 'baptism', '2026').complete, valueOf(h, 'a', 'baptism', '2026').note], [7, false, '1 of 4 quarters']);
  assert.equal(valueOf(h, 'a', 'membership', '2026').note, 'as of 2026 Q1');
  assert.equal(valueOf(h, 'a', 'baptism', '2024'), null);
  assert.deepEqual(stepsIn(h), ['year', 'quarter']);
});
test('a union keeps its history when fields move to it', () => {
  const h = buildHistory([file('a', 1, HEAD, ['2024 Q4', 'A', 'Old Union', 100, 10], ['2024 Q4', 'B', 'Old Union', 200, 20], ['2024 Q4', 'C', 'Old Union', 50, 5],
    ['2025 Q1', 'A', 'New Union', 101, 11], ['2025 Q1', 'B', 'New Union', 202, 22], ['2025 Q1', 'C', 'Old Union', 51, 6])]);
  assert.deepEqual(members(h, 'new_union', '2025 Q1'), { ids: ['a', 'b'], before: false });
  assert.deepEqual(members(h, 'new_union', '2024 Q4'), { ids: ['a', 'b'], before: true });
  assert.equal(valueOf(h, 'new_union', 'baptism', '2024 Q4').value, 30);
  assert.equal(valueOf(h, 'old_union', 'baptism', '2024 Q4').value, 35);
  assert.equal(valueOf(h, 'old_union', 'baptism', '2025 Q1').value, 6);
  assert.deepEqual(movesOf(h, 'new_union'), [{ period: '2025 Q1', text: 'A and B moved here from Old Union.' }]);
  assert.deepEqual(topOrgs(h).sort(), ['new_union', 'old_union']);
});
test('a missing report is never counted as zero', () => {
  const h = buildHistory([file('a', 1, HEAD, ['2026 Q1', 'A', 'U', 100, 10], ['2026 Q1', 'B', 'U', 200, 20], ['2026 Q2', 'A', 'U', 105, 12])]);
  const baptism = valueOf(h, 'u', 'baptism', '2026 Q2'), membership = valueOf(h, 'u', 'membership', '2026 Q2');
  assert.deepEqual([baptism.value, baptism.complete, baptism.note], [12, false, '1 of 2 reported']);
  assert.deepEqual([membership.value, membership.complete, membership.note], [305, false, '1 of 2 reported, the rest at the last known figure']);
  assert.deepEqual(reporting(h, 'u', '2026 Q2').map(x => x.state), ['reported', 'waiting']);
  assert.equal(comparison(h, 'u', 'baptism', '2026 Q2'), '');
  assert.equal(breakdown(h, 'u', 'baptism', '2026 Q2').rows[1].value, null);
});
test('a later report corrects an earlier one and the earlier figure is kept', () => {
  const h = buildHistory([file('new', 2, HEAD, ['2026 Q1', 'A', 'U', null, 12]), file('old', 1, HEAD, ['2026 Q1', 'A', 'U', 100, 10])]);
  assert.equal(valueOf(h, 'a', 'baptism', '2026 Q1').value, 12);
  assert.equal(valueOf(h, 'a', 'membership', '2026 Q1').value, 100);
  assert.deepEqual(h.corrections.map(c => [c.was, c.now, c.before, c.file]), [[10, 12, 'old', 'new']]);
  // The date in the report counts for more than the time the file was saved.
  const dated = buildHistory([file('first', 9, ['Period', 'Organization', 'Reported', 'Baptisms'], ['2026 Q1', 'A', '2026-04-01', 10]), file('second', 1, ['Period', 'Organization', 'Reported', 'Baptisms'], ['2026 Q1', 'A', '2026-05-01', 12])]);
  assert.equal(valueOf(dated, 'a', 'baptism', '2026 Q1').value, 12);
});
test('one small count hides a second one, so it cannot be worked out from the total', () => {
  const h = buildHistory([file('a', 1, HEAD, ['2026 Q1', 'A', 'U', 100, 3], ['2026 Q1', 'B', 'U', 200, 20], ['2026 Q1', 'C', 'U', 300, 40], ['2026 Q1', 'D', 'U', 300, 0])]);
  const view = breakdown(h, 'u', 'baptism', '2026 Q1');
  assert.equal(view.total.value, 63);
  assert.deepEqual(view.rows.map(row => [row.value, row.hidden]), [[null, true], [null, true], [40, false], [0, false]]);
  assert.deepEqual(membersTable(h, 'u', ['baptism'], '2026 Q1').rows.map(row => row[1]), ['Hidden', 'Hidden', 40, 0]);
  assert.equal(historyTable(h, 'a', 'baptism', 'quarter').rows[0][1], 'Hidden');
});
test('unclear sheets, rows and measures are named and never guessed', () => {
  const h = buildHistory([file('a.csv', 1, ['Period', 'Organization', 'Parent', 'Baptisms', 'Rainfall'], ['2026 Q1', 'A', 'A', 5, 9], ['spring', 'A', 'U', 5, 9], ['2026 Q1', '', 'U', 5, 9], ['2026 Q1', 'B', 'U', 'many', 9], ['2026 Q1', 'C', 'U', -4, 9]),
    file('b.csv', 1, ['Name', 'Total'], ['x', 1])]);
  const said = h.issues.map(i => i.text).join('\n');
  assert.doesNotMatch(said, /many|-4/);
  for (const part of [/Rainfall/, /cannot belong to itself/, /Row 3: write the period/, /Row 4: the organization is empty/, /Row 5: the figure for Baptisms is not a whole number/, /Row 6: the figure/, /Period and an Organization column/]) assert.match(said, part);
  assert.deepEqual(measuresOf(h, 'a'), ['baptism']);
  const told = buildHistory([file('m.csv', 1, ['Measure', 'Kind', 'Meaning'], ['Rainfall', 'adds up', 'Rain that fell'], ['Attendance', 'count at a date', ''], ['Odd', 'average', ''], ['Baptism', 'level', '']),
    file('a.csv', 1, ['Period', 'Organization', 'Rainfall', 'Attendance'], ['2026 Q1', 'A', 9.5, 40], ['2026 Q2', 'A', 1.5, 50])]);
  assert.equal(valueOf(told, 'a', 'rainfall', '2026').value, 11);
  assert.equal(valueOf(told, 'a', 'attendance', '2026').value, 50);
  assert.equal(told.issues.length, 2);
  assert.equal(told.measures.baptism.kind, 'flow');
});
test('organizations written as belonging to each other do not loop', () => {
  const h = buildHistory([file('a', 1, HEAD, ['2026 Q1', 'A', 'B', 1, 9], ['2026 Q1', 'B', 'C', 1, 9], ['2026 Q1', 'C', 'A', 1, 9])]);
  assert.match(h.issues[0].text, /belonging to each other/);
  for (const id of h.orgs.keys()) valueOf(h, id, 'baptism', '2026');
});
test('a code and a name can mean the same organization', () => {
  const h = buildHistory([file('a', 1, ['Period', 'Organization', 'Code', 'Parent', 'Baptisms'], ['2026 Q1', 'Northern Mission', 'NM', 'U', 10]), file('b', 2, ['Period', 'Organization', 'Baptisms'], ['2026 Q2', 'nm', 11], ['2026 Q3', 'northern  mission', 12])]);
  assert.deepEqual([...h.orgs.keys()], ['nm', 'u']);
  assert.equal(valueOf(h, 'u', 'baptism', '2026').value, 33);
});
test('reading the files again tells what is new and what is gone', () => {
  const one = file('a', 1, HEAD, ['2026 Q1', 'A', 'U', 100, 10]), h = buildHistory([one]);
  assert.deepEqual(changesBetween(h, buildHistory([one])), { groups: [], gone: 0 });
  const next = changesBetween(h, buildHistory([file('a', 3, HEAD, ['2026 Q1', 'A', 'U', 100, 11]), file('b', 3, HEAD, ['2026 Q1', 'B', 'U', 50, 5])]));
  assert.deepEqual(next.groups.map(g => [g.name, g.isNew, g.measures]), [['A', false, ['baptism']], ['B', true, ['membership', 'baptism']]]);
  assert.equal(changesBetween(h, buildHistory([])).gone, 2);
});
test('approved quarters from Review become history rows, by local field and without churches', () => {
  const state = createState();
  ingest(state, [HEADER, '2026-07-05,hope,west-mission,coastal-union,baptism,register,evt-1,1', '2026-07-05,grace,west-mission,coastal-union,baptism,register,evt-2,1', '2026-07-05,hope,west-mission,coastal-union,baptism,youth,,9', '2026-04-05,hope,west-mission,coastal-union,baptism,register,evt-3,1'].join('\n'));
  assert.equal(approvedTable(state, 'coastal-union').rows.length, 0);
  state.approvals.add('coastal-union|2026 Q3');
  const table = approvedTable(state, 'coastal-union');
  assert.equal(approvedTable(state, 'other-union').rows.length, 0);
  assert.deepEqual(table.rows, [['2026 Q3', 'West Mission', 'Local field', 'Coastal Union', 'Approved', 2]]);
  assert.equal(valueOf(buildHistory([{ name: 'x', when: 1, tables: [table] }]), 'coastal_union', 'baptism', '2026 Q3').value, 2);
});
test('the sample and the template can be read without a problem', () => {
  const h = buildHistory(sampleFiles()), full = buildHistory(sampleFiles(true));
  assert.deepEqual([h.issues, full.issues, buildHistory([{ name: 't', when: 1, tables: [TEMPLATE] }]).issues], [[], [], []]);
  assert.equal(valueOf(h, 'coastal_union_mission', 'baptism', '2026 Q3').note, '3 of 4 reported');
  assert.equal(valueOf(full, 'coastal_union_mission', 'baptism', '2026 Q3').complete, true);
  assert.equal(members(h, 'coastal_union_mission', '2021 Q1').before, true);
  assert.equal(h.corrections.length, 1);
  assert.equal(periods(h, 'quarter').length, 23);
});
test('a large history stays quick', () => {
  const rows = [];
  for (let c = 0; c < 1200; c++) for (let n = 0; n < 24; n++) rows.push([2020 + Math.floor(n / 4) + ' Q' + (n % 4 + 1), 'Church ' + c, 'Field ' + c % 6, 100 + n, 5 + n % 7]);
  for (let f = 0; f < 6; f++) rows.push(['2020 Q1', 'Field ' + f, 'Union', null, null]);
  const start = performance.now(), h = buildHistory([file('big', 1, HEAD, ...rows)]);
  assert.equal(valueOf(h, 'union', 'membership', '2025').value, 1200 * 123);
  periods(h, 'quarter').forEach(p => breakdown(h, 'union', 'baptism', p));
  assert.ok(performance.now() - start < 5000);
});

const B = ['Period', 'Organization', 'Parent', 'Baptisms'], M = ['Period', 'Organization', 'Parent', 'Membership'];
const total = (h, id, measure, period) => { const x = valueOf(h, id, measure, period); return [x.value, x.complete]; };
test('a year with gaps, moves or mixed report lengths is never called complete or cut short', () => {
  const moved = buildHistory([file('a', 1, B, ['2025 Q1', 'A', 'Old', 100], ['2025 Q3', 'A', 'New', 100], ['2025 Q4', 'A', 'New', 100], ...[1, 2, 3, 4].map(q => ['2025 Q' + q, 'B', 'Old', 10]))]);
  assert.deepEqual(total(moved, 'old', 'baptism', '2025'), [140, false]);
  const mixed = buildHistory([file('a', 1, B, ...['A', 'B', 'C'].map(x => ['2025', x, 'U', 100]), ...[1, 2, 3, 4].map(q => ['2025 Q' + q, 'D', 'U', 10]), ['2024', 'E', 'U', 9])]);
  assert.deepEqual(total(mixed, 'u', 'baptism', '2025'), [340, false]);
  assert.equal(valueOf(mixed, 'u', 'baptism', '2025').note, '4 of 5 reported');
  const own = buildHistory([file('a', 1, ['Period', 'Organization', 'Parent', 'Membership', 'Baptisms'], ['2026 Q1', 'U', null, 1000, null], ['2026 Q2', 'U', null, 1010, null], ['2026 Q1', 'A', 'U', 100, 1], ['2026 Q2', 'A', 'U', 101, 1], ['2026 Q2', 'B', 'U', null, 1])]);
  assert.equal(valueOf(own, 'u', 'membership', '2026').value, 1010);
  const born = buildHistory([file('a', 1, B, ['2025 Q1', 'A', 'Old', 10], ['2025 Q2', 'A', 'Old', 10], ['2025 Q3', 'A', 'New', 10], ['2025 Q4', 'A', 'New', 10])]);
  assert.match(valueOf(born, 'new', 'baptism', '2025').note, /before it began/);
});
test('an organization that closed is not carried forward or waited for', () => {
  const h = buildHistory([file('a', 1, ['Period', 'Organization', 'Parent', 'Status', 'Membership'], ['2025 Q4', 'North', 'U', null, 1000], ['2025 Q4', 'South', 'U', null, 500], ['2026 Q1', 'North', 'U', 'Closed', null], ['2026 Q1', 'North East', 'U', null, 600], ['2026 Q1', 'North West', 'U', null, 410], ['2026 Q1', 'South', 'U', null, 505])]);
  assert.deepEqual(total(h, 'u', 'membership', '2026 Q1'), [1515, true]);
  assert.deepEqual(total(h, 'u', 'membership', '2025 Q4'), [1500, true]);
  assert.ok(!reporting(h, 'u', '2026 Q1').some(x => x.name === 'North'));
});
test('two organizations with one name, unclear thousands and unclear dates are pointed out', () => {
  const h = buildHistory([file('n', 1, B, ['2026 Q1', 'Bethel', 'North', 10]), file('s', 2, B, ['2026 Q1', 'Bethel', 'South', 7]), file('t', 3, [...B, 'Reported'], ['2026 Q1', 'X', 'North', '12.000', '10/06/2026'])]);
  const said = h.issues.map(i => i.text).join('\n');
  for (const part of [/“Bethel” is under both North and South/, /“12.000” can be read two ways/, /“10\/06\/2026”/]) assert.match(said, part);
  assert.equal(valueOf(h, 'x', 'baptism', '2026 Q1'), null);
});
test('a parent that older rows leave out is taken from the first row that has one', () => {
  const h = buildHistory([file('a', 1, B, ['2021', 'A', null, 5], ['2023', 'A', 'U', 6], ['2021', 'B', 'U', 7], ['2023', 'B', 'U', 8])]);
  assert.deepEqual(total(h, 'u', 'baptism', '2021'), [12, true]);
  assert.match(h.issues[0].text, /no parent before 2023/);
});
test('a yearly row does not invent moves between unions', () => {
  const h = buildHistory([file('a', 1, B, ['2025', 'A', 'New', 40], ['2025 Q1', 'A', 'Old', 10], ['2025 Q3', 'A', 'New', 10])]);
  assert.deepEqual(h.moves.map(m => [m.period, m.from, m.to]), [['2025 Q3', 'old', 'new']]);
});
test('a hidden count cannot be worked out from the rest of the view', () => {
  const view = (...counts) => breakdown(buildHistory([file('a', 1, B, ...counts.map((n, i) => ['2026 Q1', 'F' + i, 'U', n]))]), 'u', 'baptism', '2026 Q1').rows.map(row => row.value);
  assert.deepEqual(view(1, 1, 40), [null, null, null]);
  assert.deepEqual(view(4, 20, 20, 45), [null, null, null, 45]);
  assert.deepEqual(view(3, 20, 40), [null, null, 40]);
  const h = buildHistory([file('a', 1, M, ['2026 Q1', 'A', 'U', 3], ['2026 Q1', 'B', 'U', 200], ['2026 Q1', 'C', 'U', 300], ['2026 Q2', 'B', 'U', 205], ['2026 Q2', 'C', 'U', 300])]);
  assert.deepEqual(breakdown(h, 'u', 'membership', '2026 Q2').rows.map(row => row.value), [null, null, 300]);
});
test('gaps deeper down and totals that disagree are said plainly', () => {
  const h = buildHistory([file('a', 1, ['Period', 'Organization', 'Parent', 'Baptisms'], ...['F', 'G'].flatMap(f => [1, 2, 3].map(n => ['2026 Q1', f + n, f, 10])), ['2026 Q1', 'F', 'U', null], ['2026 Q1', 'G', 'U', null], ['2026 Q2', 'F1', 'F', 10], ...[1, 2, 3].map(n => ['2026 Q2', 'G' + n, 'G', 10]))]);
  assert.equal(valueOf(h, 'u', 'baptism', '2026 Q2').note, '1 of 2 complete');
  assert.equal(reporting(h, 'u', '2026 Q2').find(x => x.name === 'F').state, 'partly');
  const own = buildHistory([file('a', 1, B, ['2026 Q1', 'U', null, 50], ['2026 Q1', 'A', 'U', 20], ['2026 Q1', 'B', 'U', 25])]);
  assert.equal(breakdown(own, 'u', 'baptism', '2026 Q1').adds, 45);
  const old = buildHistory([file('a', 1, B, ['1926-07', 'A', 'U', 5], ['2026-07', 'A', 'U', 6])]);
  assert.equal(periods(old, 'month').at(-1), '2026-07');
});
test('bands hold the last figure of a late report, and stop when an organization leaves', () => {
  const h = buildHistory([file('a', 1, HEAD, ['2025 Q1', 'A', 'U', 100, 10], ['2025 Q1', 'B', 'U', 300, 30], ['2025 Q2', 'B', 'U', 310, 30], ['2026 Q3', 'B', 'U', 320, 30], ['2026 Q3', 'C', 'U', 900, 90])]);
  const list = periods(h, 'quarter'), { bands } = bandsOf(h, 'u', 'membership', list);
  assert.deepEqual(bands.map(band => band.id), ['c', 'b', 'a'], 'largest now comes first');
  assert.deepEqual(bands[2].cells.map(cell => cell && [cell.kind, cell.value]), [['in', 100], ['held', 100], ['held', 100], ['held', 100], ['held', 100], null, null], 'held for one year, then gone');
  assert.deepEqual(bands[0].cells.slice(0, -1), Array(6).fill(null));
  assert.deepEqual(bands.map(band => band.color), bandsOf(h, 'u', 'baptism', list).bands.map(band => band.color), 'a color stays with its organization');
});
test('bands never carry a hidden count, not even as a size', () => {
  const h = buildHistory([file('a', 1, HEAD, ['2025 Q1', 'A', 'U', 100, 40], ['2025 Q1', 'B', 'U', 300, 3], ['2025 Q1', 'C', 'U', 300, 20], ['2025 Q2', 'A', 'U', 100, 41], ['2025 Q2', 'C', 'U', 300, 20])]);
  const list = periods(h, 'quarter'), { bands } = bandsOf(h, 'u', 'baptism', list), cells = id => bands.find(band => band.id === id).cells;
  assert.deepEqual(cells('b')[0], { kind: 'hidden' });
  assert.deepEqual(cells('b')[1], { kind: 'held', value: 0 }, 'a late report after a hidden figure is named, but not drawn at that figure');
  for (const [i, p] of list.entries()) for (const row of breakdown(h, 'u', 'baptism', p).rows) if (row.hidden) assert.equal(cells(row.id)[i].value, undefined);
  const few = bandsOf(h, 'u', 'baptism', list, 1).bands;
  assert.deepEqual([few[1].name, few[1].cells], ['2 others', [null, { kind: 'in', value: 20 }]], 'hidden counts are left out of the rest too');
});
test('an organization that reports only for itself is one band', () => {
  const h = buildHistory([file('a', 1, HEAD, ['2025 Q1', 'A', 'U', 100, 2], ['2025 Q2', 'A', 'U', 104, 20])]), list = periods(h, 'quarter');
  assert.deepEqual(bandsOf(h, 'a', 'membership', list).bands.map(band => [band.name, band.cells.map(cell => cell.value)]), [['A', [100, 104]]]);
  assert.deepEqual(bandsOf(h, 'a', 'baptism', list).bands[0].cells[0], { kind: 'hidden' });
});
const FORM = ['Period', 'Organization', 'Parent', 'Membership', 'Baptisms', 'Professions of faith', 'Transfers in', 'Transfers out', 'Deaths', 'Dropped', 'Missing'];
test('a year of change goes from one count to the next, and names what is not explained', () => {
  const year = (last, ...more) => buildHistory([file('a', 1, FORM, ['2025 Q4', 'A', 'U', 1000, 9, 9, 9, 9, 9, 9, 9], ['2026 Q1', 'A', 'U', 1012, 20, 6, 8, 7, 5, 5, 5], ['2026 Q2', 'A', 'U', 1024, 20, 6, 8, 7, 5, 5, 5], ['2026 Q3', 'A', 'U', 1036, 20, 6, 8, 7, 5, 5, 5], ['2026 Q4', 'A', 'U', last, 20, 6, 8, 7, 5, 5, 5], ...more)]);
  const { opening, closing, net, totals, gap, full, absent } = changeOf(year(1048), 'u', '2026 Q4');
  assert.deepEqual({ opening, closing, net, totals, gap, full, absent }, { opening: 1000, closing: 1048, net: 48, totals: [136, 88], gap: 0, full: true, absent: [] });
  const h = year(1041), change = changeOf(h, 'u', '2026 Q4');
  assert.equal(change.gap, -7);
  assert.deepEqual(gapsIn(h, 'u', change).map(x => [x.id, x.period, x.gap]), [['a', '2026 Q4', -7]]);
  assert.deepEqual(changeTable(h, 'u', change).rows.at(-2), ['Not explained', 'Difference', -7]);
  assert.equal(changeTable(h, 'u', change).rows.slice(0, -1).reduce((total, row) => total + row[2], 0), change.closing);
});
test('a change is not told between counts of different fields, and never treats an empty cell as zero', () => {
  const rows = [['2025', 'A', 'U', 1000, 10], ['2026', 'A', 'U', 1050, 60]];
  assert.equal(changeOf(buildHistory([file('a', 1, HEAD, ...rows)]), 'u', '2026').gap, -10);
  assert.equal(changeOf(buildHistory([file('a', 1, HEAD, ...rows, ['2025', 'B', 'V', 500, 9], ['2026', 'B', 'U', 510, 10])]), 'u', '2026'), null, 'B moved here in between');
  const h = buildHistory([file('a', 1, HEAD, ['2025', 'A', 'U', 1000, 10], ['2025', 'B', 'U', 500, 10], ['2026', 'A', 'U', 1050, 60], ['2026', 'B', 'U', 520, null])]), change = changeOf(h, 'u', '2026');
  assert.deepEqual([change.full, change.gap], [false, null]);
  assert.ok(change.absent.includes('Deaths'), 'what nobody reports is named');
  assert.equal(changeOf(buildHistory([file('a', 1, HEAD, ['2025', 'A', 'U', 1000, null], ['2026', 'A', 'U', 1050, null])]), 'u', '2026'), null);
});
test('a hidden count cannot be worked out from the change', () => {
  const h = buildHistory([file('a', 1, FORM, ['2025', 'A', 'U', 1000, 9, 9, 9, 9, 9, 9, 9], ['2026', 'A', 'U', 1041, 60, 8, 7, 12, 14, 6, 2])]), change = changeOf(h, 'u', '2026');
  assert.deepEqual([...change.added, ...change.subtracted].filter(x => x.value === null).map(x => x.label), ['Dropped', 'Missing']);
  assert.equal(change.gap, null);
  assert.deepEqual(change.totals, [75, 26]);
  assert.ok(!JSON.stringify(changeTable(h, 'u', change)).includes('-2'));
  // One small quarter is hidden on the board, so the year may not give it away.
  const quarters = buildHistory([file('a', 1, HEAD, ['2025 Q4', 'A', 'U', 1000, 9], ...[20, 30, 3, 40].map((n, i) => ['2026 Q' + (i + 1), 'A', 'U', 1000, n]))]);
  assert.equal(changeOf(quarters, 'u', '2026 Q4').added[0].value, null);
});
test('removals are not counted twice when dropped and missing are given too', () => {
  const h = buildHistory([file('a', 1, ['Period', 'Organization', 'Membership', 'Membership removals', 'Dropped', 'Missing'], ['2025', 'A', 1000, 20, 10, 10], ['2026', 'A', 980, 20, 10, 10])]);
  assert.deepEqual([changeOf(h, 'a', '2026').totals, changeOf(h, 'a', '2026').gap], [[0, 20], 0]);
});
test('the sample shows a correction that no longer fits the membership', () => {
  const h = buildHistory(sampleFiles()), id = 'coastal_union_mission', change = latestChange(h, id, periods(h, 'quarter'));
  assert.deepEqual([change.from, change.to, change.full, change.absent], ['2025 Q3', '2026 Q2', true, []]);
  assert.deepEqual(gapsIn(h, id, change).map(x => [x.name, x.period, x.gap]), [['East Conference', '2026 Q1', 11]]);
});

test('an amended or suspended report does not close an organization', () => {
  const S = ['Period', 'Organization', 'Parent', 'Status', 'Baptisms'];
  for (const [word, complete] of [['Amended', false], ['Suspended', false], ['Ended', true], ['Closed in May', true]]) {
    const h = buildHistory([file('a', 1, S, ['2026 Q2', 'North', 'Union', word, 5], ['2026 Q2', 'East', 'Union', '', 50], ['2026 Q3', 'East', 'Union', '', 60])]);
    assert.equal(valueOf(h, 'union', 'baptism', '2026 Q3').complete, complete, word);
  }
});

test('a dash is not a code, a parent or an organization', () => {
  const h = buildHistory([file('a', 1, ['Period', 'Organization', 'Code', 'Parent', 'Baptisms'], ['2026 Q3', 'North', '-', 'Union', 70], ['2026 Q3', 'East', '-', 'Union', 70], ['2026 Q3', 'West', '-', 'Union', 80], ['2026 Q3', 'Union', '-', '-', null])]);
  assert.equal(valueOf(h, 'union', 'baptism', '2026 Q3').value, 220);
  assert.deepEqual(topOrgs(h), ['union']);
});

test('the year and the quarter or month may stand in columns of their own', () => {
  const read = (heads, ...cells) => [...buildHistory([file('a', 1, [...heads, 'Organization', 'Baptisms'], [...cells, 'North', 120])]).orgs.get('north')?.figures.get('baptism').keys() ?? []].join();
  for (const part of ['Q3', 3, '3', 'q3', 'Quarter 3', '2026 Q3']) assert.equal(read(['Year', 'Quarter'], 2026, part), '2026 Q3', part);
  assert.equal(read(['Quarter', 'Year'], 'Q3', '2026'), '2026 Q3');
  for (const part of ['July', 'Jul', 7, '7', '07', '2026-07']) assert.equal(read(['Year', 'Month'], 2026, part), '2026-07', part);
  assert.equal(read(['Year'], 2026), '2026');
  assert.equal(read(['Year', 'Quarter'], 2026, null), '2026');
  assert.equal(read(['Quarter'], '2026 Q3'), '2026 Q3');
  const odd = buildHistory([file('a', 1, ['Year', 'Quarter', 'Organization', 'Baptisms'], [2026, 'Q7', 'North', 120])]);
  assert.match(odd.issues[0].text, /write the period/);
});

test('a report date that does not exist is pointed out and the time of the file is used', () => {
  for (const day of ['2026-13-06', '2026-02-31']) {
    const h = buildHistory([file('old', 1, [...HEAD, 'Reported'], ['2026 Q1', 'A', 'U', 900, 100, null]), file('new', 2, [...HEAD, 'Reported'], ['2026 Q1', 'A', 'U', 900, 110, day])]);
    assert.equal(valueOf(h, 'a', 'baptism', '2026 Q1').value, 110);
    assert.match(h.issues[0].text, /is not used as a report date/);
  }
});

test('the column called Organization is used even after one called Name', () => {
  const h = buildHistory([file('a', 1, ['Name', 'Period', 'Organization', 'Baptisms'], ['Secretary', '2026 Q1', 'North', 12])]);
  assert.deepEqual([...h.orgs.keys()], ['north']);
});

test('only the two known kinds of measure are accepted', () => {
  const h = buildHistory([file('m', 1, ['Measure', 'Kind', 'Meaning'], ['Tithe', 'constructor', ''])]);
  assert.match(h.issues[0].text, /must be/);
  assert.equal(Object.hasOwn(h.measures, 'tithe'), false);
});

test('corrected figures never tell a small count that was there before', () => {
  const rows = north => [['2026 Q1', 'North', 'Union', 900, north], ['2026 Q1', 'East', 'Union', 900, 20], ['2026 Q1', 'West', 'Union', 900, 77], ['2026 Q1', 'Union', null, 2700, north + 97]];
  const of = (before, after) => correctionsOf(buildHistory([file('old', 1, HEAD, ...rows(before)), file('new', 2, HEAD, ...rows(after))]), 'union').map(c => [c.org, c.was, c.now]);
  assert.deepEqual(of(3, 10), [['north', null, 10], ['union', null, 107]]);
  assert.deepEqual(of(8, 10), [['north', 8, 10], ['union', 105, 107]]);
});

test('the headings of the Annual Statistical Report are read, and corrected records are not people who joined or left', () => {
  const columns = ['Period', 'Conference or Mission', 'Churches', 'Companies', 'Church Attendance Average', 'Church Membership at Beginning of Year', 'Baptisms', 'Former Members’ Baptisms', 'Professions of Faith', 'Letters Received', 'Adjustments',
    'Letters Granted', 'Deaths', 'Dropped', 'Missing', 'Adjustments', 'Church Membership at End of Year', 'Sabbath School Attendance Average'];
  const report = makeTable('Report', [columns, ['2025', 'North', 12, 3, 900, 1900, 100, '. . .', 10, 20, '. . .', 10, 10, 5, 5, '...', 2000, 700], ['2026', 'North', 12, 3, 950, 2000, 120, 8, 14, 30, 400, 25, 20, 30, 35, 350, 2112, 720]]);
  const h = buildHistory([{ name: 'report.xlsx', when: 1, tables: [report] }]), change = changeOf(h, 'north', '2026');
  assert.deepEqual(h.issues, []);
  assert.equal(change.gap, 0);
  assert.deepEqual([change.added.at(-1).value, change.subtracted.at(-1).value], [400, 350]);
  assert.deepEqual([valueOf(h, 'north', 'church_attendance', '2026').value, valueOf(h, 'north', 'sabbath_school_attendance', '2026').value], [950, 720]);
  assert.equal(valueOf(h, 'north', 'adjustment_added', '2025'), null);
  // A CSV keeps the two equal headings, an Excel file gets “Adjustments 2”.
  assert.equal(changeOf(buildHistory([{ name: 'report.csv', when: 1, tables: [{ name: 'Report', columns, rows: report.rows }] }]), 'north', '2026').gap, 0);
  // One column named Adjustments could be either, so it is not guessed.
  assert.match(buildHistory([{ name: 'a.csv', when: 1, tables: [makeTable('A', [['Period', 'Organization', 'Adjustments'], ['2026', 'North', 5]])] }]).issues[0].text, /Not read: Adjustments/);
});

test('the sentence under a live picture says only what complete and open figures say', () => {
  const list = ['2025 Q1', '2025 Q2', '2025 Q3', '2025 Q4', '2026 Q1'], rows = (a, b) => list.flatMap((p, i) => [[p, 'A', 'U', a[i][0], a[i][1]], ...(b[i] ? [[p, 'B', 'U', b[i][0], b[i][1]]] : [])]);
  const say = (a, b) => { const h = buildHistory([file('a', 1, HEAD, ...rows(a, b))]), u = topOrgs(h)[0]; return ['membership', 'baptism'].flatMap(m => [inWords(h, u, m, list), togetherInWords(h, u, m, list)]); };
  const a = [[100, 10], [110, 30], [120, 12], [130, 14], [140, 20]], b = [[200, 20], [210, 25], [220, 22], [230, 24], [190, 40]];
  assert.deepEqual(say(a, b), ['330 in 2026 Q1, 30 more than 2025 Q1.', '1 of 2 had more in 2026 Q1 than in 2025 Q1.', '60 in 2026 Q1, 30 more than 2025 Q1. That is the highest here.', 'All 2 had more in 2026 Q1 than in 2025 Q1.']);
  // The last report of B is not in: the sentence keeps to the time before, and does not call an open race.
  const open = say(a, [...b.slice(0, 4), null]);
  assert.match(open[0], /^360 in 2025 Q4/); assert.match(open[2], /^38 in 2025 Q4.* The highest was 55 in 2025 Q2\.$/);
  // A count of 1 to 4 is hidden, and so is its neighbor that would give it away. The sentence stops before it and calls nothing the highest.
  const h = buildHistory([file('a', 1, HEAD, ...rows(a.map(([m, n], i) => [m, i === 4 ? 3 : n]), b))]);
  assert.deepEqual(['a', 'b'].map(id => inWords(h, id, 'baptism', list)), ['14 in 2025 Q4.', '24 in 2025 Q4.']);
  assert.equal(togetherInWords(h, 'u', 'baptism', list), '');
  assert.equal(inWords(buildHistory([file('a', 1, HEAD, ['2025 Q1', 'A', 'U', 100, 10])]), 'a', 'baptism', []), '');
});
