// A meeting decides something after its weakest quarter. Nothing at all is done. How often is the next quarter better anyway,
// and how often do the words on the board take that for more than chance? Run: node tools/decide_bench.mjs
import { usual } from '../web/usual.mjs';
let seed = 11;
const random = () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const poisson = m => { let k = 0, p = Math.exp(-m), s = p; const u = random(); while (u > s && k < 900) { k++; p *= m / k; s += p; } return k; };
const rounds = 8000, all = [];
for (const m of [12, 40, 200]) {
  let better = 0, called = 0, seen = 0;
  for (let n = 0; n < rounds;) {
    const past = Array.from({ length: 12 }, () => poisson(m));
    if (past[11] >= Math.min(...past.slice(0, 11))) continue;
    n++;
    const next = poisson(m), good = list => ['above', 'higher'].includes(usual(list, 4).verdict);
    better += next > past[11]; called += good([...past, next]); seen += good([...past, poisson(m * 2)]);
  }
  const share = x => Math.round(x / rounds * 1000) / 10;
  all.push(share(called));
  console.log(`about ${m} a quarter: better anyway ${share(better)}, called more than usual ${share(called)}, seen when it truly doubled ${share(seen)}`);
}
console.log('Percent of ' + rounds + ' rounds. Worst: ' + Math.max(...all) + '%');
