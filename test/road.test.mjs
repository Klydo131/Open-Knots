import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { drawnRoad, progress, readRoad, roadParts, roundUp, route, spotOn, travel } from '../web/road.mjs';
import { chartData, dataItem, describe, drawing, goalOf, lostColumns, openProject, renameColumn, replaceTable, saveProject, show } from '../web/project.mjs';
import { makePowerPoint, makeWorkbook } from '../web/office.mjs';
import { cut, makeTable } from '../web/table.mjs';

globalThis.window = globalThis; // The vendored bundle attaches itself to window, as in the browser.
vm.runInThisContext(readFileSync(new URL('../web/powerpoint.js', import.meta.url), 'utf8'), { importModuleDynamically: vm.constants.USE_MAIN_CONTEXT_DEFAULT_LOADER });

const table = makeTable('Visits', [['Church', 'Homes', 'Goal'], ['Hope', 18, 30], ['Grace', 24, 24], ['Hill', null, 20], ['New', 5, 0], ['Far', 50, 40]]);
const item = { ...dataItem('chart', table), kind: 'road', id: 'i1' }, deck = more => ({ title: 'T', theme: 'Palm', look: 'plain', tables: [table], media: {}, slides: [{ notes: '', items: [{ ...item, ...more }] }] });
const box = { x: 0, y: 0, w: 10, h: 4 };

