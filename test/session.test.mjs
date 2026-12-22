import assert from 'node:assert/strict';
import test from 'node:test';
import {
  HEADER, createState, ingest, reconcile, reviewWeek, submitFieldQuarter, approveQuarter,
  exportSession, importSession,
} from '../web/model.mjs';

const csv = (...rows) => [HEADER, ...rows].join('\n');
const row = (reporter, event, count, date = '2026-07-18', church = 'c', mission = 'm', union = 'u') =>
  [date, church, mission, union, 'baptism', reporter, event, count].join(',');

function approvedState() {
  const state = createState();
  ingest(state, csv(row('register', 'evt-1', 1), row('register', 'evt-2', 1), row('youth', '', 2)));
  const [group] = reconcile(state);
  reviewWeek(state, group.id);
  submitFieldQuarter(state, group.fieldQuarterId, true);
  approveQuarter(state, group.quarterId, true);
  return state;
}

test('a backup restores rows, reviews and approvals', () => {
  const state = approvedState();
  const { state: restored, dropped } = importSession(exportSession(state));
  assert.equal(dropped, 0);
  assert.deepEqual(restored.rows, state.rows);
  assert.deepEqual([...restored.reviews], [...state.reviews]);
  assert.deepEqual([...restored.fieldSubmissions], [...state.fieldSubmissions]);
  assert.deepEqual([...restored.approvals], [...state.approvals]);
  assert.equal(restored.history[0].label, 'Session restored');
});

test('a backup cannot approve work that the rows do not support', () => {
  const state = approvedState();
  const data = JSON.parse(exportSession(state));
  data.reviews = [];
  const { state: restored, dropped } = importSession(JSON.stringify(data));
  assert.equal(dropped, 2);
  assert.equal(restored.reviews.size, 0);
  assert.equal(restored.fieldSubmissions.size, 0);
  assert.equal(restored.approvals.size, 0);
  const forged = JSON.parse(exportSession(createState()));
  forged.approvals = ['u|2026 Q3'];
  assert.equal(importSession(JSON.stringify(forged)).state.approvals.size, 0);
});

test('restored rows go through the same import checks', () => {
  const data = JSON.parse(exportSession(createState()));
  data.rows = [row('register', 'evt-1', 2)];
  assert.throws(() => importSession(JSON.stringify(data)), /Row 2/);
});

test('other files are refused', () => {
  assert.throws(() => importSession('{"format":"something-else","schemaVersion":1}'), /not an Open Knots session/);
  assert.throws(() => importSession('not json'), /not an Open Knots session/);
  assert.throws(() => importSession(JSON.stringify({ format: 'open-knots-session', schemaVersion: 1, rows: 'x' })), /damaged/);
  assert.throws(() => importSession('x'.repeat(4_000_001)), /larger than 4 MB/);
});

test('a backup larger than one import file is restored', () => {
  const state = createState(), long = 'a-long-church-name-that-fills-the-file';
  for (let part = 0; part < 4; part++) {
    ingest(state, csv(...Array.from({ length: 2500 }, (_, i) => row('register', 'evt-' + part + '-' + i, 1, '2026-07-18', long, long, long))));
  }
  const saved = exportSession(state);
  assert.ok(saved.length > 512_000);
  assert.equal(importSession(saved).state.rows.length, 10000);
});
