// Plays a curious viewer: takes every figure the board shows, in every view, and tries to work out the hidden ones.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ADDED, SUBTRACTED, breakdown, buildHistory, changeOf, comparison, historyTable, membersTable, sampleFiles, earlier, inYear, periodName, periods, shortName, shown, span, step as later, stepsIn } from '../web/history.mjs';

const FLOWS = ['baptism', 'profession_of_faith', 'transfer_in', 'transfer_out', 'death', 'dropped', 'missing'];
const HEADS = ['Baptisms', 'Professions of faith', 'Transfers in', 'Transfers out', 'Deaths', 'Dropped', 'Missing'];
const sign = m => ADDED.includes(m) ? 1 : -1;
const YEARS = [2024, 2025], quarters = YEARS.flatMap(y => [1, 2, 3, 4].map(q => y + ' Q' + q)), months = YEARS.flatMap(y => [...Array(12)].map((_, i) => y + '-' + String(i + 1).padStart(2, '0')));
const run = (from, many) => Array.from({ length: many }, (_, i) => later(from, i));
// Fourteen weeks of a year and the same weeks a year later, and four weeks of days.
const weeks = [...run('2024-04-06w', 14), ...run('2025-04-05w', 14)], days = run('2025-04-27', 28);
const covers = (p, q) => span(q)[0] >= span(p)[0] && span(q)[0] + span(q)[1] <= span(p)[0] + span(p)[1];

// Fields with their own reports, in one union or in two under a division. Everything above them is added up by the app.
// The membership is left out in the periods named in blank, as when a report has only the movements.
function world(seed, fields, small, raw = quarters, unions = 1, blank = []) {
  let n = seed * 7919 + 17;
  const random = most => { n = (n * 48271) % 2147483647; return n % most; };
  const truth = new Map(), rows = [], tree = new Map([...Array(fields)].map((_, f) => ['field_' + f, ['field_' + f]]));
  for (let u = 0; u < unions; u++) tree.set('union_' + u, [...Array(fields).keys()].filter(f => f % unions === u).map(f => 'field_' + f));
  if (unions > 1) tree.set('division', [...Array(fields).keys()].map(f => 'field_' + f));
  for (let f = 0; f < fields; f++) {
    let total = 900 + random(5000);
    for (const q of raw) {
      const now = FLOWS.map(() => random(100) < small ? random(6) : 5 + random(60));
      total += now.reduce((sum, value, i) => sum + sign(FLOWS[i]) * value, 0);
      rows.push([q.length === 11 ? 'Week ' + q.slice(0, 10) : q.length === 10 ? 'Day ' + q : q, 'Field ' + f, 'Union ' + f % unions, blank.includes(q) ? null : total, ...now]);
      ['membership', ...FLOWS].forEach((m, i) => truth.set(['field_' + f, m, q].join('|'), [total, ...now][i]));
    }
  }
  if (unions > 1) for (let u = 0; u < unions; u++) rows.push([raw[0], 'Union ' + u, 'Division', null, ...FLOWS.map(() => null)]);
  return { truth, raw, tree, blank, h: buildHistory([{ name: 'a.csv', when: 1, tables: [{ name: 'S', columns: ['Period', 'Organization', 'Parent', 'Membership', ...HEADS], rows }] }]) };
}

