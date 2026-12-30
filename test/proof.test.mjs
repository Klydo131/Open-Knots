import assert from 'node:assert/strict';
import test from 'node:test';
import { bench, marks, written } from '../tools/proof_bench.mjs';
import { figuresIn, mended, proof, slip } from '../web/proof.mjs';
import { churchDeck, deckFrom, sampleProject, tall } from '../web/layouts.mjs';
import { sampleBook } from '../web/flock.mjs';
import { makeTable } from '../web/table.mjs';
import { dataItem, openProject, replaceTable, saveProject, textItem } from '../web/project.mjs';
import { followed } from '../web/renew.mjs';

const churches = makeTable('S', [['Church', 'Attendance', 'Visitors', 'Goal'], ['Hope', 118, 18, 30], ['Grace', 86, 21, 24], ['Riverside', 143, 26, 40], ['Hillview', 62, 6, 15]]);
const quarters = makeTable('Q', [['Quarter', 'Baptisms'], ['2025 Q3', 40], ['2025 Q4', 52], ['2026 Q1', 47], ['2026 Q2', 61]]);

test('true sentences are left alone, the way people write them', () => {
  for (const [table, words] of [[churches, 'Nearly 150 people came to Riverside.'], [churches, 'Over 400 people in 4 churches'], [churches, 'Riverside: 143, Hope: 118, Grace: 86'],
    [churches, 'Hope has 118 and needs 25 more to match Riverside.'], [churches, 'Our goal is 500 by 2027'], [churches, 'Let us welcome 200 visitors'], [churches, 'Psalm 133:1. Matthew 28:19-20'],
    [churches, 'Sabbath, 25 December, 9:30 in the morning'], [churches, 'Call 0917 555 0100'], [churches, 'Hope is the highest hill in town'], [churches, 'Riverside reached 65% of its goal'], [churches, '71 visitors came. The goal was 109.'],
    [churches, 'Hope is second with 118'], [churches, 'Give the most to those who have the least'], [churches, '2 Corinthians 5:17 gives us hope'], [churches, 'An average of 102 each Sabbath'], [churches, 'Hope welcomed 118, 32 more than Grace'], [churches, 'Riverside has 143, Hope is not the highest'],
    [quarters, 'Baptisms rose to 61'], [quarters, 'Baptisms grew by 14 in one quarter'], [quarters, 'Baptisms fell in 2026 Q1'], [quarters, 'Baptisms fell in 2026 Q1, then rose again'], [quarters, '200 baptisms in one year'], [quarters, 'Up 30% since 2026 Q1'], [quarters, 'Baptisms are up 53% on last year'], [quarters, 'Our members grew in faith']])
    assert.deepEqual(marks(table, words).map(x => x.say), [], words);
});

test('a planted mistake is found, with the right figure beside it', () => {
  for (const [table, words, kind, said] of [[churches, '134 came to Riverside.', 'slip', /says 134.*says 143 \(Riverside, Attendance\)/], [churches, 'Hope welcomed 143.', 'row', /143 belongs to Riverside\. Hope has 118/], [churches, 'Hope has the highest attendance', 'leader', /not the highest in Attendance. Riverside has 143 and Hope has 118/],
    [churches, 'Hillview has the most visitors', 'leader', /Riverside has 26 and Hillview has 6/], [churches, 'In all, 490 people came', 'slip', /says 490.*says 409 \(Attendance in total\)/], [churches, 'In all, 733 people came', 'unknown', /733 cannot be found/], [quarters, 'Baptisms fell this year', 'direction', /went down. Baptisms went from 40 in 2025 Q3 to 61 in 2026 Q2/], [quarters, 'Baptisms are down since 2025 Q3', 'direction', /./], [quarters, '16 people were baptized', 'slip', /says 61/]])
    assert.ok(marks(table, words).some(x => x.kind === kind && said.test(x.say)), words + ' ' + JSON.stringify(marks(table, words).map(x => x.say)));
});

test('the open test: nothing true is marked, and nearly every planted mistake is found', () => {
  for (const row of bench(60)) assert.ok(row.kind === 'true' ? row.right === row.count : row.right / row.count >= .9, row.name + ' ' + row.right + ' of ' + row.count + ' ' + row.missed[0]);
});

