import test from 'node:test';
import assert from 'node:assert/strict';
import { SMALL, clashes, cleanPrivate, personColumns, publicCopy, sampleRegister } from '../web/private.mjs';
import { writeKey } from '../web/store.mjs';

const people = groups => ({ name: 'R', columns: ['Name', 'Town', 'Gift'], rows: Object.entries(groups).flatMap(([town, gifts]) => gifts.map((gift, i) => ['Person ' + town + i, town, gift])) }), ones = n => Array(n).fill(10);
const copy = (table, more) => publicCopy(table, { person: [0], by: 1, ...more });

test('a public copy has no row, no name and no group under five', () => {
  const x = sampleRegister(), { table, together } = publicCopy(x.table, { ...x, by: 1 }), words = JSON.stringify(table);
  for (const [name] of x.table.rows) assert.ok(!words.includes(name));
  assert.ok(table.rows.every(([, n]) => n >= SMALL)); assert.equal(together, 3);
  assert.ok(!words.includes('Far Island') && !words.includes('North Pass'));
  assert.equal(table.rows.reduce((a, [, n]) => a + n, 0), x.table.rows.length);
});
test('one small group takes a larger one with it, so the total does not give it away', () => {
  assert.deepEqual(copy(people({ A: ones(20), B: ones(9), C: ones(2) })).table.rows, [['A', 20], ['Small groups together (2)', 11]]);
  assert.throws(() => copy(people({ A: ones(3) })), /Too few people/);
});
test('many gifts of one person are one person', () => {
  const table = { name: 'G', columns: ['Name', 'Town', 'Gift'], rows: [...Array(52)].map(() => ['Ana', 'A', 100]) };
  assert.throws(() => copy(table), /Too few people/); assert.throws(() => copy(table, { what: 2 }), /Too few people/);
});
test('a sum never shows what one large giver gave', () => {
  const table = people({ A: [9000, 1, 1, 1, 1, 1], B: ones(30), C: ones(2000) }), rows = copy(table, { what: 2 }).table.rows;
  assert.ok(!rows.some(([name]) => name === 'A'));
  assert.throws(() => copy(people({ A: [9000, 1, 1, 1, 1, 1], B: ones(8) }), { what: 2 }), /more than half/);
});
test('a column that points to a person cannot leave, also when nobody marked it', () => {
  const table = { name: 'T', columns: ['A', 'B', 'C'], rows: [...Array(12)].map((_, i) => ['x', 'ana' + (i % 2) + '@example.org', '0917 123 456' + (i % 2)]) };
  for (const by of [1, 2]) assert.throws(() => publicCopy(table, { by }), /never leaves/);
  assert.throws(() => copy(people({ A: ones(9) }), { by: 0 }), /never leaves/);
});
test('the app finds names and contact details, and leaves places and counts alone', () => {
  const found = (columns, ...rows) => personColumns({ columns, rows }, false).map(x => columns[x.i]);
  assert.deepEqual(found(['Church name', 'Members', 'Full Name', 'Date of birth', 'Quarter', 'Pangalan', 'Address'], ['a', 1, 'b', 'c', 'd', 'e', 'f']), ['Full Name', 'Date of birth', 'Pangalan', 'Address']);
  assert.deepEqual(personColumns({ columns: ['X'], rows: [['Call +63 917 123 4567']] })[0].sure, true);
  assert.deepEqual(personColumns({ columns: ['X'], rows: [['2026-0917']] }), []);
});
test('totals of churches: a count of 1 to 4 is put together, zero stays zero', () => {
  const table = { name: 'T', columns: ['Church', 'Baptisms'], rows: [['Hope', 12], ['Grace', 1], ['River', 0], ['Hill', 7]] };
  assert.deepEqual(publicCopy(table, { kind: 'totals', by: 0, what: 1 }).table.rows, [['Hope', 12], ['River', 0], ['Small groups together (2)', 8]]);
  assert.throws(() => publicCopy(table, { kind: 'totals', by: 0 }), /figures/);
  assert.throws(() => copy(people({ A: [900], B: [800] }), { kind: 'totals', what: 2 }), /no column about a person/);
});
test('random tables: nothing small ever comes out, and nothing is lost', () => {
  let seed = 7; const any = n => (seed = seed * 48271 % 2147483647) % n;
  for (let k = 0; k < 400; k++) {
    const table = people(Object.fromEntries([...Array(1 + any(7))].map((_, i) => ['T' + i, [...Array(1 + any(14))].map(() => any(500))])));
    for (const what of [-1, 2]) try {
      const { rows } = copy(table, { what }).table;
      assert.equal(rows.reduce((a, [, n]) => a + n, 0), table.rows.reduce((a, r) => a + (what < 0 ? 1 : r[2]), 0));
      if (what < 0) assert.ok(rows.every(([, n]) => n >= SMALL));
    } catch (error) { assert.match(error.message, /Too few people/); }
  }
});
test('the same figure grouped in two ways is told, because the two can be subtracted', () => {
  assert.equal(clashes([{ by: 1, what: -1 }], { by: 3, what: -1 }).length, 1);
  assert.equal(clashes([{ by: 1, what: -1 }], { by: 1, what: -1 }).length + clashes([{ by: 1, what: 2 }], { by: 3, what: -1 }).length, 0);
});
test('private figures cannot be kept without an account, whatever page asks', async () => {
  for (const key of ['private', 'public']) await assert.rejects(writeKey(key, []), /only with an account/);
  assert.deepEqual(cleanPrivate([{ id: 'x', table: { name: 'a', columns: ['b'], rows: [[{}]] } }, null, 5]), []);
});
