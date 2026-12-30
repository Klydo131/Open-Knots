// How often does "outside the usual" cry wolf, and how often does it see a real change?
// Made-up churches with a known truth. Run: node tools/usual_bench.mjs
let seed = 7;
const random = () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const normal = () => Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(2 * Math.PI * random());
const poisson = m => { if (m > 60) return Math.max(0, Math.round(m + Math.sqrt(m) * normal())); let k = 0, p = Math.exp(-m), s = p, u = random(); while (u > s && k < 500) { k++; p *= m / k; s += p; } return k; };
const gamma = (shape) => { if (shape < 1) return gamma(shape + 1) * random() ** (1 / shape); const d = shape - 1 / 3, c = 1 / Math.sqrt(9 * d); for (;;) { const x = normal(), v = (1 + c * x) ** 3; if (v > 0 && Math.log(random()) < .5 * x * x + d - d * v + d * Math.log(v)) return d * v; } };
const WORLDS = {
  'pure chance': (m) => poisson(m),
  'uneven work': (m) => poisson(m * gamma(6) / 6),          // some quarters have more meetings than others
  'one strong season': (m, i) => poisson(m * (i % 4 === 1 ? 1.9 : .7)),  // a harvest quarter every year
  'slow growth': (m, i) => poisson(m * (1 + i * .01)),  // really changing, so "not usual" is right
  'growth and season': (m, i) => poisson(m * (1 + i * .01) * (i % 4 === 1 ? 1.5 : .85)),
};
const { default: rule } = process.argv[2] ? await import(process.argv[2]) : { default: null };
const { usual } = rule ? { usual: rule } : await import('../web/usual.mjs');
const rounds = 4000, sizes = [3, 12, 40, 200], pasts = [8, 12, 20];
const rate = (world, m, n, change) => { let hit = 0, said = 0; for (let r = 0; r < rounds; r++) { const list = Array.from({ length: n + 1 }, (_, i) => world(m * (i === n ? change : 1), i)), x = usual(list, 4); if (x) { said++; hit += x.verdict !== 'usual'; } } return said ? Math.round(hit / said * 1000) / 10 : NaN; };
let worst = 0;
for (const [name, world] of Object.entries(WORLDS)) for (const [what, change] of [['nothing changed', 1], ['doubled', 2], ['halved', .5]]) {
  const cells = sizes.map(m => pasts.map(n => rate(world, m, n, change)));
  if (change === 1 && !name.includes('growth')) worst = Math.max(worst, ...cells.flat());
  console.log(`${name}, ${what}`.padEnd(36), sizes.map((m, i) => `${m}: ${cells[i].join(' ')}`).join('  |  '));
}
console.log('Percent called "not usual". Columns: about 3, 12, 40, 200 a quarter, each after 8, 12 and 20 quarters.\nWorst false alarm: ' + worst + '%');
