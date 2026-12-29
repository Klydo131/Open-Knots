// Made-up churches of different sizes with a known truth: how often does the comparison by size accuse a church that is like the others,
// how often does it see one that is not, and what would a ranking have said? The lines with 12, 48 and 144 in 1,000 are the same small
// churches after one quarter, one year and three years. Run: node tools/fair_bench.mjs
import { fairly } from '../web/usual.mjs';
let seed = 11;
const random = () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const normal = () => Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(2 * Math.PI * random());
const poisson = m => { if (m > 60) return Math.max(0, Math.round(m + Math.sqrt(m) * normal())); let k = 0, p = Math.exp(-m), s = p, u = random(); while (u > s && k < 500) { k++; p *= m / k; s += p; } return k; };
const gamma = shape => { const d = shape - 1 / 3, c = 1 / Math.sqrt(9 * d); for (;;) { const x = normal(), v = (1 + c * x) ** 3; if (v > 0 && Math.log(random()) < .5 * x * x + d - d * v + d * Math.log(v)) return d * v; } };
const size = middle => Math.max(15, Math.round(middle * Math.exp(.8 * normal())));
const WORLDS = { 'pure chance': () => 1, 'places differ a little': () => gamma(12) / 12, 'places differ much': () => gamma(4) / 4 };
const rounds = 2000, pick = (list, of) => list.reduce((a, b) => of(b) > of(a) ? b : a);
let worst = 0;
for (const [middle, each] of [[120, .012], [120, .048], [120, .144], [20000, .01]]) for (const [name, spread] of Object.entries(WORLDS)) for (const n of [4, 8, 30, 60]) {
  if (n === 60 && middle === 120 && each === .012) { const rows = Array.from({ length: 400 }, () => ({ size: size(middle), value: poisson(middle * each * 4 * spread()) })), start = performance.now(); fairly(rows); console.log('400 places at once: ' + Math.round(performance.now() - start) + ' ms'); }
  let wrong = 0, any = 0, small = 0, seen = 0, half = 0;
  for (let r = 0; r < rounds; r++) {
    const rows = Array.from({ length: n }, () => { const s = size(middle); return { size: s, value: poisson(s * each * spread()) }; }), found = fairly(rows) ?? [];
    const bad = found.filter(x => x.verdict !== 'fits').length; wrong += bad / n; any += bad > 0;
    const order = [...rows].sort((a, b) => a.size - b.size); small += order.indexOf(pick(rows, x => x.value / x.size)) < n / 2;
    for (const [change, tell] of [[3, () => seen++], [1 / 3, () => half++]]) { const changed = rows.map((x, i) => i ? x : { ...x, value: poisson(x.size * each * spread() * change) }), y = fairly(changed)?.[0]; if (y?.verdict === (change > 1 ? 'more' : 'fewer')) tell(); }
  }
  const part = x => (x / rounds * 100).toFixed(1).padStart(5); worst = Math.max(worst, wrong / rounds * 100);
  console.log(`${n} places of about ${middle}, ${each * 1000} in 1,000, ${name}`.padEnd(66), `accused ${part(wrong)}  any ${part(any)}  three times as many seen ${part(seen)}  a third seen ${part(half)}  highest rate is in the smaller half ${part(small)}`);
}
console.log('Percent of ' + rounds + ' rounds. Worst share of places accused wrongly: ' + worst.toFixed(1) + '%');
