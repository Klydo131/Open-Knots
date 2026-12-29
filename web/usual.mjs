// "Is this really different, or does it go up and down like this anyway?"
// Two randomized trials gave the same figures to decision-makers as a ranking or with a usual range. With the ranking they acted
// on many more places (Marshall 2004, doi 10.1093/intqhc/mzh054; Anell 2016, doi 10.1093/intqhc/mzw125). Laypeople find such
// charts hard to apply (Schmidtke 2016, doi 10.1080/17470218.2016.1172096), so this app says it in words.
// tools/usual_bench.mjs measures how often it is wrong.
export const LEAST = 8;
const mean = list => list.reduce((sum, x) => sum + x, 0) / list.length;

// The whole list, oldest first, with the newest figure last. "around" is how many figures make a year.
// Returns null when there is too little to judge by.
export function usual(list, around = 0, counts = true) {
  const past = list.slice(0, -1), now = list.at(-1), n = past.length;
  if (n < LEAST || !list.every(Number.isFinite)) return null;
  // How far one figure usually is from the one before it. Counting people is never steadier than chance itself,
  // so a small church is not called unusual for one family.
  const chance = middle => counts ? Math.sqrt(Math.max(middle, 1)) : 0;
  let middle = mean(past), one = Math.max(mean(past.slice(1).map((x, i) => Math.abs(x - past[i]))) / 1.128, chance(middle)), season = false;
  // After three whole years, a harvest quarter is compared with the harvest quarters before it, when that explains the figures better.
  if (around > 1 && n >= around * 3) {
    // From one harvest to the next. Steady growth stays out of it, and would make the range too wide to see anything.
    const yearly = mean(past.slice(around).map((x, i) => Math.abs(x - past[i]))) / 1.128, all = Math.sqrt(past.reduce((sum, x) => sum + (x - middle) ** 2, 0) / (n - 1));
    if (yearly < all * .7) { const here = past.filter((_, j) => (n - j) % around === 0); season = true; middle = mean(here); one = Math.max(yearly, chance(middle)) * Math.sqrt(1 + 1 / here.length); }
  }
  const low = middle - 3 * one, high = middle + 3 * one, result = { low: counts ? Math.max(0, Math.ceil(low)) : low, high: counts ? Math.floor(high) : high, middle, season, past: n };
  if (now > high || now < low) return { ...result, verdict: now > high ? 'above' : 'below' };
  // Many in a row on one side show a steady change that no single figure shows (Anhøj and Olesen 2014, doi 10.1371/journal.pone.0113825).
  const sorted = [...list].sort((a, b) => a - b), half = (sorted[n >> 1] + sorted[(n + 1) >> 1]) / 2, sides = list.map(x => Math.sign(x - half)).filter(Boolean);
  let run = 0; while (run < sides.length && sides.at(-1 - run) === sides.at(-1)) run++;
  if (now !== half && run > Math.round(Math.log2(sides.length)) + 3) return { ...result, verdict: sides.at(-1) > 0 ? 'higher' : 'lower', run };
  return { ...result, verdict: 'usual' };
}

const TIMES = { 4: 'quarter', 12: 'month', 1: 'year', 52: 'week' };
// The same in plain words. "say" writes a number.
export function usualInWords(x, say, around, short) {
  if (!x) return '';
  const range = (x.low > 0 ? say(x.low) + ' to ' + say(x.high) : 'up to ' + say(x.high)) + (x.season ? ' for this time of year' : ''), where = { above: 'Above', below: 'Below' }[x.verdict] ?? 'Within', first = where + ' the usual ' + range;
  if (short) return first;
  return first + { above: '. Something may be different: ask why.', below: '. Something may be different: ask why.', usual: ', so this change may be chance.',
    higher: `, but on the higher side ${x.run} ${TIMES[around] ?? 'time'}s in a row. That looks lasting.`, lower: `, but on the lower side ${x.run} ${TIMES[around] ?? 'time'}s in a row. That looks lasting.` }[x.verdict];
}

// Health offices call a rate that rests on fewer than 20 events unreliable, and join years until there are enough.
export const PLACES = 4, ENOUGH = 20;
// Places of different sizes beside each other. In a small place one family moves the rate, so by chance alone small places stand at the
// top and at the bottom of every ranking. Each place is compared with what the others would lead us to expect for its size
// (Spiegelhalter 2005, doi 10.1002/sim.1970). tools/fair_bench.mjs measures how often this is wrong.
// Rows are { value, size }. Returns the same rows with what is expected, or null when there are too few to compare,
// or when they are so small or so different that even the largest place could have three times what is expected and nobody would learn anything.
export function fairly(rows) {
  if (rows.length < PLACES || !rows.every(row => Number.isFinite(row.value) && row.value >= 0 && row.size > 0) || !rows.some(row => row.value)) return null;
  const root = x => 2 * Math.sqrt(x + .25), sum = (list, of) => list.reduce((all, x) => all + of(x), 0);
  const others = list => {
    const people = sum(list, x => x.size), rate = Math.max(sum(list, x => x.value), .5) / people, n = list.length;
    const off = list.map(x => (root(x.value) - root(rate * x.size)) ** 2).sort((a, b) => a - b), most = off[Math.ceil(n * .9) - 1];
    // Places differ for more reasons than chance: a campaign, a harvest, a festival. How much they usually do is read from the others
    // and counts for more in a large place (Spiegelhalter 2005, doi 10.1136/qshc.2005.013755). From few others it is known badly, so the room is wider.
    const differ = Math.max(0, sum(off, x => Math.min(x, most) - 1) / (rate * people));
    return { people, rate, n, differ };
  };
  const beside = (row, { people, rate, n, differ }) => {
    const expected = rate * row.size;
    const wide = Math.sqrt(9 * (1 + row.size / people) + (3 + 8 / n + 90 / n ** 2) ** 2 * differ * expected), edge = side => Math.max(0, root(expected) + side * wide) ** 2 / 4 - .25;
    const low = Math.max(0, Math.ceil(edge(-1))), high = Math.max(low, Math.floor(edge(1)));
    return { ...row, expected, low, high, far: Math.abs(root(row.value) - root(expected)) / wide, verdict: row.value > high ? 'more' : row.value < low ? 'fewer' : 'fits' };
  };
  // One place that is really different stretches what is expected of all the others. So the most different one is set aside first, and the rest are looked at again without it.
  const apart = new Set(), judge = () => {
    // The figure of a place stays out of what is expected of it. Among many places that changes nothing, so the work is done once.
    const kept = rows.filter(x => !apart.has(x)), all = kept.length > 40 && others(kept);
    return rows.map(row => beside(row, all || others(kept.filter(x => x !== row))));
  };
  let found = judge();
  while (rows.length - apart.size >= PLACES) {
    const next = found.reduce((best, x, i) => x.verdict !== 'fits' && !apart.has(rows[i]) && (best < 0 || x.far > found[best].far) ? i : best, -1);
    if (next < 0) break;
    apart.add(rows[next]); found = judge();
  }
  const largest = found.reduce((a, b) => b.size > a.size ? b : a);
  return largest.high > 3 * largest.expected ? null : found.map(({ far, ...x }) => x);
}
