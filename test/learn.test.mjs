import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read = file => readFileSync(new URL('../' + file, import.meta.url), 'utf8');
globalThis.document ??= { querySelectorAll: () => [], querySelector: () => null };
const { LESSONS } = await import('../web/learn.mjs');

test('every button a lesson names is still in the app', () => {
  const app = ['app', 'builder', 'board', 'church', 'territory'].map(name => read('web/' + name + '.mjs')).join('') + read('web/index.html'), lessons = read('web/learn.mjs');
  const labels = [...lessons.matchAll(/named\('([^']+)'\)/g)].map(m => m[1]), views = [...lessons.matchAll(/page\('(\w+)'/g)].map(m => m[1]);
  assert.ok(labels.length > 5 && views.length > 3);
  for (const label of labels) assert.ok(app.includes("'" + label + "'"), label);
  for (const view of views) assert.ok(app.includes('data-view="' + view + '"'), view);
});
test('lessons can be told apart and always say something', () => {
  assert.equal(new Set(LESSONS.map(lesson => lesson.id)).size, LESSONS.length);
  for (const { steps } of LESSONS) for (const step of steps) assert.ok(step.say && typeof step.at === 'function' && step.at() === undefined);
});
test('the first app in the guide loads nothing from outside, and its links lead somewhere', () => {
  assert.doesNotMatch(read('docs/first-app.html'), /https?:|src=/);
  for (const [, file] of read('docs/guide.md').matchAll(/\]\((?!https?:|#)([^)]+)\)/g)) assert.ok(read('docs/' + file).length, file);
  for (const [, file] of read('docs/guide.md').matchAll(/`((?:web|test|tools|docs)\/[\w./-]+\.\w+)`/g)) assert.ok(read(file).length, file);
});
