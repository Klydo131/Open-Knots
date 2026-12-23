// Which towns of a territory have a church, a company or a care group, and which nobody has answered for. No page and no network here.
// A town never says where a member lives, and an unanswered town is never counted as an empty one.
import { PLACES } from './places.mjs';
import { cellValue } from './table.mjs';

export const STATES = { church: 'Church or company', group: 'Care group only', none: 'None that we know of', unsaid: 'Not answered yet' };
export const COUNTS = { churches: 'Churches', companies: 'Companies', groups: 'Care groups' };
const byCode = new Map(PLACES.map(p => [p.code, p])), key = s => String(s ?? '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/\b(city|municipality) of\b|\bcity\b/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
const byName = Map.groupBy ? Map.groupBy(PLACES, p => key(p.name)) : PLACES.reduce((m, p) => m.set(key(p.name), [...m.get(key(p.name)) ?? [], p]), new Map());
export const placeOf = code => byCode.get(code);
export const sorted = list => [...list].sort((a, b) => a.name.localeCompare(b.name, 'en'));
export const fieldsOf = () => [...new Set(PLACES.map(p => p.field))];
export const provincesOf = field => [...new Set(PLACES.filter(p => !field || p.field === field).map(p => p.province))].sort();
export const within = (field, province) => PLACES.filter(p => (!field || p.field === field) && (!province || p.province === province));

export function stateOf(town) {
  if (!town) return 'unsaid';
  if (town.churches || town.companies) return 'church';
  if (town.groups || town.places?.length || town.reached) return 'group';
  return town.none || Object.keys(COUNTS).every(k => town[k] === 0) ? 'none' : 'unsaid';
}
// Named barangays and a bare count can both be known. The larger one is used, because names may be left out on purpose.
export const reachedIn = town => Math.max(town?.places?.length ?? 0, town?.reached ?? 0);
export function summary(towns, list) {
  const count = { church: 0, group: 0, none: 0, unsaid: 0 }, people = { ...count };
  let barangays = 0, reached = 0;
  for (const p of list) { const state = stateOf(towns[p.code]); count[state]++; people[state] += p.people; if (state !== 'unsaid') { barangays += p.barangays.length; reached += reachedIn(towns[p.code]); } }
  const largest = list.filter(p => stateOf(towns[p.code]) === 'none').sort((a, b) => b.people - a.people);
  return { count, people, barangays, reached, largest, total: list.length };
}

const HEAD = ['Town code', 'Town', 'Province', 'Mission', 'Population 2024', 'Answer', ...Object.values(COUNTS), 'Barangays reached', 'Barangays'];
// Names of barangays go in only when someone asks for them.
export function townTable(towns, list, names = false) {
  const said = sorted(list).filter(p => stateOf(towns[p.code]) !== 'unsaid');
  return { name: 'Territory', columns: [...HEAD, ...(names ? ['Barangay names'] : [])], rows: said.map(p => { const t = towns[p.code]; return [p.code, p.name, p.province, p.field, p.people, STATES[stateOf(t)], ...Object.keys(COUNTS).map(k => t[k] ?? null), reachedIn(t) || null, p.barangays.length, ...(names ? [(t.places ?? []).join('; ')] : [])]; }) };
}
// Made-up answers must never be counted with real ones, whatever the file is called later.
export const markSample = t => ({ ...t, columns: [...t.columns, 'Sample'], rows: t.rows.map(row => [...row, 'Made up']) });
// Reads one table back, by code or by town and province, and says what it could not place.
export function readTowns(table) {
  const heads = table.columns.map(key), at = (...names) => { for (const name of names) { const i = heads.indexOf(name); if (i >= 0) return i; } return -1; }, columns = { code: at('town code', 'code', 'psgc'), town: at('town', 'municipality', 'city municipality', 'municipality city'), province: at('province'), answer: at('answer', 'status'), churches: at('churches', 'church'), companies: at('companies', 'company'), groups: at('care groups', 'care group'), reached: at('barangays reached'), places: at('barangay names') };
  if (columns.code < 0 && columns.town < 0) throw new Error('This file has no Town code or Town column.');
  if (at('sample') >= 0) throw new Error('This file is a sample. Its answers are made up, so they were not added.');
  const towns = {}, faults = [];
  table.rows.forEach((row, n) => {
    const cell = name => columns[name] < 0 ? null : row[columns[name]] ?? null, say = text => faults.push('Row ' + (n + 2) + ': ' + text);
    if (row.every(v => v === null || v === '')) return;
    // A spreadsheet drops the zero in front of a code.
    const code = String(cell('code') ?? '').replace(/\D/g, '').padStart(10, '0'), named = (byName.get(key(cell('town'))) ?? []).filter(p => !cell('province') || key(p.province) === key(cell('province'))), p = byCode.get(code) ?? (named.length === 1 ? named[0] : null);
    if (!p) return say(named.length > 1 ? 'several provinces have a town with this name, so add its province.' : 'this town is not in the list.');
    const town = {}, answer = key(cell('answer'));
    for (const name of [...Object.keys(COUNTS), 'reached']) {
      const raw = cellValue(cell(name));
      if (raw === null) continue;
      if (!Number.isSafeInteger(raw) || raw < 0 || raw > 9999 || name === 'reached' && raw > p.barangays.length) say('the figure for ' + (COUNTS[name] ?? 'Barangays reached') + ' cannot be right.'); else town[name] = raw;
    }
    const known = new Map(p.barangays.map(b => [key(b), b])), listed = String(cell('places') ?? '').split(';').map(s => s.trim()).filter(Boolean), places = listed.map(b => known.get(key(b))).filter(Boolean);
    if (places.length < listed.length) say('barangay names that are not in the list for ' + p.name + ': ' + (listed.length - places.length) + '.');
    if (places.length) town.places = [...new Set(places)].sort();
    if (stateOf(town) === 'unsaid' && answer.startsWith('none')) town.none = true;
    if (stateOf(town) === 'unsaid' && (town.churches === 0 || answer && answer !== 'not answered yet')) say('write how many churches, companies or care groups there are.');
    if (stateOf(town) !== 'unsaid') towns[p.code] = p.code in towns ? join(towns[p.code], town) : town;
  });
  return { towns, faults };
}
// Two files about one town: barangays are put together and the higher count stays, whichever file came first. Counts that differ are named, for a person to settle.
function join(a, b) {
  const both = {}, places = [...new Set([...a.places ?? [], ...b.places ?? []])].sort();
  for (const name of [...Object.keys(COUNTS), 'reached']) if (a[name] != null || b[name] != null) both[name] = Math.max(a[name] ?? 0, b[name] ?? 0);
  if (places.length) both.places = places;
  if (stateOf(both) === 'unsaid' && (a.none || b.none)) both.none = true;
  return both;
}
export function merge(towns, more) {
  const next = { ...towns }, differ = [];
  for (const [code, town] of Object.entries(more)) {
    const old = next[code];
    if (old && (Object.keys(COUNTS).some(k => old[k] != null && town[k] != null && old[k] !== town[k]) || (stateOf(old) === 'none') !== (stateOf(town) === 'none'))) differ.push(byCode.get(code).name);
    next[code] = old ? join(old, town) : town;
  }
  return { towns: next, differ };
}
// What is kept on the device may be old or damaged, so only what is known is taken.
export function openTowns(raw) {
  const towns = {}, whole = (v, most) => Number.isSafeInteger(v) && v >= 0 && v <= most;
  for (const [code, t] of Object.entries(raw && typeof raw === 'object' ? raw : {})) {
    const p = byCode.get(code);
    if (!p || !t || typeof t !== 'object') continue;
    const town = Object.fromEntries(Object.keys(COUNTS).filter(k => whole(t[k], 9999)).map(k => [k, t[k]]));
    if (whole(t.reached, p.barangays.length)) town.reached = t.reached;
    if (Array.isArray(t.places)) town.places = p.barangays.filter(b => t.places.includes(b));
    if (t.none === true) town.none = true;
    towns[code] = town;
  }
  return towns;
}
// Made up by a fixed rule from the town codes. It says nothing about any real town.
export function sampleTowns() {
  const towns = {};
  PLACES.forEach((p, i) => {
    const n = (Number(p.code.slice(2, 7)) * 7919 + i * 104729) % 100, some = most => p.barangays.filter((_, k) => (k * 31 + n) % 11 < most);
    if (n < 46) towns[p.code] = { churches: 1 + n % 3, companies: n % 2, groups: 2 + n % 7, places: some(3) };
    else if (n < 62) towns[p.code] = { groups: 1 + n % 3, places: some(1) };
    else if (n < 84) towns[p.code] = { none: true };
  });
  return towns;
}
