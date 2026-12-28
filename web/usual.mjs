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
