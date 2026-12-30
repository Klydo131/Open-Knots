// An open test for checkers that compare words with figures. Run: node tools/proof_bench.mjs
// True sentences must stay unmarked. Sentences with one planted mistake must be found. All names and figures are made up.
// The sentences are ours, so the result says how well the rules do what they promise, not how well they do on every slide in the world.
import { readFileSync } from 'node:fs';
import { proofSlide } from '../web/proof.mjs';
import { makeTable } from '../web/table.mjs';
import { dataItem, textItem } from '../web/project.mjs';

let seed = 7;
const roll = n => { seed = seed * 1103515245 + 12345 & 0x7fffffff; return seed % n; }, one = list => list[roll(list.length)], say = n => n.toLocaleString('en');
const PLACES = ['Hope', 'Grace', 'Riverside', 'Hillview', 'New Hope', 'San Isidro', 'Bethel', 'Santa Cruz', 'Mabini', 'Eastgate'], YEARS = ['2021', '2022', '2023', '2024', '2025', '2026'];
const mix = list => list.map(x => [roll(1e6), x]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
const figures = (count, top) => { const all = new Set(); while (all.size < count) all.add(20 + roll(top)); return [...all]; };
const places = () => { const names = mix(PLACES).slice(0, 4 + roll(5)), a = figures(names.length, 900), b = figures(names.length, 400); return makeTable('Sample', [['Church', 'Attendance', 'Visitors'], ...names.map((x, i) => [x, a[i], b[i]])]); };
const years = way => { const v = figures(YEARS.length, 5000).sort((a, b) => way * (a - b)); return makeTable('Sample', [['Year', 'Members'], ...YEARS.map((x, i) => [x, v[i]])]); };
const swap = n => { const s = String(n), i = [...s].findIndex((c, k) => k && s[k + 1] && c !== s[k + 1]), at = i < 0 ? 0 : i; return Number(s.slice(0, at) + s[at + 1] + s[at] + s.slice(at + 2)); };
export const marks = (table, text) => proofSlide({ theme: 'Dawn', tables: [table] }, { items: [textItem('Title', { text, size: 40 }), { ...dataItem('chart', table), values: [table.columns[1]] }] }).filter(x => x.level !== 'better');

const TRUE = {
  'one figure': t => { const r = one(t.rows); return `${r[0]} welcomed ${say(r[1])} people.`; },
  total: t => `Together we were ${say(t.rows.reduce((s, r) => s + r[1], 0))} on Sabbath.`,
  leader: t => { const r = t.rows.toSorted((a, b) => b[1] - a[1])[0]; return `${r[0]} has the highest attendance with ${say(r[1])}.`; },
  lowest: t => { const r = t.rows.toSorted((a, b) => a[2] - b[2])[0]; return `${r[0]} has the fewest visitors, ${say(r[2])}.`; },
  ahead: t => { const [a, b] = t.rows.toSorted((x, y) => y[1] - x[1]); return `${a[0]} is ${say(a[1] - b[1])} ahead of ${b[0]}.`; },
  share: t => { const r = one(t.rows); return `${r[0]} is ${Math.round(r[1] / t.rows.reduce((s, x) => s + x[1], 0) * 100)}% of our attendance.`; },
};
const WRONG = {
  'swapped digits': t => { const r = one(t.rows), n = swap(r[1]); return n === r[1] ? null : `${r[0]} welcomed ${say(n)} people.`; },
  'figure of another church': t => { const [a, b] = mix(t.rows); return `${a[0]} welcomed ${say(b[1])} people.`; },
  'wrong leader': t => { const sorted = t.rows.toSorted((a, b) => b[1] - a[1]); return `${sorted[1 + roll(sorted.length - 1)][0]} has the highest attendance.`; },
  'wrong total': t => { const s = t.rows.reduce((x, r) => x + r[1], 0), n = swap(s); return n === s ? null : `Together we were ${say(n)} on Sabbath.`; },
  'figure from nowhere': t => `Together we were ${say(20000 + roll(9000))} on Sabbath.`,
};
const TIMES = { up: 1, down: -1 };
export function bench(rounds = 200) {
  const rows = [], add = (kind, name, make, wanted) => { let count = 0, right = 0; const missed = []; for (let i = 0; i < rounds; i++) { const made = make(); if (!made?.[1]) continue; count++; const got = marks(...made).length > 0; if (got === wanted) right++; else missed.push(made[1]); } rows.push({ kind, name, count, right, missed }); };
  for (const [name, make] of Object.entries(TRUE)) add('true', name, () => { const t = places(); return [t, make(t)]; }, false);
  for (const [name, way] of Object.entries(TIMES)) add('true', 'went ' + name, () => { const t = years(way); return [t, `Members ${way > 0 ? 'rose' : 'fell'} from ${say(t.rows[0][1])} in 2021 to ${say(t.rows[5][1])} in 2026.`]; }, false);
  for (const [name, make] of Object.entries(WRONG)) add('planted', name, () => { const t = places(); return [t, make(t)]; }, true);
  for (const [name, way] of Object.entries(TIMES)) add('planted', 'says ' + name + ', went the other way', () => [years(-way), `Members ${way > 0 ? 'grew' : 'fell'} in these years.`], true);
  return rows;
}
// Sentences from somebody who had not seen the rules. This is the harder and the more honest half of the test.
export function written() {
  const { tables, cases } = JSON.parse(readFileSync(new URL('proof_cases.json', import.meta.url), 'utf8')), made = tables.map(rows => makeTable('Sample', rows));
  return cases.map(c => ({ ...c, found: marks(made[c.table], c.text) }));
}
if (process.argv[1]?.endsWith('proof_bench.mjs')) {
  const rows = bench(), part = kind => rows.filter(r => r.kind === kind).reduce(([a, b], r) => [a + r.right, b + r.count], [0, 0]);
  for (const r of rows) console.log(`${r.kind.padEnd(8)} ${r.name.padEnd(34)} ${String(r.right).padStart(4)} of ${r.count}${r.missed.length ? '   for example: ' + r.missed[0] : ''}`);
  console.log(`\nLeft alone when true: ${part('true').join(' of ')}. Found when planted: ${part('planted').join(' of ')}.`);
  const free = written(), good = free.filter(c => c.true), bad = free.filter(c => !c.true);
  for (const c of free) if (c.true === c.found.length > 0) console.log((c.true ? 'ALARM  ' : 'missed ') + JSON.stringify(c.text) + '  ' + c.why);
  console.log(`\nFree writing. True and left alone: ${good.filter(c => !c.found.length).length} of ${good.length}. True but called wrong: ${good.filter(c => c.found.some(x => x.level === 'wrong')).length}. Mistakes found: ${bad.filter(c => c.found.length).length} of ${bad.length}.`);
}
