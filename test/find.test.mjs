import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { STEPS, TASKS, TOOLS, search } from '../web/find.mjs';
import { HEIGHT, WIDTH, dataItem, textItem } from '../web/project.mjs';
import { openPlace, sampleProject } from '../web/layouts.mjs';
import { makeTable } from '../web/table.mjs';
const read = file => readFileSync(new URL('../web/' + file, import.meta.url), 'utf8');
const names = typed => search([...TOOLS, ...TASKS], typed).map(x => x.name);

test('Find knows every page of the menu, and the menu follows the three steps', () => {
  const views = [...read('index.html').matchAll(/data-view="([a-z]+)"/g)].map(x => x[1]);
  assert.deepEqual([...views].sort(), TOOLS.map(tool => tool.view).sort());
  const order = views.map(view => STEPS.findIndex(step => step.id === TOOLS.find(tool => tool.view === view).step)).slice(1, 7);
  assert.deepEqual(order, [...order].sort());
});
test('Find looks at other names, forgives one wrong letter and then says nothing rather than guess', () => {
  assert.equal(names('chart')[0], 'Add a chart to a slide');
  assert.equal(names('tithe')[0], 'Count tithe and offerings');
  assert.equal(names('ikapu')[0], 'Count tithe and offerings');
  assert.deepEqual(names('bautismo'), ['My church', 'Union board']);
  assert.ok(names('pasword').includes('Account') && names('password').includes('Account'));
  assert.deepEqual(names('tithe').includes('Add words to a slide'), false);
  for (const nothing of ['', '  ', 'xyzzy', 'chart xyzzy']) assert.deepEqual(names(nothing), []);
});
test('every task in Find names a button that is still in the app', () => {
  const app = read('builder.mjs') + read('church.mjs');
  for (const { press } of TASKS) for (const label of press) assert.ok(app.includes("'" + label.replace('=', '') + "'"), label);
});
test('a new chart never lands on the words, and a full slide is told apart', () => {
  const chart = dataItem('chart', makeTable('T', [['A', 'B'], ['x', 1]])), meet = (a, b) => Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x) > .02 && Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y) > .02;
  assert.deepEqual(openPlace([], chart), chart);
  const words = [textItem('Headline', { x: .7, y: .6, w: 11.9, h: 1.6 }), textItem('Body', { x: 8.5, y: 2.6, w: 4, h: 3 })], place = openPlace(words, chart);
  assert.ok(place && !words.some(x => meet(x, place)) && place.x + place.w <= WIDTH && place.y + place.h <= HEIGHT);
  assert.equal(openPlace(sampleProject().slides[0].items, chart), null);
  const picture = { type: 'image', x: 2.6, y: 1.25, w: 8, h: 5 }, small = openPlace([{ x: 0, y: 0, w: 6, h: 7.5 }], picture);
  assert.ok(small.w < 8 && Math.abs(small.w / small.h - 1.6) < 1e-9);
});
