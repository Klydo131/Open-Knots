import test from 'node:test';
import assert from 'node:assert/strict';
import { churchTable, findings, fullName, givingTable, moved, newBook, openBook, plansToSend, remittance, sampleBook } from '../web/flock.mjs';
import { churchDeck, territoryDeck } from '../web/layouts.mjs';
import { markSample, merge, openTowns, reachedIn, readTowns, sampleTowns, stateOf, summary, townTable, within } from '../web/reach.mjs';
import { churchSaid, plansOf } from '../web/decide.mjs';
import { PLACES } from '../web/places.mjs';
import { buildHistory, recordsOf, reporting, shift, totalsTable, valueOf } from '../web/history.mjs';
import { makeTable, parseDelimited, toCsv } from '../web/table.mjs';

const P = '2026 Q3', words = deck => JSON.stringify([deck.tables, deck.slides]), file = (name, table) => ({ name, when: 1, tables: [table] });

test('a church sees what its figures prove, and an empty box is never a zero', () => {
  const book = { ...newBook(), quarters: { [P]: { members: 100, acms: 90, often: 50, unknown: 10, reclaim: 5, pairs: 2, homes: 2, attendance: 60 } } }, said = findings(book, P).map(x => x.title + ' ' + x.text).join('\n');
  for (const part of [/15 people to look for .* 4 months/, /10 members are not in ACMS yet/, /35 members are in no group yet/, /every 100 names in the book, 60 people/]) assert.match(said, part);
  assert.doesNotMatch(said, /tithe|visitor. came/);
  assert.deepEqual(findings(newBook(), P), []);
  assert.deepEqual(churchTable({ ...book, church: 'Hope' }).columns, ['Period', 'Organization', 'Level', 'Parent', 'Membership', 'Names in ACMS', 'Church attendance']);
});
test('care groups and visits stay at the church, plans too unless they are ticked, and the whole church never sees giving or records', () => {
  const book = sampleBook(P), sent = toCsv(churchTable(book)), open = words(churchDeck(book, P, 'plain', true)), board = words(churchDeck(book, P, 'plain', false));
  assert.doesNotMatch(sent, /often|find|win back|Elders|pairs/i);
  assert.doesNotMatch(open, /ACMS|tithe|offering|Still to find|not with us|Elders/i);
  assert.match(board, /41 people are not with us/);
  assert.equal(fullName({ church: 'Hope ', town: 'San Jose, Batangas' }), 'Hope, San Jose, Batangas');
});
test('a remittance is added in centavos, and receipts and the deposit are checked', () => {
  const line = (date, from, to, tithe, offering) => ({ date, from, to, tithe, offering, budget: null, other: null });
  const r = remittance('2026-07', { deposit: 1, lines: [line('2026-07-04', 1, 5, .1, .2), line('2026-07-11', 5, 6, .7, null), line('2026-08-01', 9, 9, 0, null), line('', null, null, 1, null)] });
  assert.equal(r.total, 2);
  const said = r.faults.join('\n');
  for (const part of [/Receipt 5 is in two lines/, /Receipts 7 to 8 are not in any line/, /Line 3: the date is not in this month/, /Line 3: there is no amount/, /Line 4: write the date/, /Line 4: write the receipt/, /deposit slip is 1 less/]) assert.match(said, part);
  assert.deepEqual(remittance('2026-07', { deposit: 1, lines: [line('2026-07-04', 1, 2, .7, .3)] }).faults, []);
});
test('a saved church file is read back whole, and a strange one brings nothing in', () => {
  const book = sampleBook(P);
  assert.deepEqual(openBook(JSON.stringify(book)), book);
  assert.throws(() => openBook('{}'), /not a saved/);
  const odd = openBook(JSON.stringify({ ...book, evil: 1, quarters: { [P]: { members: -4, acms: 2.5, name: 'x', often: 3 }, 'x Q': { members: 1 } }, months: { '2026-07': { lines: [{ date: '<b>', tithe: 'x' }], deposit: null } } }));
  assert.deepEqual([odd.quarters, odd.evil, odd.months['2026-07'].lines[0].tithe], [{ [P]: { often: 3 } }, undefined, null]);
});
test('the figures travel from a church to its mission to the union, and a missing church makes the total a draft', () => {
  const church = (name, q) => ({ ...newBook(), church: name, parent: 'North Mission', quarters: { [P]: q }, months: { '2026-07': { deposit: null, lines: [{ date: '2026-07-04', from: 1, to: 2, tithe: 10.5, offering: 4, budget: null, other: null }] } } });
  const [a, b] = [church('Hope', { members: 100, acms: 90, attendance: 60 }), church('Grace', { members: 50, acms: 50 })], mission = buildHistory([file('a.csv', churchTable(a)), file('b.csv', churchTable(b)), file('m.csv', givingTable(a))]);
  assert.equal(valueOf(mission, 'north_mission', 'membership', P).value, 150);
  assert.deepEqual(reporting(mission, 'north_mission', '2026-07').map(x => [x.name, x.state]).sort(), [['Grace', 'waiting'], ['Hope', 'reported']]);
  assert.deepEqual(reporting(mission, 'north_mission', '2026-07', 'membership').map(x => x.state), ['waiting', 'waiting'], 'money sent is not membership sent');
  const up = totalsTable(mission, 'north_mission', 'quarter', 'Big Union'), text = toCsv(up);
  assert.doesNotMatch(text, /Hope|Grace/);
  assert.deepEqual(up.rows.map(row => row[4]), ['Final', 'Draft']);
  const union = buildHistory([file('up.csv', up)]);
  assert.equal(valueOf(union, 'big_union', 'membership', P).value, 150);
  assert.equal(recordsOf(union, 'big_union', [P]).now.gap, 10);
});
test('the official form of a union is read with its own headings', () => {
  const h = buildHistory([file('f.csv', makeTable('F', [['Year', 'Quarter', 'Misson/Conference', 'Number of Tithe Returners', 'Tithes', 'Liquidity', 'Bible studies', 'Remarks'], [2026, '3rd', 'North', 40, 10.25, 1.2, 7, 'ok']]))]);
  assert.equal(valueOf(h, 'north', 'tithe_returners', P).value, 40);
  assert.equal(valueOf(h, 'north', 'tithes', P).value, 10.25);
  assert.deepEqual(h.ask, ['Bible studies']);
  assert.match(h.issues.map(i => i.text).join('\n'), /Liquidity[^]*cannot be added up[^]*Remarks[^]*does not hold figures/);
});
test('the pace of the last year says how long the ACMS difference takes to close', () => {
  const h = buildHistory([file('g.csv', makeTable('G', [['Period', 'Organization', 'Membership', 'ACMS membership'], ['2026 Q1', 'N', 100, 60], ['2026 Q2', 'N', 100, 80]]))]);
  assert.equal(recordsOf(h, 'n', ['2026 Q1', '2026 Q2']).left, 1);
  assert.equal(recordsOf(buildHistory([file('g.csv', makeTable('G', [['Period', 'Organization', 'Membership'], ['2026 Q1', 'N', 100]]))]), 'n', ['2026 Q1']), null);
});
test('the places agree with the census', () => {
  const people = (...names) => PLACES.filter(p => names.includes(p.province)).reduce((n, p) => n + p.people, 0);
  assert.equal(PLACES.length, 298); assert.equal(new Set(PLACES.map(p => p.code)).size, 298); assert.equal(new Set(PLACES.map(p => p.name + p.province)).size, 298);
  // Published by the Philippine Statistics Authority for 1 July 2024.
  assert.equal(people('Albay', 'Camarines Norte', 'Camarines Sur', 'Catanduanes', 'Masbate', 'Sorsogon'), 6064426); assert.equal(people('Batangas'), 2994795); assert.equal(people('Marinduque'), 226522);
  for (const p of PLACES) assert.equal(new Set(p.barangays).size, p.barangays.length, p.name);
});
test('a town without an answer is never counted as empty', () => {
  const list = within('Cavite Mission'), towns = { [list[0].code]: { none: true }, [list[1].code]: { groups: 1 }, [list[2].code]: { churches: 0 } }, sum = summary(towns, list);
  assert.deepEqual(sum.count, { church: 0, group: 1, none: 1, unsaid: list.length - 2 });
  assert.equal(sum.people.none, list[0].people);
  assert.match(words(territoryDeck('Cavite', sum, 'plain', { w: 9, h: 9 })), /have not answered yet, so this is not the whole picture/);
  assert.match(words(territoryDeck('Cavite (sample, made up)', sum, 'plain', { w: 9, h: 9 })), /MADE-UP DATA/);
});
test('territory files are put together the same way in any order, without barangay names unless asked', () => {
  const read = csv => readTowns(makeTable('T', parseDelimited(csv))), one = read('Town,Province,Churches,Barangay names\nSan Jose,Batangas,1,Aguila; Anus'), two = read('Town code,Churches,Barangay names\n401022000,2,Aguila\n'), three = read('Municipality,Churches\nSan Jose,1\nNowhere,1\nLipa,3');
  assert.equal(one.faults.length, 0); assert.equal(three.faults.length, 2); assert.equal(Object.keys(three.towns).length, 1);
  assert.equal(Object.keys(two.towns).length, 1);
  const san = Object.keys(one.towns)[0], a = merge(one.towns, { [san]: { churches: 2, places: ['Aguila'] } }), b = merge({ [san]: { churches: 2, places: ['Aguila'] } }, one.towns);
  assert.deepEqual(a, b); assert.deepEqual(a.differ, ['San Jose']); assert.equal(a.towns[san].churches, 2); assert.equal(reachedIn(a.towns[san]), 2);
  const plain = toCsv(townTable(a.towns, PLACES)), back = readTowns(makeTable('T', parseDelimited(plain)));
  assert.doesNotMatch(plain, /Aguila/); assert.equal(reachedIn(back.towns[san]), 2); assert.match(toCsv(townTable(a.towns, PLACES, true)), /Aguila/);
});
test('what was kept on the device is checked again when it is opened', () => {
  const code = PLACES[0].code;
  assert.deepEqual(openTowns({ [code]: { churches: 2, groups: -1, places: ['<img>', PLACES[0].barangays[0]], extra: 1 }, zzz: { churches: 1 } }), { [code]: { churches: 2, places: [PLACES[0].barangays[0]] } });
  assert.deepEqual(openTowns(sampleTowns()), sampleTowns()); assert.equal(stateOf(undefined), 'unsaid');
});

