import assert from 'node:assert/strict';
import test from 'node:test';
import { getDirectory, philippineDirectory } from '../directory.mjs';
import { mappedOffices } from '../web/directory-map.mjs';

const record = (structureId, code, structureName, structureLevel, parentStructureId, countryLocated) =>
  ({ periodId: 1, structureId, code, structureName, structureLevel, parentStructureId, countryLocated });
const division = record(1, 'DIV', 'Division', 1, null, 'XX');
const union = record(2, 'UNION', 'Union', 2, 1, 'PH');
const field = record(54621, 'CAVE', 'Field', 3, 2, 'PH');
const unrelated = record(3, 'OTHER', 'Other', 2, 1, 'XX');
const payload = (...items) => ({ totalCount: items.length, items });

test('projects Philippine unions and local fields with parent names and no extra fields', () => {
  assert.deepEqual(philippineDirectory(payload(division, unrelated, { ...field, ignored: true }, union)), {
    period: 1,
    organizations: [
      { id: 2, code: 'UNION', name: 'Union', level: 2, parentId: 1, parentName: 'Division' },
      { id: 54621, code: 'CAVE', name: 'Field', level: 3, parentId: 2, parentName: 'Union' },
    ],
  });
});

test('rejects incomplete, ambiguous or inconsistent snapshots', () => {
  assert.throws(() => philippineDirectory({ items: [division, union], totalCount: 3 }), /Incomplete/);
  assert.throws(() => philippineDirectory(payload(division, union, { ...field, code: union.code })), /ambiguous/);
  assert.throws(() => philippineDirectory(payload(division, union, { ...field, periodId: 2 })), /ambiguous/);
  assert.throws(() => philippineDirectory(payload(division, field)), /hierarchy/);
});

test('office points require matching structure ID and code', () => {
  const { organizations } = philippineDirectory(payload(division, union, field));
  assert.deepEqual(mappedOffices(organizations).map(office => office.code), ['CAVE']);
  assert.deepEqual(mappedOffices([{ ...organizations[1], code: 'OTHER' }]), []);
  assert.deepEqual(mappedOffices([{ ...organizations[1], id: 123 }]), []);
});

test('shares a refresh, caches a good snapshot and marks it stale after an outage', async context => {
  const request = context.mock.method(globalThis, 'fetch', async () => Response.json(payload(division, union, field)));
  const first = getDirectory();
  assert.equal(getDirectory(), first);
  const snapshot = await first;
  assert.deepEqual(getDirectory(), snapshot);
  assert.equal(request.mock.callCount(), 1);
  const [url, options] = request.mock.calls[0].arguments;
  assert.equal(url, 'https://orgmast.adventist.info/api/orgmast/period-structure?IncludeAll=true');
  assert.equal(options.body, undefined);

  context.mock.method(Date, 'now', () => Date.parse(snapshot.fetchedAt) + 61_000);
  request.mock.mockImplementation(async () => Response.json({}, { status: 503 }));
  assert.deepEqual(await getDirectory(), { ...snapshot, stale: true });
  assert.equal(request.mock.callCount(), 2);
});
