import test from 'node:test';
import assert from 'node:assert/strict';
import { toCsv } from '../web/table.mjs';
import { buildHistory } from '../web/history.mjs';

test('text that a spreadsheet would run as a formula stays text', () => {
  const lines = toCsv({ columns: ['a'], rows: [[' =1+1'], ['\r=1+1'], ['Grace;=1+1'], [-5], ['ok']] });
  assert.match(lines, /' =1\+1/); assert.match(lines, /"'\r=1\+1"/); assert.match(lines, /"Grace;=1\+1"/); assert.match(lines, /\r\n-5\r\nok/);
});
test('a report with thousands of columns is refused quickly', () => {
  const columns = ['Period', 'Organization', ...Array.from({ length: 16000 }, (_, i) => 'c' + i)], start = performance.now();
  const h = buildHistory([{ name: 'x.csv', when: 1, tables: [{ name: 'CSV', columns, rows: [['2026 Q1', 'N', ...Array(16000).fill('1')]] }] }]);
  assert.match(h.issues[0].text, /up to 200 columns/); assert.ok(performance.now() - start < 2000);
});