test('the groups are followed from quarter to quarter, and a shorter book is questioned', () => {
  const at = (members, unknown, reclaim) => ({ members, unknown, reclaim }), said = (a, b) => findings({ quarters: { '2026 Q2': a, '2026 Q3': b } }, '2026 Q3').find(f => f.title.startsWith('Since last quarter'));
  assert.match(said(at(200, 20, 10), at(200, 12, 10)).title, /Still to find 20 → 12$/);
  assert.doesNotMatch(said(at(200, 20, 10), at(200, 12, 10)).text, /only taken off/); assert.match(said(at(200, 20, 10), at(190, 12, 10)).text, /only taken off/);
  assert.equal(said(at(200, 20, 10), at(200, 20, 10)), undefined);
});

test('a church that moves keeps its past with the mission it had, and months without a kind send no zero', () => {
  const money = { deposit: null, lines: [{ date: '2026-08-01', from: 1, to: 1, tithe: null, offering: 500, budget: null, other: null }] };
  const book = { ...newBook(), church: 'Hope', town: 'T', parent: 'B Mission', quarters: { '2026 Q2': { members: 5 }, '2026 Q3': { members: 6 }, '2026 Q4': { members: 7 } }, months: { '2026-08': structuredClone(money), '2026-10': structuredClone(money) } };
  moved(book, 'A Mission', '2026 Q4');
  assert.deepEqual(churchTable(book).rows.map(r => r[3]), ['A Mission', 'A Mission', 'B Mission']);
  assert.deepEqual(givingTable(book).rows.map(r => [r[3], r[4], r[5]]), [['A Mission', null, 500], ['B Mission', null, 500]]);
  assert.deepEqual(openBook(JSON.stringify(book)), book);
});
test('a list in place of a date is not taken from a saved file, and lines keep their number', () => {
  const line = { from: 1, to: 1, tithe: 1 }, odd = openBook(JSON.stringify({ ...newBook(), months: { '2026-01': { lines: [{ ...line, date: ['2026-01-03'] }] } } })).months['2026-01'];
  assert.equal(odd.lines[0].date, ''); assert.match(remittance('2026-01', odd).faults[0], /Line 1/);
  assert.match(remittance('2026-01', { deposit: null, lines: [{ date: '', from: null, to: null }, { date: '', ...line }] }).faults[0], /Line 2/);
});
test('slides stop at their own quarter, and the whole church sees no count of 1 to 4', () => {
  const book = { ...newBook(), church: 'Hope', quarters: { '2026 Q1': { attendance: 80 }, '2026 Q2': { attendance: 90, baptism: 1, visitors: 12 }, '2026 Q3': { attendance: 150 }, '2026 Q4': { attendance: 3 } } };
  const deck = churchDeck(book, '2026 Q2', 'plain', true), said = words(deck);
  assert.doesNotMatch(said, /Q3|Q4|Baptized/); assert.match(said, /First visit",12/); assert.match(said, /Someone new belongs/); assert.match(deck.apart, /flock/);
  assert.doesNotMatch(words(churchDeck(book, '2026 Q4', 'plain', true)), /"3"|people worship with us/);
});
test('made-up answers are refused, and zeros in every box mean none', () => {
  const list = within('Cavite Mission'), sample = markSample(townTable(sampleTowns(), list));
  assert.throws(() => readTowns(makeTable('S', parseDelimited(toCsv(sample)))), /made up/);
  assert.equal(stateOf({ churches: 0, companies: 0, groups: 0 }), 'none');
  const half = readTowns(makeTable('T', [['Town code', 'Churches', 'Companies', 'Care groups'], [list[0].code, 0, 0, null]]));
  assert.deepEqual(half.towns, {}); assert.match(half.faults[0], /care groups/);
});
test('totals leave out the years before an organization began, and one month of three is only partly in', () => {
  const rows = [['Period', 'Organization', 'Level', 'Parent', 'Membership'], ['2024 Q4', 'Field', 'Mission', 'Old Union', 50], ['2025 Q1', 'Field', 'Mission', 'New Union', 60], ['2024 Q4', 'Other', 'Mission', 'Old Union', 5]];
  const h = buildHistory([file('a.csv', makeTable('A', rows))]);
  assert.deepEqual(totalsTable(h, 'new_union', 'quarter', 'Division').rows.map(r => [r[0], r[5]]), [['2025 Q1', 60]]);
  const m = buildHistory([file('m.csv', makeTable('M', [['Period', 'Organization', 'Parent', 'Tithes'], ['2026-10', 'Hope', 'North', 5]]))]);
  assert.deepEqual([reporting(m, 'north', '2026 Q4', 'tithes')[0].state, reporting(m, 'north', '2026-10', 'tithes')[0].state], ['partly', 'reported']);
  assert.equal(recordsOf(buildHistory([file('y.csv', makeTable('Y', [['Period', 'Organization', 'Membership', 'ACMS membership'], ...[900, 500, 400, 400].map((gap, i) => [String(2022 + i), 'N', 1000, 1000 - gap])]))]), 'n', ['2022', '2023', '2024', '2025']).left, null);
});
test('a plan is sent only when it is ticked, with the plan before it, and the board gives back the same words', () => {
  const book = { ...sampleBook(P), church: 'Hope', town: 'San Jose, Batangas' }, plans = plansToSend(book, P), before = shift(P, -3);
  assert.deepEqual(plans, [before, P]);
  assert.doesNotMatch(toCsv(churchTable(book)), /Visit every home|Church plan|Partly/);
  book.quarters[P].what = '=Visit "all", twice';
  const sent = toCsv(churchTable(book, plans)); assert.doesNotMatch(sent, /often|win back|pairs/i);
  const h = buildHistory([{ name: 'hope.csv', when: 1, tables: [makeTable('hope', parseDelimited(sent))] }]);
  assert.equal(h.issues.length, 0, JSON.stringify(h.issues));
  const { period, list: [plan] } = plansOf(h, h.plans.values().next().value.org, P);
  assert.equal(period, P); assert.equal(plan.what, '=Visit "all", twice'); assert.equal(plan.who, 'Elders and deaconesses'); assert.equal(plan.done, 'Partly'); assert.equal(plan.before, 'Call everyone we have not seen for a month.');
  assert.equal(churchSaid(h, { org: plan.org, what: plan.before }), 'Partly'); assert.equal(churchSaid(h, { org: plan.org, what: plan.what }), '', 'no answer yet');
  assert.deepEqual(plansToSend({ ...book, quarters: { [P]: { members: 5 } } }, P), []);
});