test('each thing stands as far along as its figure is toward its own goal', () => {
  assert.deepEqual(progress([18, 24, null, 5, 50, -3], [30, 24, 20, 0, 40, 10]).map(s => s.part), [.6, 1, 0, 0, 1, 0]);
  const words = drawing(deck(), item).texts.map(t => t.text);
  for (const line of ['18 of 30', '24 of 24', 'no figure', '5, no goal', '50 of 40']) assert.ok(words.includes(line), line);
  assert.match(describe(deck(), item), /Hope: 18 of 30; Grace: 24 of 24; Hill: no figure; New: 5, no goal/);
});
test('the goal is a named column, one number for all, or the next round number', () => {
  const goals = more => goalOf(chartData(deck(), { ...item, ...more }), { ...item, ...more });
  assert.equal(goals().column, 'Goal');
  assert.deepEqual(goals({ goal: '' }).goals, [50, 50, 50, 50, 50]);
  assert.deepEqual(goals({ goal: '', full: 80 }).goals, [80, 80, 80, 80, 80]);
  assert.deepEqual([0, 3, 50, 51, .4, 200].map(roundUp), [1, 5, 50, 100, .5, 200]);
});
test('a thing moves along the road at an even pace and starts where it was', () => {
  const road = route([[0, 0], [50, 100], [100, 0]], box);
  const far = [0, .25, .5, .75, 1].map(t => spotOn(road, t)), parts = far.slice(1).map((p, i) => Math.hypot(p[0] - far[i][0], p[1] - far[i][1]));
  assert.ok(Math.max(...parts) / Math.min(...parts) < 1.15);
  assert.deepEqual(far.at(-1).map(Math.round), [10, 0]);
  for (const [x, y] of road.line) assert.ok(x >= 0 && x <= 10 && y >= 0 && y <= 4);
  const steps = travel(road, .2, .9), end = spotOn(road, .9), start = spotOn(road, .2);
  assert.deepEqual(steps.at(-1), [0, 0]);
  assert.ok(Math.hypot(steps[0][0] + end[0] - start[0], steps[0][1] + end[1] - start[1]) < 1e-9);
});
test('a road drawn with a finger is kept short, and a tap or a damaged file is no road', () => {
  const line = Array.from({ length: 2000 }, (_, i) => [i / 20, 50 + 40 * Math.sin(i / 9)]), road = drawnRoad(line);
  assert.ok(road.split(' ').length <= 60); assert.equal(readRoad(road), road);
  assert.equal(drawnRoad([[5, 5], [6, 6]]), null); assert.equal(drawnRoad([[5, 5]]), null);
  for (const bad of ['', '1,2', 'x', 5, null, '__proto__', '1,2 3,4"><script>', '1,2 '.repeat(200), '-1,2 3,4']) assert.equal(readRoad(bad), 'lanes');
  assert.equal(readRoad('0,0 999,999'), '0,0 100,100');
});
test('names never cover each other or another thing on one road', () => {
  for (const road of ['hill', 'river', '5,90 50,5 95,90', '5,5 95,95']) for (let seed = 1; seed < 40; seed++) {
    let s = seed; const rnd = () => (s = s * 16807 % 2147483647) / 2147483647, n = 2 + seed % 4;
    const labels = Array.from({ length: n }, (_, i) => 'Church ' + i), made = roadParts({ labels, values: labels.map(() => Math.round(rnd() * 100)), goals: labels.map(() => 100), title: 'T', road, w: 11.9, h: 5.3, show, cut });
    const names = made.texts.filter(t => t.row !== undefined && t.bold), high = names[0].size / 60 * 2;
    names.forEach((a, i) => { assert.ok(a.x >= 0 && a.x + a.w <= 11.9 + 1e-9 && a.y > .3 && a.y + high < 5.3); names.slice(i + 1).forEach(b => assert.ok(a.x + a.w <= b.x || b.x + b.w <= a.x || Math.abs(a.y - b.y) >= high * .98, road + ' ' + seed)); });
  }
});
test('a road opens again as saved, and only a picture can be put on it', () => {
  const png = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', media = { ia: { name: 'a', type: 'image/png', data: png, w: 1, h: 1 }, ib: { name: 'b', type: 'video/mp4', data: png, w: 1, h: 1 } };
  const back = more => { const p = openProject(saveProject({ ...deck(more), media })); return p.slides[0].items[0]; };
  const made = back({ road: '2,90 40,62 97,14', thing: 'boat', goal: 'Goal', full: 12, media: 'ia' });
  assert.deepEqual([made.road, made.thing, made.goal, made.full, made.media], ['2,90 40,62 97,14', 'boat', 'Goal', 12, 'ia']);
  const odd = back({ road: 'javascript:1', thing: 'constructor', goal: 5, full: -1, media: 'ib' });
  assert.deepEqual([odd.road, odd.thing, odd.goal, odd.full, odd.media], ['lanes', undefined, undefined, undefined, undefined]);
  assert.equal(chartData({ tables: [{ ...table, rows: Array.from({ length: 9 }, () => ['a', 1, 2]) }] }, item), null);
});
test('new figures keep the goal column, and a lost one is reported', () => {
  const p = deck({ goal: 'Goal' });
  assert.equal(renameColumn(p, 'Visits', 'Goal', 'Plan').slides[0].items[0].goal, 'Plan');
  const next = makeTable('V', [['Church', 'Homes', 'Plan'], ['Hope', 20, 30]]);
  assert.deepEqual(lostColumns(p, 'Visits', next), ['Goal']);
  assert.equal(replaceTable(p, 'Visits', next, { Goal: 'Plan' }).slides[0].items[0].goal, 'Plan');
});
test('PowerPoint and Excel get the road as shapes and a person’s picture as a picture', async () => {
  const png = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
  const p = { ...deck({ media: 'ia', step: 1 }), media: { ia: { name: 'a', type: 'image/png', data: png, w: 1, h: 1 } } };
  const slide = await (await JSZip.loadAsync(await makePowerPoint(p, 'nodebuffer'))).file('ppt/slides/slide1.xml').async('string');
  assert.match(slide, /Open Knots road own lanes/); assert.equal(slide.match(/<p:pic>/g).length, 5); assert.match(slide, /18 of 30/);
  const sheet = await JSZip.loadAsync(await makeWorkbook(p, 'nodebuffer'));
  assert.equal((await sheet.file('xl/drawings/drawing1.xml').async('string')).match(/<xdr:pic>/g).length, 5);
});
