import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { VERSION, cleanNote, deviceName, faultName, joinNotes, noteText, notesTable, readNotes, stepName, sumNotes } from '../web/notes.mjs';
import { makeTable, parseDelimited, toCsv } from '../web/table.mjs';
const read = file => readFileSync(new URL('../' + file, import.meta.url), 'utf8'), note = (page, kind, ease, happened = '') => cleanNote({ date: '2026-12-23', page, kind, ease, happened });

test('a note never picks up a name or a line of a file by itself', () => {
  assert.equal(stepName('Send the totals of Hope Church'), 'a button'); assert.equal(stepName('Naic'), 'a button'); assert.equal(stepName(' Make slides '), 'Make slides');
  let error; try { JSON.parse('Hope Church, Ana Cruz'); } catch (e) { error = e; }
  assert.doesNotMatch(faultName(error), /Hope|Ana/); assert.match(faultName(error), /^SyntaxError/);
  assert.equal(faultName({ name: 'Ana Cruz', stack: 'Ana Cruz\n at x (http://127.0.0.1:4876/board.mjs:12:3)' }), 'Error at board.mjs:12:3'); assert.equal(faultName(undefined), 'Error');
  assert.equal(deviceName('Mozilla/5.0 (Linux; Android 14; SM-A057F Build/UP1A) Chrome/130.0.1 Mobile', 390, 844), 'Chrome, Android, phone size, upright');
});
test('every button that a note may name is still in the app, and the version is right', () => {
  const app = readdirSync(new URL('../web/', import.meta.url)).filter(f => /\.mjs$/.test(f) && f !== 'notes.mjs').map(f => read('web/' + f)).join('');
  for (const [, name] of read('web/notes.mjs').match(/KNOWN = new Set\(\[(.*?)\]\)/s)[1].matchAll(/'([^']+)'/g)) assert.ok(app.includes("'" + name + "'"), name);
  assert.equal(VERSION, JSON.parse(read('package.json')).version);
});
test('notes travel as a table and come back the same, and formulas stay words', () => {
  const notes = [note('Builder', 'Hard to understand', 'Hard', '=HYPERLINK("x")\nsecond line, with "quotes"'), note('My church', 'An idea', '', 'Tagalog')], back = readNotes(makeTable('N', parseDelimited(toCsv(notesTable(notes)))));
  assert.deepEqual(back, notes); assert.equal(joinNotes(notes, back).length, 2);
  assert.match(noteText(notes[0]), /Page: Builder\nKind: Hard/);
  assert.throws(() => readNotes(makeTable('N', [['Name', 'Tithe'], ['a', 1]])), /not a file of feedback/);
  assert.equal(cleanNote({ page: 'x' }), null); assert.equal(cleanNote({ happened: 'a', ease: '<img>', kind: 'x' }).ease, '');
});
test('the page where most people struggle comes first', () => {
  const sum = sumNotes([note('Studio', 'This helped me', 'Easy'), note('Studio', 'An idea', 'Easy', 'b'), note('Studio', 'An idea', '', 'c'), note('Territory', 'Something is wrong', 'Very hard')]);
  assert.deepEqual(sum.map(p => [p.page, p.notes, p.wrong, p.hard, p.rated]), [['Territory', 1, 1, 1, 1], ['Studio', 3, 0, 0, 2]]);
});
test('nothing in the feedback page sends by itself', () => {
  const code = read('web/feedback.mjs') + read('web/notes.mjs');
  assert.doesNotMatch(code, /fetch\(|sendBeacon|XMLHttpRequest|WebSocket|new Image/); assert.equal(code.match(/open\(at/g).length, 1); assert.match(code, /if \(confirm\([^]*?open\(at/);
});
