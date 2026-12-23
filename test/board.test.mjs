import test from 'node:test';
import assert from 'node:assert/strict';
import { DAY_TEMPLATE, TEMPLATE, buildHistory, periods, stepsIn, tileMeasures, valueOf } from '../web/history.mjs';

test('the board opens with what leaders ask for first, and the open figure is always among them', () => {
  const all = ['transfer_in', 'baptism', 'death', 'dropped', 'missing', 'membership', 'churches'];
  assert.deepEqual(tileMeasures(all, 'baptism'), ['membership', 'baptism', 'churches', 'transfer_in', 'death']);
  assert.deepEqual(tileMeasures(all, 'missing'), ['membership', 'baptism', 'churches', 'transfer_in', 'missing']);
  assert.deepEqual(tileMeasures(['tithes'], 'tithes'), ['tithes']);
});

const from = (columns, ...rows) => buildHistory([{ name: 'a.csv', when: 1, tables: [{ name: 'S', columns, rows }] }]);
test('days, weeks, months, quarters and years come from one count', () => {
  const h = from(['Date', 'Organization', 'Parent', 'Visitors', 'Church attendance'], ['2026-09-26', 'Hope', 'East', 10, 100], ['2026-09-30', 'Hope', 'East', 6, null], ['2026-10-03', 'Hope', 'East', 8, 120]);
  assert.deepEqual(stepsIn(h).toSorted(), ['day', 'month', 'quarter', 'week', 'year']);
  const at = (p, m = 'visitors') => valueOf(h, 'hope', m, p)?.value ?? valueOf(h, 'hope', m, p);
  // The Wednesday belongs to the week, the month and the quarter of its Sabbath, so nothing is counted twice.
  assert.equal(at('2026-10-03w'), 14); assert.equal(at('2026-10'), 14); assert.equal(at('2026-09'), 10); assert.equal(at('2026'), 24);
  assert.equal(at('2026', 'church_attendance'), 110);
});
test('a Period column with month ends is months, and with other dates is days', () => {
  assert.deepEqual(stepsIn(from(['Period', 'Organization', 'Baptisms'], ['2026-07-31', 'Hope', 9], ['2026-08-31', 'Hope', 9])).includes('day'), false);
  assert.ok(stepsIn(from(['Period', 'Organization', 'Baptisms'], ['2026-07-04', 'Hope', 9], ['2026-07-31', 'Hope', 9])).includes('day'));
});
test('a Power BI export is read: a filter note, a split date and names of sums', () => {
  const h = from(['Applied filters: Union is Example', '', '', '', '', ''], ['Year', 'Quarter', 'Month', 'Day', 'Organization', 'Sum of Baptisms'], [2026, 'Qtr 3', 'July', 4, 'Hope', 9], ['Applied filters:\nnone', null, null, null, null, null]);
  assert.deepEqual(h.issues, []); assert.deepEqual(periods(h, 'day'), ['2026-07-04']); assert.equal(h.read[0].rows, 1);
  // Members of three months added together are not members.
  const sums = from(['Period', 'Organization', 'Sum of Membership', 'Average of Church attendance'], ['2026 Q3', 'Hope', 900, 88]);
  assert.match(sums.issues[0].text, /Sum of Membership.*summarize/); assert.deepEqual(sums.read[0].figures, ['Church attendance']);
});
test('one row for each figure becomes one row for each organization, and a figure given twice is not added', () => {
  const h = from(['Period', 'Organization', 'Measure', 'Value'], ['2026 Q3', 'Hope', 'Baptisms', 9], ['2026 Q3', 'Hope', 'Membership', 300], ['Sep 2026', 'Grace', 'Baptisms', 7], ['2026 Q3', 'Hope', 'Baptisms', 12], ['10/3/2026', 'Hope', 'Baptisms', 5]);
  assert.equal(valueOf(h, 'hope', 'membership', '2026 Q3').value ?? valueOf(h, 'hope', 'membership', '2026 Q3'), 300);
  assert.equal(valueOf(h, 'hope', 'baptism', '2026 Q3').value ?? valueOf(h, 'hope', 'baptism', '2026 Q3'), 12);
  assert.ok(h.issues.some(x => x.text.startsWith('Row 6: ')), 'the row number is the one in the file');
});
test('both templates are read without a question', () => {
  for (const t of [TEMPLATE, DAY_TEMPLATE]) { const h = buildHistory([{ name: 'a', when: 1, tables: [t] }]); assert.deepEqual(h.issues, []); assert.equal(h.ask.length, 0); assert.ok(h.facts); }
});
