import assert from 'node:assert/strict';
import test from 'node:test';
import { HEADER, parseImport } from '../web/model.mjs';

const good = '2026-07-18,c,m,u,baptism,register,evt-1,1';

test('blank and comma-only rows from spreadsheets are skipped', () => {
  const rows = parseImport([HEADER, good, '', ',,,,,,,', '"","","","","","","",""', good.replace('evt-1', 'evt-2'), ',,,,,,,'].join('\r\n'));
  assert.deepEqual(rows.map(row => row.eventRef), ['evt-1', 'evt-2']);
});

test('row numbers still match the file after skipped rows', () => {
  assert.throws(() => parseImport([HEADER, good, ',,,,,,,', 'bad'].join('\n')), /^Error: Row 4 · /);
});

test('a file of only blank rows is still refused', () => {
  assert.throws(() => parseImport([HEADER, ',,,,,,,', ''].join('\n')), /Provide 1 to 5,000 rows/);
});
