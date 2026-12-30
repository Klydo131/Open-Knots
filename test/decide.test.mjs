import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildHistory, sampleFiles, shown } from '../web/history.mjs';
import { LOOKS } from '../web/project.mjs';
import { decisionsDeck } from '../web/layouts.mjs';
import { checkTimes, cleanDecisions, plansOf, decisionsTable, inOrder, resultOf } from '../web/decide.mjs';

const d = (more = {}) => ({ id: 'a', org: 'hope', name: 'Hope', measure: 'baptism', label: 'Baptisms', period: '2026 Q1', check: '2026 Q2', what: 'Visit', who: 'Youth', done: '', ...more });
const church = figures => buildHistory([{ name: 'a.csv', when: 1, tables: [{ name: 'a', columns: ['Period', 'Organization', 'Parent', 'Membership', 'Baptisms'], rows: figures.map((n, i) => [`${2024 + (i >> 2)} Q${i % 4 + 1}`, 'Hope', 'Field', 800, n]) }] }]);

test('a decision waits, and comes back with its result', () => {
  const waiting = resultOf(church([20, 24, 19, 22, 21, 25, 18, 23, 9]), d());
  assert.equal(waiting.state, 'waiting'); assert.equal(waiting.words, 'It was 9 in 2026 Q1. The result comes with the report of 2026 Q2.');
  const back = resultOf(church([20, 24, 19, 22, 21, 25, 18, 23, 9, 21]), d());
  assert.equal(back.state, 'ready'); assert.equal(back.words, 'From 9 in 2026 Q1 to 21 in 2026 Q2, 12 more.');
  assert.match(back.meaning, /^Within the usual .* so this change may be chance\.$/, 'a return to the usual is not called a success');
  assert.match(resultOf(church([20, 24, 19, 22, 21, 25, 18, 23, 21, 70]), d()).meaning, /^Above the usual .* ask why\.$/);
  assert.match(resultOf(church([20, 24, 19, 22, 21, 25, 18, 23, 9, 21]), d({ done: 'no' })).meaning, /not done yet/);
  assert.match(resultOf(buildHistory([{ name: 'b', when: 1, tables: [{ name: 'b', columns: ['Period', 'Organization', 'Membership', 'Baptisms'], rows: [['2026 Q1', 'Hope', 800, 9], ['2026 Q2', 'Hope', 800, 21]] }] }]), d()).meaning, /not enough earlier figures/);
});
test('no result ever says that a decision caused it', () => {
  for (const now of [0, 9, 21, 70, 300]) for (const done of ['', 'yes', 'part', 'no']) { const r = resultOf(church([20, 24, 19, 22, 21, 25, 18, 23, 9, now]), d({ done })); assert.doesNotMatch(r.words + r.meaning, /because of|worked|success|thanks to|caused/i); }
});
test('a hidden figure stays hidden', () => {
  const h = church([20, 24, 19, 22, 21, 25, 18, 23, 3, 21]), r = resultOf(h, d());
  assert.equal(shown(h, 'hope', 'baptism', '2026 Q1').hidden, true);
  assert.equal(r.state, 'hidden'); assert.equal(r.then.value, undefined);
  const row = decisionsTable(h, 'hope', [d()]).rows[0]; assert.equal(row[4], null); assert.doesNotMatch(row.join(' '), /\b3\b/);
});
test('results that wait for an answer come first', () => {
  const h = church([20, 24, 19, 22, 21, 25, 18, 23, 9, 21]);
  assert.deepEqual(inOrder(h, [d({ id: 'later', check: '2027 Q1' }), d({ id: 'answered', done: 'yes' }), d({ id: 'due' })]).map(x => x.d.id), ['due', 'answered', 'later']);
});
test('only clean decisions are kept, without figures', () => {
  assert.deepEqual(cleanDecisions('x'), []); assert.deepEqual(cleanDecisions([null, {}, d({ what: ' ' }), d({ check: 'soon' }), d({ period: ['2026'] })]), []);
  const [one] = cleanDecisions([d({ what: 'a'.repeat(900), done: '__proto__', value: 12 })]);
  assert.equal(one.what.length, 200); assert.equal(one.done, ''); assert.equal('value' in one, false);
  for (const p of ['2026', '2026 Q3', '2026-07', '2026-10-03w', '2026-10-03']) for (const check of checkTimes(p)) { assert.ok(check > p); assert.equal(cleanDecisions([d({ period: p, check })]).length, 1, p + ' ' + check); }
  assert.deepEqual(checkTimes('2026 Q3'), ['2026 Q4', '2027 Q1', '2027 Q3']);
});
test('the sample shows a decision whose report is late, and then its result', () => {
  const one = d({ org: 'coastal_union_mission', period: '2026 Q2', check: '2026 Q3' });
  assert.equal(resultOf(buildHistory(sampleFiles()), one).state, 'waiting'); assert.equal(resultOf(buildHistory(sampleFiles(true)), one).state, 'ready');
});
test('a slide shows the decision, both figures and what they say, inside the slide', () => {
  const h = church([20, 24, 19, 22, 21, 25, 18, 23, 9, 21]), look = Object.values(LOOKS)[0], long = 'Every elder visits two families each week and tells the board who could not be found. '.repeat(2).trim(), list = [d({ what: long, done: 'yes' }), d({ id: 'b', check: '2026 Q3' })];
  const deck = decisionsDeck(h, 'hope', inOrder(h, list), decisionsTable(h, 'hope', list), look, true), said = deck.slides.map(s => s.items.map(x => x.text).filter(Boolean).join('\n'));
  assert.equal(deck.slides.length, 4); assert.ok(said.every(x => x.includes('MADE-UP DATA')));
  assert.match(said[1], /\n9\n[^]*\n21\n[^]*may be chance/); assert.match(said[2], /The result comes with the report of 2026 Q3/); assert.doesNotMatch(said.join(), /undefined|null|NaN/);
  for (const x of deck.slides.flatMap(s => s.items)) assert.ok(x.x >= 0 && x.y >= 0 && x.y + x.h <= 7.51 && x.x + x.w <= 13.34, JSON.stringify(x));
});
test('decisions are locked with an account, and stay off the live screen', () => {
  const read = name => readFileSync(new URL('../web/' + name, import.meta.url), 'utf8');
  assert.match(read('store.mjs'), /const FIGURES = [^\n]*\|decisions\|/);
  assert.equal(read('board.mjs').split('decideCard(').length, 2, 'only the board page shows them');
});
test('plans that got stuck come first, only for this place and only up to the chosen time', () => {
  const rows = [['2026 Q1', 'Hope', 'North', 'Visit', null], ['2026 Q2', 'Hope', 'North', 'Pray', 'Done'], ['2026 Q2', 'Zion', 'North', 'Teach', 'not yet'], ['2026 Q2', 'Grace', 'South', 'Sing', 'by Maria'], ['2026-05', 'Hope', 'North', 'A month has no plan', null]];
  const h = buildHistory([{ name: 'a', when: 1, tables: [{ name: 'a', columns: ['Period', 'Organization', 'Parent', 'Church plan', 'Earlier plan done', 'Baptisms'], rows: rows.map((r, i) => [...r, 20 + i]) }, { name: 'b', columns: ['Period', 'Organization', 'Parent', 'Membership'], rows: [['2026 Q2', 'North', 'Union', 900], ['2026 Q2', 'South', 'Union', 700]] }] }]);
  assert.deepEqual(plansOf(h, 'north', '2026 Q2').list.map(p => [p.name, p.done, p.before]), [['Zion', 'Not yet', ''], ['Hope', 'Done', 'Visit']]);
  assert.equal(plansOf(h, 'union', '2026').list.length, 3); assert.equal(plansOf(h, 'north', '2026 Q1').list[0].what, 'Visit'); assert.equal(plansOf(h, 'north', '2025 Q4').list.length, 0);
  assert.equal(plansOf(h, 'south', '2026 Q2').list[0].done, '', 'only the three known answers are shown');
});
test('plans stay out of the slides, the tables and the live screen', () => {
  for (const name of ['show.mjs', 'layouts.mjs', 'story.mjs', 'world.mjs']) assert.doesNotMatch(readFileSync(new URL('../web/' + name, import.meta.url), 'utf8'), /\.plans\b|plansOf/, name);
});