test('free writing: no true sentence is called wrong, and the results do not get worse', () => {
  const free = written(), good = free.filter(c => c.true), bad = free.filter(c => !c.true);
  assert.deepEqual(good.filter(c => c.found.some(x => x.level === 'wrong')).map(c => c.text), []);
  assert.ok(good.filter(c => !c.found.length).length >= 118 && bad.filter(c => c.found.length).length >= 54, good.filter(c => !c.found.length).length + ' ' + bad.filter(c => c.found.length).length);
});

test('money and months are read as they are written in the Philippines', () => {
  assert.deepEqual(figuresIn('P1,250 and PHP 300 and Php45').map(f => f.value), [1250, 300, 45]);
  const months = makeTable('M', [['Month', 'Worship'], ['2026-04', 221], ['2026-05', 281], ['2026-06', 296]]);
  assert.equal(marks(months, 'Our highest attendance was in May')[0].kind, 'leader');
  for (const words of ['281 came in May', 'God may bless the highest attendance', 'Meet on May 12']) assert.deepEqual(marks(months, words), [], words);
});

test('the slides that the app makes itself have nothing wrong', () => {
  const sample = sampleProject(), decks = [sample, ...sample.tables.map(t => ({ ...sample, slides: deckFrom(sample, t) })), ...[true, false].map(open => ({ theme: 'Dawn', media: {}, ...churchDeck(sampleBook('2026 Q4'), '2026 Q4', 'plain', open) }))];
  for (const deck of decks) assert.deepEqual(proof(deck).filter(x => x.level !== 'better').map(x => x.say), []);
});

test('the change that is offered touches only the wrong figure, and leaves nothing to say', () => {
  const project = sampleProject(), slide = project.slides[2], words = slide.items[2];
  words.text = 'On Sabbath 134 came. That is 25 more than in Hope.';
  const [found] = proof(project); assert.equal(found.fix.say, 'Change to 143');
  const next = { ...project, slides: project.slides.map((s, i) => i === 2 ? mended(s, found.fix) : s) };
  assert.equal(next.slides[2].items[2].text, 'On Sabbath 143 came. That is 25 more than in Hope.');
  assert.deepEqual(proof(next), []);
});

test('“It is right” is kept in the file, and new figures ask again', () => {
  const project = sampleProject(); project.slides[2].items[2].text = '512 came.';
  const [found] = proof(project); project.slides[2] = { ...project.slides[2], fine: [found.key] };
  assert.deepEqual(proof(project), []);
  const again = openProject(saveProject(project)); assert.deepEqual(proof(again), []);
  assert.equal(proof(replaceTable(again, again.tables[0].name, again.tables[0])).length, 1);
  assert.ok(openProject(saveProject({ ...project, slides: [{ ...project.slides[2], fine: [1, 'x'.repeat(999), null, 'Hope has 118'] }] })).slides[0].fine.length === 0);
  assert.doesNotMatch(found.key, /512/, 'no figure stays in the file');
});

test('the title of a chart is read too, and longer words are made to fit', () => {
  const project = sampleProject(); project.slides[2].items[1].title = 'Hope welcomed 143';
  const [found] = proof(project); assert.equal(found.kind, 'row'); assert.equal(mended(project.slides[2], found.fix).items[1].title, 'Hope welcomed 118');
  const topic = sampleProject(); topic.slides[2].items[0].text = 'Attendance';
  const [better] = proof(topic), title = mended(topic.slides[2], better.fix).items[0], next = topic.slides[2].items[1];
  assert.match(title.text, /Riverside is highest/); assert.ok(title.y + tall(title.text, title.size, title.w, title.bold) <= next.y + .05);
  const none = sampleProject(); none.slides[2].items.splice(0, 1); none.slides[2].items.splice(1, 1);
  const added = mended(none.slides[2], proof(none)[0].fix).items.at(-1), chart = none.slides[2].items[0];
  assert.ok(added.y + added.h <= chart.y || added.y >= chart.y + chart.h || added.x >= chart.x + chart.w, JSON.stringify(added));
});

