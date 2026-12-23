import assert from 'node:assert/strict';
import test from 'node:test';
import { SHAPE, angles, depthParts, flat } from '../web/depth.mjs';
import { chartData, dataItem, drawing, openProject, saveProject } from '../web/project.mjs';
import { makeTable } from '../web/table.mjs';

const colors = { low: '#203080', high: '#80f0ff', line: '#888888', shade: '#000000' }, show = v => v.toLocaleString('en-US'), cut = (t, n) => t.length > n ? t.slice(0, n - 1) + '…' : t;
const make = (cells, view = SHAPE, more) => depthParts({ rows: cells.map((_, i) => 'Church ' + i), columns: cells[0].map((_, i) => 'S' + i), cells, ...view, w: 11.9, h: 5, colors, show, cut, ...more });
const fine = ({ paths, texts }) => paths.every(p => p.d.every(([, ...n]) => n.every(Number.isFinite))) && texts.every(t => [t.x, t.y, t.w, t.size].every(Number.isFinite) && !/NaN|undefined|Infinity/.test(t.text));

test('from above, every figure stands on its own place and nothing is worked out again', () => {
  const cells = [[12, 340, 5], [70, 8, 1200]], words = make(cells, flat(2)).texts.map(t => t.text);
  for (const v of cells.flat()) assert.ok(words.includes(show(v)), show(v));
  assert.deepEqual(flat(2), { turn: 0, tilt: 90 });
});
test('columns of the same figure are equally tall wherever they stand and however the picture is turned', () => {
  for (const turn of [-60, -26, 0, 40]) {
    const { paths } = make([[50, 10], [20, 50]], { turn, tilt: 28 }), tall = cell => { const front = paths.filter(p => String(p.cell) === cell && p.d.length === 5).map(p => p.d.slice(0, 4).map(([, , y]) => y)).find(y => Math.abs(y[0] - y[1]) > .1 && Math.abs(y[1] - y[2]) < 1); return Math.abs(front[0] - front[1]); };
    assert.ok(Math.abs(tall('0,0') - tall('1,1')) < 1e-6, String(turn));
  }
});
test('a missing or hidden figure is an empty place, never a column or a number', () => {
  const { paths, texts } = make([[null, 9], ['hidden', 4]], flat(2));
  assert.equal(paths.filter(p => ['0,0', '1,0'].includes(String(p.cell))).every(p => p.line), true);
  assert.ok(texts.some(t => t.text === 'hidden') && texts.some(t => t.text === '–') && !texts.some(t => t.text === '0'));
});
test('very small, very large, equal, zero and single figures never break the drawing', () => {
  for (const cells of [[[0, 0, 0]], [[1e12, 1, .001]], [[.0004, .0002]], [[7]], [[null, null]], Array.from({ length: 8 }, (_, r) => Array.from({ length: 40 }, (_, c) => r * c * 999))])
    for (const view of [SHAPE, flat(cells.length), { turn: 70, tilt: 12 }, { turn: -70, tilt: 89 }, { turn: 3, tilt: 0 }]) for (const size of [{}, { w: 2, h: 1.2 }]) assert.ok(fine(make(cells, view, size)), JSON.stringify([cells.length, view, size]));
});
test('angles stay in their limits, also from a file', () => {
  assert.deepEqual(angles(900, -5), { turn: 70, tilt: 0 });
  assert.deepEqual(angles('x', undefined), SHAPE);
});
test('a slide keeps the side from which it was shown, and refuses figures below zero', () => {
  const table = makeTable('T', [['Month', 'A', 'B'], ['Jan', 5, 6], ['Feb', 7, 8]]), item = { ...dataItem('chart', table), kind: 'depth', values: ['A', 'B'], turn: 12, tilt: 44 };
  const project = { title: 'x', theme: 'Iris', tables: [table], media: {}, slides: [{ notes: '', items: [item] }] };
  const back = openProject(saveProject(project)).slides[0].items[0];
  assert.deepEqual([back.kind, back.turn, back.tilt], ['depth', 12, 44]);
  assert.ok(drawing(project, item).paths.length > 10);
  assert.equal(chartData({ tables: [makeTable('T', [['Month', 'A', 'B'], ['Jan', -5, 6]])] }, item), null);
});
test('names along the front keep their numbers, and fewer are written instead', () => {
  const { texts } = depthParts({ rows: ['A'], columns: Array.from({ length: 13 }, (_, i) => 'Sabbath ' + (i + 1)), cells: [Array.from({ length: 13 }, (_, i) => i + 1)], ...SHAPE, w: 6, h: 4, colors, show, cut });
  const names = texts.map(t => t.text).filter(t => t.startsWith('Sabbath'));
  assert.ok(names.includes('Sabbath 13') && names.every(name => /\d$/.test(name)), names.join());
});
