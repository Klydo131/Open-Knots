import test from 'node:test';
import { readFileSync } from 'node:fs';
import { bench } from '../tools/renew_bench.mjs';
import assert from 'node:assert/strict';
import { changeWords, comesNext, followed, laterColumns, renew, whatChanged, withChange, withWords } from '../web/renew.mjs';
import { makeTable } from '../web/table.mjs';
import { dataItem, replaceTable, textItem } from '../web/project.mjs';

const OLD = [['Church', 'Members', 'Baptisms'], ['Hope', 210, 12], ['Grace', 340, 31], ['Riverside', 150, 9]], NEW = [['Church', 'Members', 'Baptisms'], ['Hope', 260, 44], ['Grace', 352, 28], ['Riverside', 141, 9]];
const TIME = [['Quarter', 'Baptisms'], ['Q1 2026', 40], ['Q2 2026', 52], ['Q3 2026', 61]], LATER = [...TIME, ['Q4 2026', 55]];
function follow(text, old = OLD, next = NEW, more = {}) {
  const o = makeTable('T', old), n = makeTable('T', next), p = { theme: 'Dawn', tables: [o], media: {}, slides: [{ notes: '', items: [textItem('Title', { text }), dataItem('chart', o)], ...more }] };
  const bare = replaceTable(p, 'T', n), found = renew(p, bare, 'T'), done = withWords(bare, found.changes, found.left);
  return { text: done.slides[0].items[0].text, left: found.left.map(x => x.why), check: done.slides[0].check, notes: done.slides[0].notes };
}
const becomes = (text, after, old, next) => assert.deepEqual([follow(text, old, next).text, follow(text, old, next).left], [after, []], text);
const asks = (text, old, next) => { const found = follow(text, old, next); assert.equal(found.text, text); assert.ok(found.left.length, 'nobody was asked: ' + text); };

test('figures in a sentence follow their place, their total and their share', () => {
  becomes('Hope has 210 members.', 'Hope has 260 members.');
  becomes('700 members in all', '753 members in all');
  becomes('Hope baptized 12 people, and Grace 31.', 'Hope baptized 44 people, and Grace 28.');
  becomes('Grace has 48.6% of all members.', 'Grace has 46.7% of all members.');
});
test('the leader gives its place, and the figure goes with it', () => becomes('Grace has the most baptisms, 31.', 'Hope has the most baptisms, 44.'));
test('the latest period moves on, and an earlier one stays', () => {
  becomes('Baptisms: 61 in Q3 2026', 'Baptisms: 55 in Q4 2026', TIME, LATER);
  becomes('In Q1 2026 we baptized 40.', 'In Q1 2026 we baptized 40.', TIME, LATER);
});
test('when the meaning turned, a person is asked and nothing is touched', () => {
  asks('Baptisms rose from 52 to 61 this quarter.', TIME, LATER);
  asks('Grace had more baptisms than Hope.');
  asks('Because of the May meetings, Hope baptized 12.');
});
test('a claim that cannot be proven is never passed over in silence', () => {
  asks('Only one church has more than 30 baptisms: Grace.');
  asks('Members have given 4,120 hours.');
  asks('No church has more than 350 members.');
});
test('plans, verses, dates and telephone numbers stay', () => {
  for (const text of ['Our goal is 500 baptisms.', 'John 3:16', 'Meet us on May 12 at 7:00 PM.', 'Call (02) 8555 0173', 'Thank you for serving with joy.']) becomes(text, text);
});
test('rounding, commas and the way a period is written stay the same', () => {
  becomes('Over 1,800 people', 'Over 2,000 people', [['Church', 'People'], ['A', 940], ['B', 903]], [['Church', 'People'], ['A', 1010], ['B', 1025]]);
  becomes('Third quarter of 2026: 61 baptisms', 'Fourth quarter of 2026: 55 baptisms', TIME, LATER);
});
test('notes follow too, and a slide with nothing left to look at no longer asks', () => {
  const found = follow('Hope has 210 members.', OLD, NEW, { notes: 'Say that Hope has 210 members.' });
  assert.equal(found.notes, 'Say that Hope has 260 members.'); assert.equal(found.check, undefined);
  assert.equal(follow('Hope has 210 members. Grace had more baptisms than Hope.').check, true);
});
test('columns that are periods stand for the next period', () => {
  const old = makeTable('T', [['Church', 'Q1 2026', 'Q2 2026'], ['Hope', 1, 2]]), next = makeTable('T', [['Church', 'Q2 2026', 'Q3 2026'], ['Hope', 2, 3]]);
  assert.deepEqual(laterColumns(old, next), { 'Q1 2026': 'Q2 2026', 'Q2 2026': 'Q3 2026' });
});
test('a slide says what changed, and the next one takes its place', () => {
  const o = makeTable('T', OLD), n = makeTable('T', NEW), made = whatChanged(o, n, 'Baptisms');
  assert.deepEqual(changeWords(made, 'Baptisms'), ['Baptisms rose from 52 to 81', 'Up: Hope +32.  Down: Grace −3.  The same: 1.']);
  const p = { theme: 'Dawn', tables: [n], media: {}, slides: [{ notes: '', items: [dataItem('chart', n)] }, { notes: '', items: [] }] }, once = withChange(p, 'T', made, 'Baptisms');
  assert.equal(once.slides.length, 3); assert.equal(once.slides[1].items[1].table, 'T changes');
  const twice = withChange(once, 'T', whatChanged(n, o, 'Baptisms'), 'Baptisms');
  assert.equal(twice.slides.length, 3); assert.equal(twice.tables.length, 2); assert.equal(twice.slides[1].items[0].text, 'Baptisms fell from 81 to 52');
  assert.equal(whatChanged(makeTable('T', TIME), makeTable('T', LATER), 'Baptisms'), null, 'periods have a chart of their own');
});
test('a file with the same places and columns is known as the next one', () => {
  const p = { tables: [makeTable('T', OLD)] };
  assert.equal(comesNext(p, [makeTable('new', NEW)])?.name, 'T');
  assert.equal(comesNext(p, [makeTable('same', OLD)]), null);
  assert.equal(comesNext(p, [makeTable('other', [['Church', 'Tithe'], ['Hope', 3], ['Grace', 4]])]), null);
});
test('two tables from one workbook are followed together', () => {
  const a = makeTable('A', OLD), b = makeTable('B', TIME), p = { theme: 'Dawn', tables: [a, b], media: {}, slides: [{ notes: '', items: [textItem('Title', { text: 'Hope has 210 members.' }), dataItem('chart', a)] }, { notes: '', items: [textItem('Title', { text: 'Baptisms: 61 in Q3 2026' }), dataItem('chart', b)] }] };
  const found = followed(p, [['A', makeTable('A', NEW)], ['B', makeTable('B', LATER)]]);
  assert.deepEqual(found.changes.map(x => x.after), ['Hope has 260 members.', 'Baptisms: 55 in Q4 2026']);
});
// 304 sentences written without sight of the rules. They were used to better the rules since, so they guard against getting worse and prove nothing about new writing.
test('the written sentences stay as good as they are', () => {
  const sum = bench(JSON.parse(readFileSync(new URL('../tools/renew_cases.json', import.meta.url), 'utf8')));
  assert.ok(sum.wrong <= 2, `${sum.wrong} changed wrongly`); assert.ok(sum.silent <= 1, `${sum.silent} out of date and nobody told`); assert.ok(sum.right >= 247, `${sum.right} right`);
});
