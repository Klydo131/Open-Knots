import assert from 'node:assert/strict';
import test from 'node:test';
import { HEADER, parseImport, splitFields } from '../web/model.mjs';

const plain = '2026-07-18,c,m,u,baptism,register,evt-1,1';
const quoted = plain.split(',').map(value => '"' + value + '"').join(',');
const quotedHeader = HEADER.split(',').map(value => '"' + value + '"').join(',');

test('a file with every cell quoted reads the same as a plain file', () => {
  const expected = parseImport([HEADER, plain].join('\n'));
  assert.deepEqual(parseImport([quotedHeader, quoted].join('\r\n')), expected);
  assert.deepEqual(parseImport('\uFEFF' + [quotedHeader, quoted].join('\r\n') + '\r\n'), expected);
});

test('an empty quoted event reference is still blank', () => {
  const zero = '"2026-07-18","c","m","u","baptism","register","","0"';
  assert.equal(parseImport([HEADER, zero].join('\n'))[0].eventRef, '');
});

test('quoting cannot smuggle a comma or a quote past validation', () => {
  assert.throws(() => parseImport([HEADER, plain.replace('evt-1', '"evt,1"')].join('\n')), /Row 2/);
  assert.throws(() => parseImport([HEADER, plain.replace(',c,', ',"c""x",')].join('\n')), /Row 2/);
});

test('malformed quotes are rejected with the row number', () => {
  for (const line of ['"2026-07-18,c,m,u,baptism,register,evt-1,1', '"2026-07-18"x,c,m,u,baptism,register,evt-1,1', '2026-07-18,c",m,u,baptism,register,evt-1,1']) {
    assert.throws(() => parseImport([HEADER, line].join('\n')), /Row 2 · Check the quotation marks/);
  }
});

test('splitFields handles doubled quotes and empty fields', () => {
  assert.deepEqual(splitFields('a,"b ""c""",,"d"'), ['a', 'b "c"', '', 'd']);
  assert.equal(splitFields('"open'), null);
});
