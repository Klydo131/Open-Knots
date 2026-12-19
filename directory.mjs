const orgMastApi = 'https://orgmast.adventist.info/api/orgmast';
const directorySource = orgMastApi + '/period-structure?IncludeAll=true';
const refreshInterval = 60_000;

const selectedInstitutions = [
  {
    id: 10001,
    type: 'ETBG',
    sector: 'Education',
    locality: 'Silang, Cavite',
    locationUrl: 'https://www.aiias.edu/about-aiias/aiias-location/',
  },
  {
    id: 13429,
    type: 'ETBG',
    sector: 'Education',
    locality: 'Silang, Cavite',
    locationUrl: 'https://www.aup.edu.ph/?page_id=6457',
  },
  {
    id: 13425,
    type: 'MH',
    sector: 'Healthcare',
    locality: 'Puerto Princesa City, Palawan',
    locationUrl: 'https://adventisthealth.ph/location/adventist-hospital-palawan',
  },
  {
    id: 13426,
    type: 'P',
    sector: 'Publishing',
    locality: 'Silang, Cavite',
    locationUrl: 'https://www.pphadventist.com/contact',
  },
];

export function philippineDirectory(payload) {
  if (!Array.isArray(payload?.items) || payload.items.length !== payload.totalCount) {
    throw new Error('Incomplete directory response.');
  }
  const byId = new Map();
  const codes = new Set();
  const period = payload.items[0]?.periodId;
  if (!Number.isSafeInteger(period) || period <= 0) throw new Error('Missing directory period.');
  for (const item of payload.items) {
    if (!Number.isSafeInteger(item?.structureId) || item.structureId <= 0 ||
        typeof item.code !== 'string' || !/^[A-Z0-9-]{1,24}$/.test(item.code) ||
        typeof item.structureName !== 'string' || !item.structureName.trim() || item.structureName.length > 180 ||
        item.periodId !== period || byId.has(item.structureId) || codes.has(item.code)) {
      throw new Error('Unrecognized or ambiguous directory records.');
    }
    byId.set(item.structureId, item);
    codes.add(item.code);
  }
  const organizations = [];
  for (const item of byId.values()) {
    if (item.countryLocated !== 'PH' || ![2, 3].includes(item.structureLevel)) continue;
    const parent = byId.get(item.parentStructureId);
    if (!parent || parent.structureLevel !== item.structureLevel - 1) {
      throw new Error('Unrecognized directory hierarchy.');
    }
    organizations.push({
      id: item.structureId,
      code: item.code,
      name: item.structureName,
      level: item.structureLevel,
      parentId: parent.structureId,
      parentName: parent.structureName,
    });
  }
  if (!organizations.length) throw new Error('No Philippine directory records.');
  organizations.sort((a, b) => a.level - b.level || a.name.localeCompare(b.name, 'en'));
  return { period, organizations };
}

async function fetchJson(url, maxBytes) {
  const response = await fetch(url, {
    headers: { Accept: 'application/json' },
    redirect: 'error',
    signal: AbortSignal.timeout(6500),
  });
  if (!response.ok || !response.body || !/^application\/json(?:;|$)/i.test(response.headers.get('content-type') ?? '') ||
      Number(response.headers.get('content-length')) > maxBytes) {
    await response.body?.cancel();
    throw new Error('Directory unavailable.');
  }
  let size = 0;
  const chunks = [];
  for await (const chunk of response.body) {
    size += chunk.byteLength;
    if (size > maxBytes) throw new Error('Directory response exceeds the limit.');
    chunks.push(chunk);
  }
  const json = new TextDecoder('utf-8', { fatal: true }).decode(Buffer.concat(chunks, size));
  return JSON.parse(json);
}

function printableName(value) {
  return typeof value === 'string' && value.length <= 180 &&
    value.trim().length > 0 && !/[\p{C}\p{Zl}\p{Zp}]/u.test(value);
}

async function loadInstitution({ id, type, sector, locality, locationUrl }) {
  const record = await fetchJson(orgMastApi + '/entity-lookup/' + id, 32 * 1024);
  if (record?.id !== id || record.entityTypeCode !== type ||
      record.activeState !== 1 || record.visibleState !== 1 ||
      !Number.isSafeInteger(record.orgUnitId) || record.orgUnitId <= 0 ||
      !printableName(record.entityName) || !printableName(record.orgUnitName)) {
    throw new Error('Unexpected institution record.');
  }
  return {
    id,
    name: record.entityName.trim(),
    sector,
    locality,
    orgUnitName: record.orgUnitName.trim(),
    locationUrl,
  };
}

function cachedSnapshot(load) {
  let cached;
  let pending;

  return () => {
    if (pending) return pending;
    if (cached && Date.now() - Date.parse(cached.fetchedAt) < refreshInterval) return cached;
    pending = load()
      .then(result => {
        cached = { ...result, fetchedAt: new Date().toISOString() };
        return cached;
      })
      .catch(error => {
        if (cached) return { ...cached, stale: true };
        throw error;
      })
      .finally(() => { pending = undefined; });
    return pending;
  };
}

export const getDirectory = cachedSnapshot(async () =>
  philippineDirectory(await fetchJson(directorySource, 2 * 1024 * 1024)));

export const getInstitutions = cachedSnapshot(async () => {
  const results = await Promise.allSettled(selectedInstitutions.map(loadInstitution));
  return { institutions: results.map(result => {
    if (result.status === 'rejected') throw result.reason;
    return result.value;
  }) };
});
