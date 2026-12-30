import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LEAST, usual, usualInWords } from '../web/usual.mjs';
import { buildHistory, usualOf } from '../web/history.mjs';
import { usualOfData, sampleProject } from '../web/layouts.mjs';
import { proof } from '../web/proof.mjs';
import { findings, newBook, sampleBook, usuals } from '../web/flock.mjs';
import { makeTable } from '../web/table.mjs';
import { chartData, dataItem } from '../web/project.mjs';

const calm = [12, 9, 11, 13, 10, 12, 8, 11], say = String, quarters = n => Array.from({ length: n }, (_, i) => `${2020 + (i >> 2)} Q${i % 4 + 1}`);
test('a small church is not judged by one family', () => {
  assert.equal(usual([...calm, 7]).verdict, 'usual');
  assert.equal(usual([...calm, 40]).verdict, 'above');
  assert.equal(usual([3, 3, 3, 3, 3, 3, 3, 3, 5]).verdict, 'usual', 'even after a past without any change');
  assert.equal(usual(Array(LEAST).fill(100).concat(20)).verdict, 'below');
});
test('too short a past gives no answer, and neither does a gap', () => {
  assert.equal(usual(calm), null);
  assert.equal(usual([...calm.slice(1), null, 9, 9]), null);
});
test('a harvest quarter is compared with harvest quarters', () => {
  const years = [10, 80, 12, 9, 11, 85, 10, 12, 9, 78, 13, 10, 11, 82, 9, 11, 10];
  const harvest = usual([...years, 81], 4), quiet = usual([...years, 12], 4);
  assert.deepEqual([harvest.verdict, harvest.season], ['usual', true]);
  assert.equal(quiet.verdict, 'below', 'a harvest that did not come is seen');
});
test('many on one side are a lasting change, though none stands out', () => {
  const x = usual([20, 24, 19, 23, 21, 20, 22, 19, 28, 29, 27, 30, 28, 29, 28, 30]);
  assert.deepEqual([x.verdict, x.run >= 7], ['higher', true]);
});
test('the words say the range, and never blame or praise', () => {
  assert.equal(usualInWords(usual([...calm, 7]), say, 4), 'Within the usual 1 to 20, so this change may be chance.');
  assert.match(usualInWords(usual([...calm, 40]), say, 4), /^Above the usual 1 to 20\. Something may be different: ask why\.$/);
  assert.equal(usualInWords(null, say, 4), '');
});
const HEAD = ['Period', 'Organization', 'Parent', 'Membership', 'Baptisms'], built = (...figures) => buildHistory([{ name: 'a', when: 1, tables: [{ name: 'S', columns: HEAD, rows: quarters(figures.length).map((q, i) => [q, 'A', 'U', 500 + i * 10, figures[i]]) }] }]);
test('a hidden figure is never given away by the usual range', () => {
  const open = built(12, 9, 11, 13, 10, 12, 8, 11, 7), hidden = built(12, 9, 11, 13, 2, 12, 8, 11, 7);
  assert.equal(usualOf(open, 'a', 'baptism', '2022 Q1').verdict, 'usual');
  assert.equal(usualOf(hidden, 'a', 'baptism', '2022 Q1'), null);
  assert.equal(usualOf(open, 'a', 'membership', '2022 Q1'), null, 'a count that grows is not judged this way');
});
test('while a report is missing, only what to expect is said', () => {
  const rows = quarters(10).flatMap((q, i) => [[q, 'A', 'U', 500, 30 + i % 3], ...(i < 9 ? [[q, 'B', 'U', 500, 20 + i % 2]] : [])]), x = usualOf(buildHistory([{ name: 'a', when: 1, tables: [{ name: 'S', columns: HEAD, rows }] }]), 'u', 'baptism', '2022 Q2');
  assert.equal(x.verdict, 'waiting'); assert.match(x.words, /^When every report is in, \d+ to \d+ is usual\.$/);
});
test('a slide that says "rose" is asked whether it was chance', () => {
  const table = makeTable('Baptisms', [['Quarter', 'Baptisms'], ...quarters(9).map((q, i) => [q, [...calm, 14][i]])]), base = sampleProject();
  const project = { ...base, tables: [table], slides: [{ ...base.slides[0], items: [{ ...dataItem('chart', table), id: 'c' }] }] };
  const fair = usualOfData(chartData(project, project.slides[0].items[0]));
  assert.equal(fair.line, 'Baptisms in 2022 Q1: 14, within the usual 1 to 20');
  const late = { ...table, columns: [...table.columns, 'Coverage'], rows: table.rows.map((row, i) => [...row, i < 8 ? 'Complete' : '1 of 4 reported']) };
  assert.equal(usualOfData(chartData({ ...project, tables: [late] }, project.slides[0].items[0])), null, 'a total that waits for reports is not low');
  const text = { ...base.slides[0].items.find(x => x.type === 'text'), id: 't', size: 32 }, ask = words => proof({ ...project, slides: [{ ...project.slides[0], items: [...project.slides[0].items, { ...text, text: words }] }] }).filter(x => x.kind === 'chance');
  assert.equal(ask('Baptisms rose from 11 in 2021 Q4 to 14 in 2022 Q1').length, 1);
  assert.equal(ask('Baptisms rose from 12 in 2020 Q1 to 14 in 2022 Q1').length, 0, 'growth over years is not one step');
  assert.equal(ask(fair.line).length, 0);
  assert.equal(ask('Baptisms by quarter').length, 0);
});
test('My church says it about its own counts, and only when the past is long enough', () => {
  const book = figures => ({ ...newBook(), quarters: Object.fromEntries(quarters(figures.length).map((q, i) => [q, figures[i] === null ? {} : { baptism: figures[i], members: 500 + i }])) }), told = figures => findings(book(figures), quarters(figures.length).at(-1)).filter(x => /usual/.test(x.title + x.text));
  assert.match(told([...calm, 7])[0].text, /^Baptisms: 7, usual 1 to 20$/);
  const high = told([...calm, 40])[0];
  assert.deepEqual([high.kind, high.title, high.text], ['care', 'Baptisms: 40', 'Above the usual 1 to 20. Something may be different: ask why.']);
  assert.equal(told(calm).length, 0); assert.equal(usuals(book(calm), '2021 Q4')[0].missing, 1);
  assert.equal(told([...calm.slice(0, 5), null, 11, 9, 8, 7]).length, 0, 'an empty box is not a zero');
  assert.deepEqual(usuals(book([...calm, 7]), '2022 Q1').map(x => x.key), ['baptism'], 'members are not judged');
  assert.ok(usuals(sampleBook('2026 Q3'), '2026 Q3').some(x => x.verdict));
});
