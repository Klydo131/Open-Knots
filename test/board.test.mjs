import test from 'node:test';
import assert from 'node:assert/strict';
import { tileMeasures } from '../web/history.mjs';

test('the board opens with what leaders ask for first, and the open figure is always among them', () => {
  const all = ['transfer_in', 'baptism', 'death', 'dropped', 'missing', 'membership', 'churches'];
  assert.deepEqual(tileMeasures(all, 'baptism'), ['membership', 'churches', 'baptism', 'transfer_in', 'death']);
  assert.deepEqual(tileMeasures(all, 'missing'), ['membership', 'churches', 'baptism', 'transfer_in', 'missing']);
  assert.deepEqual(tileMeasures(['tithes'], 'tithes'), ['tithes']);
});
