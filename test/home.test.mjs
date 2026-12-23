import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { drawnRoad, roadFrame, roadParts, route } from '../web/road.mjs';

const read = file => readFile(new URL('../web/' + file, import.meta.url), 'utf8');

test('the first page is Home, and every place it leads to exists', async () => {
  const [app, home, html, worker, server] = await Promise.all(['app.mjs', 'home.mjs', 'index.html', 'sw.js', '../server.mjs'].map(read));
  assert.match(app, /let view = 'home';/);
  assert.match(html, /data-view="home" aria-current="page"/);
  assert.equal(html.match(/aria-current="page"/g).length, 1);
  for (const [, view] of home.matchAll(/(?:go|door)\([^)]*?'(builder|church|territory|board|learn|sources|studio)'/g)) assert.match(html, new RegExp('data-view="' + view + '"'));
  assert.match(worker, /'home\.mjs'/); assert.match(server, /'home\.mjs'/);
});

test('the room for a road is the same when it is drawn by hand and when it is shown', () => {
  const input = { labels: ['A', 'B'], values: [0, 10], goals: [10, 10], mark: -1, title: '', road: '0,100 50,50 100,0', w: 12, h: 5, show: String, cut: (text) => [text] };
  const { box } = roadFrame(12, 5), { roads: [road] } = roadParts(input), end = road.line.at(-1);
  assert.ok(Math.abs(road.line[0][0] - box.x) < .01 && Math.abs(road.line[0][1] - box.y - box.h) < .01);
  assert.ok(Math.abs(end[0] - box.x - box.w) < .01 && Math.abs(end[1] - box.y) < .01);
  assert.equal(roadFrame(12, 5, .9).body, .9);
});

test('a shaky hand still makes a smooth road that ends where the finger was lifted', () => {
  const road = drawnRoad(Array.from({ length: 300 }, (_, i) => [i / 3, 50 + (i % 2 ? 1.5 : -1.5)]).concat([[100, 50]]));
  assert.match(road, /100,50$/);
  const { line } = route(road.split(' ').map(p => p.split(',').map(Number)), { x: 0, y: 0, w: 100, h: 100 });
  assert.ok(Math.max(...line.map(p => p[1])) - Math.min(...line.map(p => p[1])) <= 3);
});
