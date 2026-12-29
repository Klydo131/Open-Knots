import assert from 'node:assert/strict';
import test from 'node:test';
import { newsLine, newsOf } from '../web/show.mjs';
import { presentAction, stepIndex, speakerNotes, chartAltText } from '../web/story.mjs';

test('slide show keys match PowerPoint', () => {
  for (const key of ['ArrowRight', 'PageDown', ' ', 'Enter', 'n']) assert.equal(presentAction(key), 'next');
  for (const key of ['ArrowLeft', 'PageUp', 'Backspace', 'p']) assert.equal(presentAction(key), 'previous');
  assert.equal(presentAction('Home'), 'first');
  assert.equal(presentAction('End'), 'last');
  assert.equal(presentAction('b'), 'black');
  assert.equal(presentAction('.'), 'black');
  assert.equal(presentAction('w'), 'white');
  assert.equal(presentAction('x'), null);
});

test('the show stops at the first and last slide', () => {
  assert.equal(stepIndex(3, 'next', 4), 3);
  assert.equal(stepIndex(0, 'previous', 4), 0);
  assert.equal(stepIndex(1, 'next', 4), 2);
  assert.equal(stepIndex(2, 'first', 4), 0);
  assert.equal(stepIndex(0, 'last', 4), 3);
  assert.equal(stepIndex(2, 'black', 4), 2);
  assert.equal(stepIndex(5, 'next', 0), 0);
});

const slide = { key: 'baptism', total: 243, values: [70, 81, 92], partial: false, compare: '99 more than 2026 Q2' };

test('speaker notes add the presenter note after the talking points', () => {
  const notes = speakerNotes(slide, '2026 Q3', true, '  Thank the clerks.  ');
  assert.match(notes, /^Baptism accessions\. Counts rose each month, from 70 to 92\. 99 more than 2026 Q2\./);
  assert.match(notes, /\n\nThank the clerks\.$/);
  assert.doesNotMatch(speakerNotes(slide, '2026 Q3', false), /2026 Q2/);
});

test('chart alt text uses only the shown values', () => {
  assert.equal(chartAltText(slide, '2026 Q3'),
    'Baptism accessions, 2026 Q3. Counts rose each month, from 70 to 92. Jul 70, Aug 81, Sep 92.');
  assert.equal(chartAltText({ ...slide, values: null, total: null }, '2026 Q3'),
    'Baptism accessions, 2026 Q3: monthly figures withheld.');
});

test('a live show tells what changed, once for each name, and says nothing about the rest', () => {
  const chart = values => ({ type: 'chart', kind: 'column', table: 'T', label: 'Church', values }), of = rows => ({ tables: [{ name: 'T', columns: ['Church', 'A', 'B'], rows }], slides: [] });
  const before = of([['Hope', 118, 5], ['Grace', 87, 6]]), after = of([['Zion', 40, 1], ['Hope', 151, 5], ['Grace', 87, 6]]), slide = { items: [chart(['A']), chart(['A', 'B']), { type: 'text', text: 'x' }] };
  const news = newsOf(before, after, slide);
  assert.deepEqual(news.filter(x => x.column === 'A').map(x => [x.name, x.was, x.now]), [['Zion', null, 40], ['Hope', 118, 151]], 'a new row above does not make every church look changed');
  assert.deepEqual(newsOf(before, before, slide), []);
  assert.equal(newsLine([{ name: 'Hope', was: 1118, now: 1151 }, { name: 'Zion', was: null, now: 40 }, {}, {}]), 'Hope 1,118 → 1,151, Zion 40 and 2 more');
});