test('a long table does not make Builder wait', () => {
  const table = makeTable('Long', [['Church', 'A', 'B', 'C'], ...Array.from({ length: 5000 }, (_, i) => ['Church ' + i, i * 7 % 997, i * 13 % 991, i * 17 % 983])]);
  const start = performance.now(); marks(table, 'Church 12 welcomed 480213 people. We were 51 in all.');
  assert.ok(performance.now() - start < 1500, Math.round(performance.now() - start) + ' ms');
});

test('names of people, faint words, small words and pictures without words are pointed out', () => {
  const people = makeTable('People', [['Member name', 'Visits'], ['A', 1], ['B', 2]]), item = { id: 'a', type: 'table', table: 'People', x: 0, y: 3, w: 5, h: 3 };
  const kinds = items => proof({ theme: 'Dawn', tables: [people], slides: [{ items }] }).map(x => x.kind);
  assert.deepEqual(kinds([item]), ['people']);
  assert.deepEqual(kinds([textItem('Body', { text: 'Hello there', size: 10 })]), ['small']);
  assert.deepEqual(kinds([textItem('Body', { text: 'Hello there', color: 'bg' })]), ['faint']);
  assert.deepEqual(kinds([{ id: 'b', type: 'image', alt: '', x: 0, y: 0, w: 1, h: 1 }, { id: 'c', type: 'video', x: 0, y: 0, w: 1, h: 1 }]), ['alt', 'captions']);
});

test('figures are read as people write them', () => {
  assert.deepEqual(figuresIn('₱1,200 and 3.5% of 2 million in 2026').map(f => [f.value, f.percent]), [[1200, false], [3.5, true], [2e6, false]]);
  for (const [a, b, yes] of [[134, 143, true], [143, 143, false], [1430, 143, true], [148, 143, true], [512, 143, false], [12, 13, false], [16, 61, true]]) assert.equal(slip(a, b), yes, a + ' ' + b);
});
const lots = (name, rows, columns, more = 0) => makeTable(name, [['Church', ...Array.from({ length: columns }, (_, c) => 'C' + c)], ...Array.from({ length: rows }, (_, r) => ['Church ' + r + 'z', ...Array.from({ length: columns }, (_, c) => 10007 + (r * 7919 + c * 104729) % 9999991 * 9 + more)])]);
const about = (tables, line, table = tables.at(-1)) => ({ ...sampleProject(), tables, slides: [{ id: 'a', notes: '', items: [textItem('Headline', { text: line }), { ...dataItem('chart', table), values: [table.columns[1]] }] }] });
const kinds = project => proof(project).filter(x => x.kind !== 'cut').map(x => x.level + ' ' + x.kind);
test('the largest table is checked in full, without holding the page or filling the memory', () => {
  const big = lots('Large', 5000, 49), start = performance.now(), [, a, b] = big.rows[7], other = big.rows[7][1].toLocaleString('en');
  assert.deepEqual(kinds(about([big], `Church 3z has ${other} people`)), ['wrong row']);
  // A figure that needs two columns is still found, and one that no two columns make is still named.
  assert.deepEqual(kinds(about([big], `Church 7z has ${(a + b).toLocaleString('en')} in all`)), []);
  assert.deepEqual(kinds(about([big], 'We saw 987,654,321,123 people')), ['look unknown']);
  assert.equal(followed(about([big], `Church 7z has ${other} people`), [['Large', lots('Large', 5000, 49, 5)]]).changes.length, 1);
  assert.ok(performance.now() - start < 20000, 'it must not take many seconds');
});
test('many ordinary sheets together take no check away from a slide', () => {
  const months = Array.from({ length: 12 }, (_, i) => lots('Month ' + (i + 1), 400, 10, i)), last = months.at(-1), line = `Church 3z has ${last.rows[7][1].toLocaleString('en')} people`;
  assert.deepEqual(kinds(about([last], line)), ['wrong row']); assert.deepEqual(kinds(about(months, line)), ['wrong row']);
  const few = makeTable('Few', [['Church', 'Attendance'], ['Hope', 71002], ['Riverside', 81430], ['Grace', 60275]]);
  assert.deepEqual(kinds(about([lots('Large', 5000, 49), few], 'Riverside has 81,340 people')), ['wrong slip']);
});
