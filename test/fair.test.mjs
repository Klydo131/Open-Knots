import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fairly } from '../web/usual.mjs';
import { buildHistory, fairOf, fairTable, fairTimes, sampleFiles, shown } from '../web/history.mjs';
import { fairOfData } from '../web/layouts.mjs';
import { proof } from '../web/proof.mjs';
import { renew } from '../web/renew.mjs';
import { makeTable } from '../web/table.mjs';
import { LOOKS, chartData, dataItem, textItem } from '../web/project.mjs';

const rows = (...list) => list.map(([size, value]) => ({ size, value })), verdicts = list => fairly(list).map(x => x.verdict);
test('a large place is not better because it is large, and a small one not because of one family', () => {
  assert.deepEqual(verdicts(rows([10000, 100], [5000, 51], [1000, 9], [100, 3])), ['fits', 'fits', 'fits', 'fits']);
  const [big, , , small] = fairly(rows([10000, 100], [5000, 51], [1000, 9], [100, 3]));
  assert.ok(small.high / small.expected > big.high / big.expected, 'the smaller the place, the more room');
});
test('a place that is really different is seen, on both sides', () => {
  assert.deepEqual(verdicts(rows([10000, 100], [9000, 270], [8000, 80], [7000, 72], [6000, 59])), ['fits', 'more', 'fits', 'fits', 'fits']);
  assert.deepEqual(verdicts(rows([10000, 300], [9000, 40], [8000, 240], [7000, 212], [6000, 179])), ['fits', 'fewer', 'fits', 'fits', 'fits']);
});
test('no answer without four places, members and figures', () => {
  for (const list of [rows([10, 1], [10, 1], [10, 1]), rows([10, 1], [10, 1], [10, 1], [0, 1]), rows([10, 0], [10, 0], [10, 0], [10, 0]), rows([10, 1], [10, 1], [10, 1], [10, null])]) assert.equal(fairly(list), null);
});
const file = (name, list) => ({ name, modified: 1, tables: [makeTable(name, [['Period', 'Organization', 'Parent', 'Membership', 'Baptisms', 'Tithes'], ...list])] });
const union = change => buildHistory([file('a.csv', [['A', 9000, 90], ['B', 8000, 82], ['C', 7000, 69], ['D', 6000, 61], ['E', 500, 6]].map(([name, size, value]) => ['2026 Q3', name, 'Union', size, change?.[name] ?? value, 5000]))]);
test('the board uses only what everyone may see, and only counts of people', () => {
  const h = union(), id = 'union', fair = fairOf(h, id, 'baptism', '2026 Q3');
  assert.deepEqual(fair.rows.map(x => x.name), ['A', 'B', 'C', 'D', 'E']);
  assert.equal(fairOf(h, id, 'tithes', '2026 Q3'), null); assert.equal(fairOf(h, id, 'membership', '2026 Q3'), null);
  assert.deepEqual(fairTable(h, id, fair).rows[0].slice(0, 4), ['A', 9000, 90, 10]);
  const secret = union({ E: 3 }), kept = fairOf(secret, id, 'baptism', '2026 Q3');
  assert.equal(shown(secret, 'e', 'baptism', '2026 Q3').hidden, true);
  assert.ok(!kept || !kept.rows.some(x => x.name === 'E') && kept.left.includes('E'));
  // What is expected of the others is the same whether the hidden count is 1 or 4, so it gives nothing away.
  assert.deepEqual(fairOf(union({ E: 1 }), id, 'baptism', '2026 Q3'), fairOf(union({ E: 4 }), id, 'baptism', '2026 Q3'));
});
// Four years of small churches. Each quarter has a few baptisms, so only whole years say something.
const small = (change = () => undefined) => buildHistory([file('s.csv', [['Bukal', 160], ['Silangan', 140], ['Burol', 130], ['Batis', 120], ['Look', 110]].flatMap(([name, size], i) => Array.from({ length: 15 }, (_, q) => [`${2023 + (q >> 2)} Q${q % 4 + 1}`, name, 'Field', size, change(name, q) === undefined ? 5 + (i + q) % 3 : change(name, q), 1])))]);
test('small churches are compared over whole years', () => {
  const { times, best } = fairTimes(small(), 'field', 'baptism', '2026 Q3');
  assert.deepEqual(times.map(x => x.when), ['2026 Q3', '2025', '2023 to 2025']);
  assert.equal(times[0].few, true); assert.equal(best.when, '2025', 'the shortest time with enough in it');
  assert.equal(times[1].rows[0].value, 25); assert.equal(times[2].rows[0].size, 160, 'members are not added up over the years');
  assert.equal(fairTable(small(), 'field', times[2]).rows[0][3], Math.round(times[2].rows[0].value / 160 / 3 * 10000) / 10, 'for one year');
  assert.deepEqual(fairTimes(small(), 'field', 'baptism', '2025').times.map(x => x.when), ['2025', '2023 to 2025']);
  assert.deepEqual(fairTimes(small(), 'field', 'baptism', '2023 Q1').times.map(x => x.when), ['2023 Q1', '2023']);
});
test('a year never gives a hidden quarter away', () => {
  const h = n => small((name, q) => name === 'Look' && q === 9 ? n : undefined), said = n => { const all = h(n); return ['2025 Q2', '2025 Q3', '2025 Q4', '2026 Q3'].flatMap(p => fairTimes(all, 'field', 'baptism', p).times); };
  assert.equal(shown(h(2), 'look', 'baptism', '2025 Q2').hidden, true);
  for (const fair of said(2)) for (const row of fair.rows) if (row.name === 'Look' && fair.years) {
    // When the year is shown, at least two of its quarters are not, so the hidden one cannot be worked out.
    assert.ok(['2025 Q1', '2025 Q2', '2025 Q3', '2025 Q4'].filter(p => shown(h(2), 'look', 'baptism', p).hidden).length > 1);
  }
  const late = small((name, q) => name === 'Look' && q === 11 ? null : undefined);
  assert.ok(fairTimes(late, 'field', 'baptism', '2026 Q3').times.find(x => x.years === 1).left.includes('Look'), 'an unfinished year waits');
});
test('no range is shown when it would say nothing', () => {
  assert.equal(fairly(rows([900, 6], [800, 90], [700, 0], [600, 40])), null, 'too different');
  assert.equal(fairly(rows([60, 0], [50, 1], [40, 0], [30, 1])), null, 'too small');
});
test('the sample shows it', () => {
  const h = buildHistory(sampleFiles(true));
  assert.equal(fairOf(h, 'coastal_union_mission', 'baptism', '2026 Q3').rows.length, 4);
});
const slides = (text, list = [['Bukal', 9000, 90], ['Silangan', 8000, 82], ['Burol', 7000, 69], ['Batis', 6000, 61]], columns = ['Organization', 'Membership', 'Baptisms']) => {
  const table = makeTable('Fields', [columns, ...list]), chart = { ...dataItem('chart', table), kind: 'bar', values: [columns[2]] };
  return { version: 3, name: 'T', theme: Object.keys(LOOKS)[0], transition: 'none', tables: [table], slides: [{ id: 'a', name: '', notes: '', items: [textItem('Headline', { text }), chart] }] };
}, asked = project => proof(project).filter(x => x.kind === 'size');
test('Check slides asks about a leader who is only large', () => {
  const found = asked(slides('Bukal is highest in Baptisms with 90'));
  assert.equal(found.length, 1); assert.equal(found[0].fix.text, 'Baptisms in Bukal: 90, as expected for 9,000 members');
  assert.equal(proof(slides(found[0].fix.text)).filter(x => x.level !== 'better').length, 0, 'its own sentence passes');
  assert.equal(asked(slides(found[0].fix.text)).length, 0);
  assert.equal(asked(slides('Bukal is highest in Baptisms with 400', [['Bukal', 9000, 400], ['Silangan', 8000, 82], ['Burol', 7000, 69], ['Batis', 6000, 61]])).length, 0, 'a real difference is left alone');
  assert.equal(asked(slides('Bukal is highest in Budget with 90', undefined, ['Organization', 'Membership', 'Budget'])).length, 0, 'a column this app does not know');
  assert.equal(asked(slides('Four fields reported')).length, 0);
});
test('totals and periods are not places', () => {
  const data = p => chartData(p, p.slides[0].items[1]);
  assert.ok(fairOfData(data(slides(''))));
  assert.equal(fairOfData(data(slides('', [['Bukal', 9000, 90], ['Silangan', 8000, 82], ['Burol', 7000, 69], ['Total', 24000, 241]]))), null);
  assert.equal(fairOfData(data(slides('', [['2025 Q1', 9000, 90], ['2025 Q2', 8000, 82], ['2025 Q3', 7000, 69], ['2025 Q4', 6000, 61]]))), null);
});
test('new figures bring a new sentence', () => {
  const before = slides('Baptisms in Bukal: 90, as expected for 9,000 members'), after = { ...before, tables: slides('', [['Bukal', 9100, 410], ['Silangan', 8000, 82], ['Burol', 7000, 69], ['Batis', 6000, 61]]).tables };
  assert.ok(renew(before, after, 'Fields').changes.some(x => x.after === 'Baptisms in Bukal: 410, more than expected for 9,100 members'));
});
