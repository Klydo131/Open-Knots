import assert from 'node:assert/strict';
import test from 'node:test';
import { getInstitutions } from '../directory.mjs';

const types = new Map([[10001, 'ETBG'], [13429, 'ETBG'], [13425, 'MH'], [13426, 'P']]);
const source = 'https://orgmast.adventist.info/api/orgmast/entity-lookup/';
const record = (id, name = 'Institution ' + id) => ({
  id,
  entityTypeCode: types.get(id),
  activeState: 1,
  visibleState: 1,
  orgUnitId: id === 10001 ? 10010 : 1008741,
  orgUnitName: id === 10001 ? 'General Conference' : 'Southern Luzon Philippine Union Mission',
  entityName: name,
  email: 'private@example.invalid',
  locationUrl: 'https://example.invalid',
});

test('loads only the selected public institutions and preserves the full snapshot when validation fails', async context => {
  let override;
  const request = context.mock.method(globalThis, 'fetch', async url => {
    assert.ok(url.startsWith(source));
    const id = Number(url.slice(source.length));
    assert.ok(types.has(id));
    return Response.json({ ...record(id), ...(id === 13425 ? override : {}) });
  });

  override = { id: 1 };
  await assert.rejects(getInstitutions(), /Unexpected institution record/);
  assert.equal(request.mock.callCount(), 4);

  override = undefined;
  const first = getInstitutions();
  assert.equal(getInstitutions(), first);
  const snapshot = await first;
  assert.equal(request.mock.callCount(), 8);
  assert.deepEqual(request.mock.calls.slice(4).map(call => call.arguments[0]),
    [...types.keys()].map(id => source + id));
  assert.deepEqual(snapshot.institutions.map(item => [item.id, item.sector]), [
    [10001, 'Education'],
    [13429, 'Education'],
    [13425, 'Healthcare'],
    [13426, 'Publishing'],
  ]);
  assert.deepEqual(snapshot.institutions[0], {
    id: 10001,
    name: 'Institution 10001',
    sector: 'Education',
    locality: 'Silang, Cavite',
    orgUnitName: 'General Conference',
    locationUrl: 'https://www.aiias.edu/about-aiias/aiias-location/',
  });
  assert.equal(snapshot.institutions[2].locality, 'Puerto Princesa City, Palawan');
  assert.equal(snapshot.institutions[2].orgUnitName, 'Southern Luzon Philippine Union Mission');
  assert.equal(getInstitutions(), snapshot);
  assert.equal(request.mock.callCount(), 8);

  context.mock.method(Date, 'now', () => Date.parse(snapshot.fetchedAt) + 61_000);
  for (const invalid of [
    { entityTypeCode: 'ETBG' },
    { activeState: 0 },
    { visibleState: 0 },
    { orgUnitId: 0 },
    { orgUnitName: 'Line\nbreak' },
    { entityName: 'X'.repeat(181) },
  ]) {
    override = invalid;
    assert.deepEqual(await getInstitutions(), { ...snapshot, stale: true });
  }

  override = { entityName: 'Refreshed hospital name' };
  const updated = await getInstitutions();
  assert.equal(updated.institutions[2].name, 'Refreshed hospital name');
  assert.equal(updated.stale, undefined);
});