// Everything on the board becomes an equation in the fields' quarterly figures. What is left with one answer is a leak.
function attack({ truth, h, raw, tree, blank }) {
  const orgs = [...tree.keys()].filter(o => o.startsWith('field')), equations = [], steps = Object.fromEntries(stepsIn(h).map(name => [name, periods(h, name)]));
  const say = (keys, value) => equations.push([new Map(keys.map(([k, s = 1]) => [k, s])), value]);
  const inside = p => raw.filter(q => covers(p, q));
  for (const [step, list] of Object.entries(steps)) for (const m of ['membership', ...FLOWS]) {
    const cells = (org, p) => tree.get(org).flatMap(o => (m === 'membership' ? inside(p).filter(q => !blank.includes(q)).slice(-1) : inside(p)).map(q => [[o, m, q].join('|')]));
    for (const org of tree.keys()) {
      historyTable(h, org, m, step).rows.forEach((row, i) => { if (typeof row[1] === 'number') say(cells(org, list[i]), row[1]); });
      for (const p of list) {
        const view = breakdown(h, org, m, p);
        for (const row of view.rows) if (row.value !== null) say(cells(row.id, p), row.value);
        if (view.total && view.total.value !== null) say(cells(org, p), view.total.value);
        membersTable(h, org, [m], p).rows.forEach((row, i) => { if (typeof row[1] === 'number') say(cells(view.rows[i].id, p), row[1]); });
        const text = comparison(h, org, m, p), words = text.match(/^([\d,]+) (more|fewer)|^The same/), before = words && earlier(p).find(q => text.endsWith(q.length === 11 ? 'the week to ' + shortName(q) : periodName(q)));
        if (words) assert.ok(before, text);
        if (words) say([...cells(org, p), ...cells(org, before).map(([k]) => [k, -1])], words[1] ? Number(words[1].replace(/,/g, '')) * (words[2] === 'more' ? 1 : -1) : 0);
      }
    }
  }
  for (const org of tree.keys()) for (const list of Object.values(steps)) for (const [i, p] of list.entries()) for (const many of [1, inYear(p)]) {
    const change = changeOf(h, org, p, many), window = list.slice(Math.max(0, i + 1 - many), i + 1);
    if (change) for (const x of [...change.added, ...change.subtracted]) if (x.value !== null) say(tree.get(org).flatMap(o => window.flatMap(inside).map(q => [[o, x.measure, q].join('|')])), x.value);
  }
  for (const o of orgs) raw.forEach((q, i) => { if (i && later(raw[i - 1], 1) === q) say([[[o, 'membership', q].join('|')], [[o, 'membership', raw[i - 1]].join('|'), -1], ...FLOWS.map(m => [[o, m, q].join('|'), -sign(m)])], 0); });
  // Known figures first, then elimination over fractions kept as remainders of a large prime.
  const P = 2147483629n, mod = x => ((x % P) + P) % P, inverse = a => { let [r, s, x, y] = [a, P, 1n, 0n]; while (s) { const q = r / s; [r, s, x, y] = [s, r - q * s, y, x - q * y]; } return mod(x); };
  const known = new Map();
  for (let more = true; more;) {
    more = false;
    for (const [cells, value] of equations) {
      const open = [...cells].filter(([k]) => !known.has(k)), rest = value - [...cells].reduce((sum, [k, s]) => sum + (known.get(k) ?? 0) * s, 0);
      if (open.length === 1) { known.set(open[0][0], rest * open[0][1]); more = true; }
      // A hidden figure is never 0, so figures that add up to their number are all 1.
      else if (open.length && open.every(([, s]) => s === 1) && rest === open.length) { for (const [k] of open) known.set(k, 1); more = true; }
    }
  }
  const pivots = new Map();
  for (const [cells] of equations) {
    const line = new Map([...cells].filter(([k]) => !known.has(k)).map(([k, s]) => [k, mod(BigInt(s))]));
    for (const [k, row] of pivots) if (line.has(k)) { const by = line.get(k); for (const [j, v] of row) { const now = mod((line.get(j) ?? 0n) - by * v); now ? line.set(j, now) : line.delete(j); } }
    if (!line.size) continue;
    const [first, lead] = line.entries().next().value, by = inverse(lead);
    for (const [j, v] of line) line.set(j, mod(v * by));
    for (const row of pivots.values()) if (row.has(first)) { const times = row.get(first); for (const [j, v] of line) { const now = mod((row.get(j) ?? 0n) - times * v); now ? row.set(j, now) : row.delete(j); } }
    pivots.set(first, line);
  }
  const found = new Set([...known.keys(), ...[...pivots].filter(([, row]) => row.size === 1).map(([k]) => k)]);
  const small = [...truth].filter(([k, v]) => v > 0 && v < 5 && !k.includes('membership')).map(([k]) => k);
  return { small: small.length, leaks: small.filter(k => found.has(k)), shown: [...truth.keys()].filter(k => known.has(k)).length / truth.size };
}

const look = (name, worlds) => test(name, () => {
  const found = worlds.map(world => attack(world)), small = found.reduce((sum, x) => sum + x.small, 0), leaks = found.reduce((sum, x) => sum + x.leaks.length, 0);
  if (process.env.SHOW) console.log(name, { small, leaks, shown: found.reduce((sum, x) => sum + x.shown, 0) / found.length });
  assert.ok(small > 100, 'the test needs small counts to look for');
  assert.equal(leaks, 0, leaks + ' of ' + small + ' small counts can be worked out');
});
const seeds = (...list) => list.flatMap(seed => [2, 8, 25].map(share => [seed * 31 + share, share]));
look('no hidden count can be worked out from everything the board shows', [2, 4, 7].flatMap(fields => seeds(1, 2, 3).map(([seed, share]) => world(seed + fields, fields, share))));
look('nor from monthly reports', seeds(1, 2).map(([seed, share]) => world(seed, 3, share, months)));
look('nor from weekly reports', seeds(1, 2).map(([seed, share]) => world(seed, 3, share, weeks)));
look('nor from daily reports', seeds(1, 2).map(([seed, share]) => world(seed, 3, share, days)));
look('nor from unions in a division', seeds(1, 2, 3).map(([seed, share]) => world(seed, 6, share, quarters, 2)));
look('nor when the membership is missing in some quarters', seeds(1, 2, 3).flatMap(([seed, share]) => [world(seed, 3, share, quarters, 1, ['2024 Q2', '2025 Q1', '2025 Q2']), world(seed, 6, share, quarters, 2, ['2024 Q4', '2025 Q3'])]));
test('an average is hidden with any part of it, and no sum of averages gives it away', () => {
  let small = 0;
  for (const seed of [1, 2, 3, 4]) {
    let n = seed * 7919 + 17; const random = most => { n = (n * 48271) % 2147483647; return n % most; };
    const rows = [0, 1, 2, 3].flatMap(f => weeks.map(w => ['Week ' + w.slice(0, 10), 'Church ' + f, 'Mission', random(100) < 12 ? 1 + random(4) : 20 + random(80)]));
    const h = buildHistory([{ name: 'a.csv', when: 1, tables: [{ name: 'S', columns: ['Period', 'Organization', 'Parent', 'Church attendance'], rows }] }]), m = 'church_attendance';
    for (const name of ['month', 'quarter', 'year']) for (const p of periods(h, name)) {
      const views = [0, 1, 2, 3].map(f => shown(h, 'church_' + f, m, p)), total = shown(h, 'mission', m, p);
      views.forEach((x, f) => { if (weeks.some(w => covers(p, w) && shown(h, 'church_' + f, m, w).hidden)) { small++; assert.ok(!x || x.hidden, name + ' ' + p); } });
      if (total && !total.hidden) assert.notEqual(views.filter(x => x?.hidden).length, 1, name + ' ' + p);
    }
  }
  assert.ok(small > 20);
});
