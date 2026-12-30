import test from 'node:test';
import assert from 'node:assert/strict';
import { proof } from '../web/proof.mjs';
import { comesNext } from '../web/renew.mjs';
import { sampleProject } from '../web/layouts.mjs';
import { readFileSync } from 'node:fs';
const read = file => readFileSync(new URL('../' + file, import.meta.url), 'utf8');
globalThis.document ??= { querySelectorAll: () => [], querySelector: () => null };
const { LESSONS, faulty, nextFor, nextQuarter } = await import('../web/learn.mjs');

test('every button a lesson names is still in the app', () => {
  const app = ['app', 'builder', 'board', 'church', 'territory'].map(name => read('web/' + name + '.mjs')).join('') + read('web/index.html'), lessons = read('web/learn.mjs');
  const labels = [...lessons.matchAll(/named\('([^']+)'\)/g)].map(m => m[1]), views = [...lessons.matchAll(/page\('(\w+)'/g)].map(m => m[1]);
  assert.ok(labels.length > 5 && views.length > 3);
  for (const label of labels.filter(x => !x.startsWith('Change to '))) assert.ok(app.includes("'" + label + "'"), label);
  for (const view of views) assert.ok(app.includes('data-view="' + view + '"'), view);
});
test('lessons can be told apart and always say something', () => {
  assert.equal(new Set(LESSONS.map(lesson => lesson.id)).size, LESSONS.length);
  for (const { steps } of LESSONS) for (const step of steps) { assert.ok(step.say && step.at?.() === undefined); assert.ok(step.at || step.until, 'a step without a place waits for something'); assert.ok(!step.until || step.show || step.give || step.left, 'nobody is left behind: ' + step.say); }
});
test('the first app in the guide loads nothing from outside, and its links lead somewhere', () => {
  assert.doesNotMatch(read('docs/first-app.html'), /https?:|src=/);
  for (const [, file] of read('docs/guide.md').matchAll(/\]\((?!https?:|#)([^)]+)\)/g)) assert.ok(read('docs/' + file).length, file);
  for (const [, file] of read('docs/guide.md').matchAll(/`((?:web|test|tools|docs)\/[\w./-]+\.\w+)`/g)) assert.ok(read(file).length, file);
});
test('the practice copies hold what the lessons promise', () => {
  const wrong = proof(faulty()).filter(x => x.level === 'wrong');
  assert.equal(wrong.length, 3); assert.equal(wrong.filter(x => x.fix?.say === 'Change to 143').length, 1);
  assert.equal(proof(sampleProject()).length, 0);
  assert.equal(comesNext(sampleProject(), [nextQuarter()]).name, 'Sample attendance');
  assert.equal(nextQuarter().rows[0][2], 151);
});
test('each page gets the lesson that belongs to it', () => {
  for (const view of ['builder', 'church', 'territory', 'board', 'studio', 'sources']) assert.equal(nextFor(view).view, view);
  assert.equal(nextFor('account'), undefined);
  for (const lesson of LESSONS.filter(x => x.view === 'builder')) assert.ok(lesson.practice, 'a lesson in Builder never works on real slides');
});
