// New figures under old words. A sentence that was true for the old table is written again for the new one.
// It changes whole or not at all, and only when it is certain what each figure stands for. When the meaning itself has turned,
// such as "grew" where it now fell, a person has to write it, so the sentence stays and the reason is given.
import { adds, chartData, dataItem, replaceTable, show } from './project.mjs';
import { makeTable } from './table.mjs';
import { headlines, fairOfData, usualOfData, heading, isSample, sizeFor, words } from './layouts.mjs';
import { periodOf, span } from './history.mjs';
import { DOWN, HEDGE, HIGH, LOW, PLAN, UP, againstTable, figuresIn, holds, tooLarge, leads, named, plain, planned, read, sentences } from './proof.mjs';

const TOGETHER = /\b(total|all|together|combined|altogether|overall|whole|sum|we|our|kabuuan|kabuuang|lahat|tayo)\b/, AVERAGE = /\b(average|each|per|mean|bawat|karaniwan)\b/;
const COMPARES = /\b(more|less|fewer|ahead|behind|than|short|gap|up|down|by|gained|lost|added|difference|increase|decrease|growth|grew|rose|fell|higher|lower|leads|to go|over (?:its|the|our) (?:goal|target)|lamang|dagdag|kulang|need|needs)\b/;
const WHY = /\b(because|due to|thanks to|as a result|dahil|sapagkat|since we|after the|after our)\b/, MORE = /\b(more|higher|larger|bigger|greater|ahead of|mas marami|mas mataas)\b/, FEWER = /\b(fewer|less|lower|smaller|behind|mas kaunti|mas mababa)\b/;
const GOAL = /\b(goal|target|pledge)s?\b/i, GOALS = /\b(goals?|targets?|needs?|para maabot)\b/g, SURE = /\b(\w{3,}est|most|least|only|no (?:month|quarter|year|church|one|other)|none|average|more|fewer|less|than|up|down|grew|grown|rose|fell|growth|steady|same|speeding|slowing|bigger|smaller|higher|lower|latest|now|half|halfway|pinaka\w+)\b/, NONE = /\bno (?:month|quarter|year|church|one|other|district|school|place|area)\b|\bnone\b|\bnobody\b/, AWAY = /\b(halfway|remaining|not yet|so far|short of|left to|natitira|kulang)\b/, REACHED = /\b(reached|passed|crossed|hit|broke|umabot na|lumampas)\b/;
const COUNTS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
const BILANG = ['', 'isa', 'dalawa', 'tatlo', 'apat', 'lima', 'anim', 'pito', 'walo', 'siyam', 'sampu'];
const MONTH = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'], NTH = ['first', 'second', 'third', 'fourth'], NTH_N = ['1st', '2nd', '3rd', '4th'], NTH_TL = ['unang', 'ikalawang', 'ikatlong', 'ikaapat na'];
const tidy = n => Number(n.toPrecision(12)), escaped = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), word = (s, flags = 'giu') => new RegExp('(?<![\\p{L}\\p{N}])' + escaped(s) + '(?![\\p{L}\\p{N}])', flags);
const labelsOf = t => t.rows.map(row => String(row[0] ?? '')), numbers = t => t.columns.flatMap((name, c) => c && t.rows.some(row => typeof row[c] === 'number') ? [c] : []);

// "SY 2025-2026" is a year too, and "March" may stand without a year.
const alone = label => { const s = String(label ?? '').trim().replace(/\.$/, ''), i = MONTH.findIndex(name => name.toLowerCase() === s.toLowerCase() || name.slice(0, 3).toLowerCase() === s.toLowerCase()); return i < 0 ? null : '2000-' + String(i + 1).padStart(2, '0'); };
const when = label => periodOf(label) ?? alone(label) ?? /^(?:s\.?y\.?|school year|fy)\s?((?:19|20)\d\d)\s?[-–\/]\s?(?:20)?\d\d$/i.exec(String(label ?? '').trim())?.[1] ?? null;
// The ways people write one period, in a fixed order, so that the same way is used for the next one.
function spoken(label) {
  const p = when(label) ?? '', q = p.match(/^(\d{4}) Q(\d)$/), m = p.match(/^(\d{4})-(\d\d)$/);
  if (q) return [`${q[1]} Q${q[2]}`, `Q${q[2]} ${q[1]}`, `Q${q[2]}, ${q[1]}`, `Q${q[2]} of ${q[1]}`, `${NTH_N[q[2] - 1]} quarter ${q[1]}`, `${NTH_N[q[2] - 1]} quarter of ${q[1]}`, `${NTH[q[2] - 1]} quarter of ${q[1]}`, `${NTH[q[2] - 1]} quarter ${q[1]}`, `${NTH_TL[q[2] - 1]} quarter ng ${q[1]}`, `Q${q[2]}`, `${NTH[q[2] - 1]} quarter`, `${NTH_N[q[2] - 1]} quarter`];
  if (m) { const name = MONTH[m[2] - 1], short = name.slice(0, 3); return [p, `${name} ${m[1]}`, `${short} ${m[1]}`, `${short}. ${m[1]}`, name]; }
  return [label];
}
function sayPeriod(text, from, to) {
  const a = spoken(from), b = spoken(to), i = a.findIndex(form => word(form, MONTH.includes(form) && !text.includes(form.toUpperCase()) ? 'u' : 'iu').test(text));
  if (i < 0) return text;
  return text.replace(new RegExp(word(a[i]).source + (/^\p{L}+$/u.test(a[i]) ? '(?! \\d{1,2}(?!\\d))' : ''), MONTH.includes(a[i]) && !text.includes(a[i].toUpperCase()) ? 'gu' : 'giu'), found => { if (found.length > 3 && found === found.toUpperCase() && /[A-Z]{4}/.test(found)) return b[i].toUpperCase(); const said = /Quarter/.test(found) ? b[i].replace('quarter', 'Quarter') : b[i]; return /^[A-Z][a-z]/.test(found) ? said[0].toUpperCase() + said.slice(1) : said; });
}

// "Q2 2026, Q3 2026" as columns: when a new quarter arrives, every column stands for the next one.
export function laterColumns(old, next) {
  const a = old.columns.filter((x, c) => c && when(x)), b = next.columns.filter((x, c) => c && when(x)), at = x => span(when(x))[0];
  if (!a.length || !b.length || at(b.at(-1)) <= at(a.at(-1)) || [a, b].some(list => list.some((x, i) => i && at(x) <= at(list[i - 1])))) return {};
  return Object.fromEntries(a.flatMap((x, i) => { const now = b[b.length - a.length + i]; return now ? [[x, now]] : []; }));
}
// Both tables side by side: where a row or a column of the old one stands in the new one.
function pairOf(old, next, renamed) {
  const labels = labelsOf(old), fresh = labelsOf(next), time = [labels, fresh].every(list => list.length > 1 && list.every(x => when(x)));
  const at = x => span(when(x))[0], moved = time && at(fresh.at(-1)) > at(labels.at(-1)), places = list => { const found = new Map(), twice = new Set(); list.forEach((x, i) => found.has(x) ? twice.add(x) : found.set(x, i)); return [found, twice]; }, [oldAt, oldTwice] = places(labels), [newAt, newTwice] = places(fresh), single = x => !oldTwice.has(x) && !newTwice.has(x);
  const column = c => next.columns.indexOf(Object.hasOwn(renamed, old.columns[c]) ? renamed[old.columns[c]] : old.columns[c]);
  const cell = (t, at, x, c) => { const r = at.get(x) ?? -1; return r >= 0 && c >= 0 && typeof t.rows[r][c] === 'number' ? t.rows[r][c] : null; };
  const all = (t, c) => c < 0 ? [] : t.rows.map(row => row[c]).filter(v => typeof v === 'number');
  const once = make => { const kept = new Map(); return c => { if (!kept.has(c)) kept.set(c, make(c)); return kept.get(c); }; };
  return { old, next, large: tooLarge(old) || tooLarge(next), labels, fresh, added: fresh.filter(x => x && !oldAt.has(x)), time, moved, single, column, was: (x, c) => cell(old, oldAt, x, c), is: (x, c) => cell(next, newAt, x, column(c)), allWas: once(c => all(old, c)), allIs: once(c => all(next, column(c))) };
}
const sum = list => tidy(list.reduce((a, b) => a + b, 0)), top = (list, high) => { const best = high ? Math.max(...list) : Math.min(...list); return list.filter(v => v === best).length === 1 ? best : null; };
const leaderOf = (table, c, high) => { const best = c < 0 ? null : top(table.rows.map(row => row[c]).filter(v => typeof v === 'number'), high); return best === null ? null : String(table.rows.find(row => row[c] === best)[0] ?? ''); };

// "Offerings" and "all offering" speak of the column "Offering (PHP)".
const speaks = (text, name) => has(text, name) || (bare => bare.length > 3 && new RegExp('(?<![\\p{L}])' + (/^[a-z]{6,}$/.test(bare) ? bare.slice(0, 5) : escaped(bare) + 's?(?![\\p{L}])'), 'u').test(text))(plain(name).replace(/\(.*?\)/g, ' ').trim().replace(/s$/, ''));
// Everything a figure can stand for, how sure that is, and what it is now. "to" says which row takes the place of a row.
function meanings(figure, text, pair, who, around, drawn, to) {
  const { labels, was, is, allWas, allIs, old, time } = pair, found = [], cols = numbers(old), said = cols.filter(c => speaks(text, old.columns[c]) && !GOAL.test(old.columns[c])), last = labels.at(-1), before = labels.at(-2);
  const liked = c => (said.includes(c) ? .7 : said.length && !GOAL.test(old.columns[c]) ? -1 : 0) + (drawn.includes(old.columns[c]) ? .4 : 0), sure = x => who.includes(x) ? 3 : around.includes(x) ? 2 : time && x === last && !who.length ? 2.5 : 1;
  const add = (score, value, now, what) => { if (value !== null && Number.isFinite(value) && holds(figure, value)) found.push({ score: score - (near(value, figure) ? 0 : .5), now, value, what }); };
  const compares = COMPARES.test(text), quotient = (a, b, k = 1) => a === null || b === null || !b ? null : a / b * k, less = (a, b) => a === null || b === null ? null : tidy(a - b);
  for (const c of cols) {
    const like = liked(c), total = sum(allWas(c)), fresh = sum(allIs(c)), plus = adds(old.columns[c]), known = labels.filter(x => pair.single(x) && was(x, c) !== null);
    if (figure.percent) {
      for (const x of labels.filter(pair.single)) {
        if (plus) add(sure(x) + like, quotient(was(x, c), total, 100), () => quotient(is(to(x), c), fresh, 100), 'share');
        for (const d of cols) if (d !== c) add(sure(x) - (/\b(goal|target)/.test(text) && GOAL.test(old.columns[d]) ? -.3 : .4) + like, quotient(was(x, c), was(x, d), 100), () => quotient(is(to(x), c), is(to(x), d), 100), 'ratio');
        add(/%|percent|rate/i.test(old.columns[c]) ? sure(x) + like : 0, was(x, c), () => is(to(x), c), 'cell');
      }
      if (plus && who.length > 1) add(3.2 + like, quotient(sum(who.map(x => was(x, c) ?? NaN)), total, 100), () => { const now = who.map(x => is(to(x), c)); return now.includes(null) ? null : quotient(sum(now), fresh, 100); }, 'share');
      if (!who.length) for (const d of cols) if (d !== c && plus) add(2.2 + like, quotient(total, sum(allWas(d)), 100), () => quotient(fresh, sum(allIs(d)), 100), 'ratio');
    } else {
      for (const x of labels.filter(pair.single)) add(sure(x) + like, was(x, c), () => is(to(x), c), 'cell');
      // "From 1,342 last year to 1,418": the period before the latest one.
      if (time && !who.length && /\b(last|previous|from|before|noong)\b/.test(text)) add(2.3 + like, was(before, c), () => is(pair.moved ? pair.fresh.at(-2) : before, c), 'cell');
      if (compares || /\b(goals?|targets?|kulang)\b/.test(text)) for (const d of cols) if (d !== c && plus && !who.length && !when(old.columns[c])) add(2.4 + like, less(total, sum(allWas(d))), () => less(fresh, sum(allIs(d))), 'difference');
      if (plus && allWas(c).length > 1) add((who.length && !time ? .5 : 2) + (TOGETHER.test(text) ? .9 : 0) + like, total, () => fresh, 'total');
      if (AVERAGE.test(text)) add(3 + like, total / allWas(c).length, () => fresh / allIs(c).length, 'average');
      if (plus && who.length > 1) add(3 + like, sum(who.map(x => was(x, c) ?? NaN)), () => { const now = who.map(x => is(to(x), c)); return now.includes(null) ? null : sum(now); }, 'sum');
      if (compares) for (const x of who) for (const d of cols) if (d !== c) add(2.4 + like, less(was(x, c), was(x, d)), () => less(is(to(x), c), is(to(x), d)), 'difference');
    }
    // Two periods that stand side by side as columns.
    if (when(old.columns[c])) for (const d of cols) if (cols.indexOf(d) === cols.indexOf(c) - 1 && when(old.columns[d])) {
      const whole = (get, x) => x ? get(x) : null, rows = who.length ? who : [''];
      for (const x of rows) {
        const a = x ? was(x, c) : total, b = x ? was(x, d) : sum(allWas(d)), side = Math.sign(a - b), now = () => { const p = x ? whole(y => is(to(y), c), x) : fresh, q = x ? whole(y => is(to(y), d), x) : sum(allIs(d)); return p === null || q === null ? null : [tidy((p - q) * side), q]; };
        if (a === null || b === null || !side || !compares && !UP.test(text) && !DOWN.test(text)) continue;
        if (figure.percent) add(2.9, Math.abs(a - b) / Math.abs(b) * 100, () => { const n = now(); return n && n[1] ? n[0] / Math.abs(n[1]) * 100 : null; }, 'growth');
        else add(2.9, Math.abs(tidy(a - b)), () => now()?.[0] ?? null, 'difference');
      }
    }
    if (!compares && !UP.test(text) && !DOWN.test(text)) continue;
    // From one row to another: two that are named, a leader and the second, or the last period and the one before it.
    const pairs = [];
    for (const a of who) for (const b of labels) if (a !== b && pair.single(a) && pair.single(b)) { const together = who.includes(b); if (together || around.includes(b)) pairs.push([a, b, together ? 3.2 : 2.2, () => [to(a), to(b)]]); }
    if (!time && who.length === 1) { const order = known.toSorted((a, b) => was(b, c) - was(a, c)); if (order[0] === who[0] && was(order[1], c) !== was(order[2] ?? '', c)) pairs.push([order[0], order[1], 2.4, () => { const now = labelsOf(pair.next).filter(x => is(x, c) !== null).toSorted((a, b) => is(b, c) - is(a, c)); return now[0] === to(order[0]) ? now : ['', '']; }]); }
    if (time && (!who.length || who.length === 1 && who[0] === last)) pairs.push([last, before, 2.4, () => pair.moved ? pair.fresh.slice(-2).reverse() : [last, before]], [last, labels[0], 2.2, () => [pair.moved ? pair.fresh.at(-1) : last, pair.fresh[0]]]);
    if (time && who.length === 1 && who[0] !== last) pairs.push([last, who[0], 2.6, () => [pair.moved ? pair.fresh.at(-1) : last, to(who[0])]], ...(labels.indexOf(who[0]) ? [[who[0], labels[labels.indexOf(who[0]) - 1], 2.4, () => [to(who[0]), labels[labels.indexOf(who[0]) - 1]]]] : []));
    for (const [a, b, score, now] of pairs) {
      const gap = less(was(a, c), was(b, c)); if (!gap) continue;
      const side = Math.sign(gap), after = () => { const [x, y] = now(), n = less(is(x, c), is(y, c)); return n === null ? null : n * side; };
      if (figure.percent) add(score + like, Math.abs(gap) / Math.abs(was(b, c)) * 100, () => { const n = after(), base = is(now()[1], c); return n === null || !base ? null : n / Math.abs(base) * 100; }, 'growth');
      else add(score + like, Math.abs(gap), after, 'difference');
    }
  }
  return found.sort((a, b) => b.score - a.score);
}
const near = (value, figure) => Math.abs(value - figure.value) <= figure.step / 2 + 1e-9, has = (text, name) => named(text, [name]).length > 0;

// The new figure in the way the old one was written: the same commas, places, unit and rounding.
function written(figure, value, was) {
  const unit = figure.unit ?? 1, places = figure.raw.split('.')[1]?.length ?? 0, digits = figure.raw.replace(/\D/g, '');
  let n = value / unit;
  if (!near(was, figure)) {
    // "Over 1,800" for 1,840 is rounded to hundreds, and so is the next one.
    const grain = 10 ** /0*$/.exec(digits)[0].length, down = /over|more|least|higit|above|crossed|pass|past/.test(figure.about ?? ''), up = /nearly|almost|under|less|below|up to|halos/.test(figure.about ?? '');
    if (places) n = (down ? Math.floor : up ? Math.ceil : Math.round)(n * 10 ** places) / 10 ** places;
    else n = (down ? Math.floor : up ? Math.ceil : Math.round)(n / grain) * grain;
    if (!n || Math.abs(n - value / unit) / (value / unit) > .1 || (down || up) && n === value / unit) return null;
  }
  const text = n.toLocaleString('en', { minimumFractionDigits: places, maximumFractionDigits: places, useGrouping: figure.raw.includes(',') || figure.value < 1000 });
  return Number(text.replaceAll(',', '')) || !value ? text : null;
}

// "4.9 million" and "98.2%" say something about the figures. A bare "4" may only count the hymns.
const weighty = f => f.percent || f.value > 12 || f.raw.includes(',') || f.raw.includes('.') || (f.unit ?? 1) > 1;
// One sentence. Gives the new words, or "left" with the reason why a person has to look.
function renewed(sentence, pair, { around, drawn, turn, others, heading }) {
  const { old, next, labels, fresh, time, moved } = pair, text = read(sentence), who = named(text, labels), counted = old.columns.some(name => /\b(thousand|million)\b|000/i.test(name)), figures = figuresIn(sentence).map(f => counted && f.unit > 1 && !f.percent ? { ...f, value: tidy(f.value / f.unit), step: f.step / f.unit, unit: 1 } : f), up = UP.test(text), down = DOWN.test(text), left = why => ({ text: sentence, left: why });
  if (figures.length && pair.large) return left('This table is too large to work this out. Is this still so with the new figures?');
  // In a table with goals, "of our goal" is a claim. Anywhere else a goal is a plan, and it stays.
  const aims = old.columns.some(name => GOAL.test(name)), bare = s => aims ? s.replace(GOALS, ' ') : s;
  if (planned(bare(text), [old]) || PLAN.test(bare(heading))) {
    // A plan stays. A figure of a named place inside it, or how far away the goal is, does not.
    const stale = figures.some(f => [...who, ...around].some(x => numbers(old).some(c => pair.was(x, c) !== null && holds(f, pair.was(x, c)) && pair.is(x, c) !== pair.was(x, c))));
    return stale || AWAY.test(text) || NONE.test(text) && (figures.length || who.length) ? left('Is this still so with the new figures?') : { text: sentence };
  }
  const cols = numbers(old), said = cols.filter(c => speaks(text, old.columns[c])), order = said.length ? said : [...cols].sort((a, b) => drawn.includes(old.columns[b]) - drawn.includes(old.columns[a]));
  // "Our smallest flock is Tagpuan" says who leads without naming a column.
  const most = HIGH.test(text), fewest = LOW.test(text);
  if (most && /\bthan any (?:two|three|four)\b|\bcombined\b/.test(text)) return left('Is this still so with the new figures?');
  if (most !== fewest && who.length === 1 && !HEDGE.test(text) && !(leads(text, old) && said.length)) {
    const told = cols.filter(c => figures.some(f => pair.was(who[0], c) !== null && holds(f, pair.was(who[0], c)))), seen = told.length ? told : cols.filter(c => drawn.includes(old.columns[c])), claims = (seen.length ? seen : cols).filter(c => pair.allWas(c).length > 1 && leaderOf(old, c, most) === who[0]);
    if (!claims.length || claims.some(c => leaderOf(next, pair.column(c), most) !== who[0])) { if (!leads(text, old) || claims.length !== 1) return left('Is this still the ' + (most ? 'highest' : 'lowest') + '?'); }
  }
  // The leader gives its place to the new one. Two that share the first place have no leader.
  const mine = {}, high = HIGH.test(text) || /\bleads?\b/.test(text), low = LOW.test(text);
  if (high !== low && leads(text, old) && !HEDGE.test(text) && who.length === 1) {
    const c = order.find(c => leaderOf(old, c, high) === who[0]);
    if (c !== undefined) { const now = leaderOf(next, pair.column(c), high); if (!now) return left('Two share this place now.'); mine[who[0]] = now; }
    else if (!time) return left('Is this still so with the new figures?');
  }
  const role = { ...turn, ...mine }, last = labels.at(-1), before = labels.at(-2), both = who.includes(last);
  const to = x => role[x] ?? (moved ? x === last ? fresh.at(-1) : x === before && both ? fresh.at(-2) : x === labels[0] && both && !fresh.includes(x) ? fresh[0] : x : x);
  const claims = figures.length || Object.keys(mine).length || moved && both, unknown = [];
  const more = text.search(MORE), fewer = text.search(FEWER), rises = more >= 0 && (fewer < 0 || more < fewer);
  if (who.length > 1 && said.length > 1 && (more >= 0 || fewer >= 0) && /\b(per|for each|for every|bawat)\b/.test(text) && !figures.length) return left('Is this still so with the new figures?');
  if (who.length === 2 && !time && (more >= 0 || fewer >= 0)) {
    const [a, b] = who.toSorted((x, y) => text.indexOf(plain(x)) - text.indexOf(plain(y))), c = order.find(c => rises === pair.was(a, c) > pair.was(b, c) && pair.was(a, c) !== pair.was(b, c));
    if (c !== undefined && (pair.is(a, c) === pair.is(b, c) || rises !== pair.is(a, c) > pair.is(b, c))) return left(`${old.columns[c]} turned around: ${a} has ${show(pair.is(a, c))} and ${b} has ${show(pair.is(b, c))}.`);
  }
  // "Malvar had 15 more than Rizal East, the next district": the order of the places is part of the meaning.
  if (!time && /\b(next|second|runner|third|closest|sumunod)\b/.test(text) && who.length) for (const c of order.slice(0, said.length || 1)) {
    const rank = (t, col, list) => list.filter(x => x).toSorted((a, b) => (t(b, c) ?? 0) - (t(a, c) ?? 0)), was = rank(pair.was, c, [...labels]), is = rank(pair.is, c, [...fresh]);
    if (who.some(x => was.indexOf(x) !== is.indexOf(x))) return left('The order of the places has changed.');
  }
  if (!time && who.length && !figures.length && aims && GOAL.test(text) && /\b(reached|only|below|over|above|met|made|short|under)\b/.test(text)) return left('Is this still so with the new figures?');
  // In a table of periods, "our highest" and "more this quarter" speak of the latest one.
  if (time && order.length && !named(text.replace(/\b(since|mula|from)\b.*/, ''), labels).length) {
    const c = order[0], a = pair.allWas(c), b = pair.allIs(c), rose = up || /\b(jumped|are up|is up)\b/.test(text), sank = down || /\b(dipped|dropped)\b/.test(text), now = /\b(this|ngayong|now)\b/.test(text);
    if (high !== low && !HEDGE.test(text.replace(/\bsince\b.*/, '')) && top(a, high) === a.at(-1) && top(b, high) !== b.at(-1)) return left(`The latest ${old.columns[c]} is not the ${high ? 'highest' : 'lowest'} now.`);
    if (rose !== sank && !/\b(since|every|each|bawat)\b/.test(text) && a.length > 1 && b.length > 1 && rose === a.at(-1) > a.at(-2) && rose !== b.at(-1) > b.at(-2)) return left(`${old.columns[c]} went ${rose ? 'down' : 'up'} this time.`);
    if (now && (more >= 0 || fewer >= 0) && a.length > 1 && b.length > 1 && rises === a.at(-1) > a.at(-2) && rises !== b.at(-1) > b.at(-2)) return left(`${old.columns[c]} went the other way now.`);
  }
  if (fresh.length !== labels.length && BILANG[labels.length] && new RegExp('\\b' + BILANG[labels.length] + '(ng| na|ng mga)? ' + escaped(plain(old.columns[0]).replace(/y$/, '')), 'u').test(text)) return left(`There are ${fresh.length} now, not ${labels.length}.`);
  let made = sentence, changed = false, shown = 0, compared = Object.keys(mine).length > 0;
  for (const figure of figures.toReversed()) {
    const list = meanings(figure, text, pair, who, around, drawn, to), best = list[0];
    // "Four churches" and "4 churches" count the rows.
    const after = plain(sentence.slice(figure.at + figure.raw.length)).trim(), stem = plain(old.columns[0]).replace(/y$/, '');
    if (figure.value === labels.length && stem.length > 3 && after.startsWith(stem)) { if (fresh.length !== labels.length) { made = made.slice(0, figure.at) + fresh.length + made.slice(figure.at + figure.raw.length); changed = true; } continue; }
    if (best?.score >= 2) { shown++; if (['difference', 'growth'].includes(best.what)) compared = true; }
    if (!best) { if (weighty(figure)) unknown.push(figure); continue; }
    if (best.score < 2) { if (figure.value > 12 || figure.percent || who.length) return left(`${figure.raw}${figure.percent ? '%' : ''} may come from the old table.`); continue; }
    if (figure.value <= 12 && !figure.percent && !who.length && best.score < 2.4 && !(time && best.what === 'cell')) continue;
    if (others(figure) && best.score < 2.9) return left(`${figure.raw} is in more than one table.`);
    const now = best.now(), rivals = list.filter(x => x.score > best.score - .3 && x.now() !== now);
    if (now === null) return left(who.some(x => !fresh.includes(to(x))) ? `${who.find(x => !fresh.includes(to(x)))} is not in the new table.` : `The new table has no figure for ${figure.raw}.`);
    if (rivals.length) return left(`${figure.raw} can stand for more than one figure.`);
    if (now < 0 && ['difference', 'growth'].includes(best.what)) return left('This went the other way now.');
    if (REACHED.test(text) && now < best.value) return left(`${figure.raw} is now ${show(now)}, which is less.`);
    if (!now && best.what !== 'cell') return left('There is no difference any more.');
    const words = written(figure, now, best.value);
    if (words === null) return left(`${figure.raw} is now ${show(now)}, which cannot be rounded the same way.`);
    if (words !== figure.raw) { made = made.slice(0, figure.at) + words + made.slice(figure.at + figure.raw.length); changed = true; }
  }
  const stem = plain(old.columns[0]).replace(/y$/, '');
  if (fresh.length !== labels.length && COUNTS[labels.length] && stem.length > 3) made = made.replace(new RegExp('\\b' + COUNTS[labels.length] + '(?= (?:\\p{L}+ )?' + escaped(stem) + ')', 'iu'), found => { const n = COUNTS[fresh.length] ?? String(fresh.length); changed = true; return /^[A-Z]/.test(found) ? n[0].toUpperCase() + n.slice(1) : n; });
  // Two names that change places must not be changed twice.
  const names = Object.entries({ ...mine, ...Object.fromEntries(who.filter(x => to(x) !== x && !(x in mine) && time).map(x => [x, to(x)])) });
  if (time) for (const [from, now] of names.sort((a, b) => pair.labels.indexOf(b[0]) - pair.labels.indexOf(a[0]))) made = sayPeriod(made, from, now);
  else { names.forEach(([from], i) => { made = made.replace(word(from), '\u0001' + i + '\u0002'); }); names.forEach(([, now], i) => { made = made.replaceAll('\u0001' + i + '\u0002', now); }); }
  for (const c of cols.toReversed()) { const from = old.columns[c], now = next.columns[pair.column(c)]; if (now && now !== from && when(from) && when(now) && has(text, from)) made = sayPeriod(made, from, now); }
  if (names.some(([from, now]) => from !== now && figures.length) && !time && names.some(([, now]) => !made.includes(now))) return left('The name could not be changed.');
  if (made !== sentence) changed = true;
  // "From 38 to 44" that would now read "from 44 to 36" is another story.
  const ends = s => { const [a, b] = figuresIn(s.replace(/^.*?\b(?=from\b)/i, '')); return a && b && /\b(from|mula)\b.*\bto\b|\bfrom\b/i.test(s) ? Math.sign(b.value - a.value) : 0; };
  if (time && changed && ends(sentence) && ends(made) !== ends(sentence)) return left('This went the other way now.');
  // Half a new sentence is worse than an old one.
  if (unknown.length && (changed || unknown.some(f => f.percent || f.raw.includes(',')))) return left(`${unknown[0].raw}${unknown[0].percent ? '%' : ''} could not be worked out from the old table, so it was not changed.`);
  if (changed && WHY.test(text)) return left('It gives a reason, and the figures under it have changed.');
  const wrong = againstTable(made, next, drawn);
  if (wrong && !againstTable(sentence, old, drawn)) return left(wrong.say);
  if ((up || down) && !time && !claims && said.length) return left('Is this still so with the new figures?');
  // Nothing was changed. That is right only when nothing had to be: otherwise a person is asked, never left to find out.
  const open = figures.filter(weighty).length > shown, about = who.length || said.length || cols.some(c => speaks(text, old.columns[c]));
  if (!changed && (open && (about || SURE.test(text) || AWAY.test(text) || /[₱$€£]|\btotal\b/.test(text)) || !compared && (up || down) && figures.length || !compared && SURE.test(text) && about && !(past(who, pair) && !/\b(since|every|ever|still|until|latest|now)\b/.test(text)))) return left('Is this still so with the new figures?');
  return { text: made };
}
// Something about earlier periods only. It happened, so it stays true.
const past = (who, pair) => pair.time && pair.moved && who.length > 0 && who.every(x => x !== pair.labels.at(-1) && pair.fresh.includes(x));

export function renew(before, after, name, renamed = {}) {
  const old = before.tables.find(t => t.name === name), next = after.tables.find(t => t.name === name), changes = [], left = [];
  if (!old || !next || !numbers(old).length || !next.rows.length) return { changes, left };
  renamed = { ...laterColumns(old, next), ...renamed };
  const pair = pairOf(old, next, renamed), rest = before.tables.filter(t => t !== old), seen = new Set(rest.flatMap(t => numbers(t).flatMap(c => [...t.rows.map(row => row[c]), sum(t.rows.map(row => row[c]).filter(v => typeof v === 'number'))])));
  // Headlines that the app wrote itself are simply written again, whichever way the figures went.
  const own = new Map(), learn = (item, fresh) => { const a = headlines(chartData(before, item)), b = headlines(chartData(after, fresh)); a.forEach((line, i) => { if (b.length === a.length) own.set(line, b[i]); else if (!i && b[0]) own.set(line, b[0]); }); const was = usualOfData(chartData(before, item)), now = usualOfData(chartData(after, fresh)); if (was && now) own.set(was.line, now.line);
    const sizes = fairOfData(chartData(after, fresh)); for (const x of fairOfData(chartData(before, item)) ?? []) { const same = sizes?.find(y => y.name === x.name); if (same) own.set(x.line, same.line); } };
  for (const c of numbers(old)) learn({ ...dataItem('chart', old), values: [old.columns[c]] }, { ...dataItem('chart', next), values: [next.columns[pair.column(c)]] });
  before.slides.forEach((slide, i) => {
    const shown = slide.items.filter(x => x.table === name), foreign = slide.items.some(x => x.table && x.table !== name);
    if (!shown.length && foreign) return;
    const drawn = shown.flatMap(x => x.values ?? []), marks = shown.flatMap(x => x.mark ? [x.mark] : []), all = slide.items.filter(x => x.type === 'text').map(x => x.text).join('\n'), around = [...new Set([...marks, ...named(read(all), pair.labels)])], turn = {};
    const put = (item, field, was, now) => { if (was !== now) changes.push({ slide: i, item: item?.id, field, before: was, after: now }); };
    const words = (item, field, text) => {
      if (!text?.trim()) return;
      if (own.has(text.trim())) return put(item, field, text, own.get(text.trim()));
      // A list of periods is history. It stays true, and only a person can say whether the new period belongs in it.
      if (pair.moved && named(read(text), pair.labels).length > 2) { left.push({ slide: i, item: item?.id, field, text, why: 'A list of periods. Does the new one belong in it?' }); return; }
      // "Top three: 1. Lakeside, 2. San Jose": the order is what the list says.
      const listed = named(read(text), pair.labels).toSorted((a, b) => read(text).indexOf(plain(a)) - read(text).indexOf(plain(b)));
      if (!pair.time && listed.length > 1 && (/\btop\s+(\d|two|three|four|five|ten)\b/i.test(text) || (text.match(/^\s*\d[.)]\s/gm) ?? []).length > 1)) {
        const best = (t, c, get) => t.filter(x => x && get(x, c) !== null).toSorted((a, b) => get(b, c) - get(a, c)).slice(0, listed.length), c = numbers(old).find(c => String(best(pair.labels, c, pair.was)) === String(listed));
        if (c !== undefined && String(best(pair.fresh, c, pair.is)) !== String(listed)) { left.push({ slide: i, item: item?.id, field, text, why: 'The order is now ' + best(pair.fresh, c, pair.is).map(x => `${x} ${show(pair.is(x, c))}`).join(', ') + '.' }); return; }
      }
      let made = '', from = 0;
      for (const sentence of sentences(text)) {
        const at = text.indexOf(sentence, from), result = renewed(sentence, pair, { around, drawn, turn, heading: plain(text.split('\n')[0]), others: figure => !shown.length && rest.length > 0 && seen.has(figure.value) });
        made += text.slice(from, at) + result.text; from = at + sentence.length;
        if (result.left) left.push({ slide: i, item: item?.id, field, text: sentence, why: result.left });
      }
      put(item, field, text, made + text.slice(from));
      // A list of every place is not whole any more when one was added.
      const { added } = pair;
      if (!pair.time && added.length && pair.labels.length > 2 && pair.labels.every(x => has(read(text), x))) left.push({ slide: i, item: item?.id, field, text, why: `${added.join(', ')} ${added.length > 1 ? 'are' : 'is'} new and not in this list.` });
    };
    // The highlighted row follows when it was highlighted for being the highest or the latest.
    for (const item of shown) if (item.mark) {
      const c = old.columns.indexOf(item.values?.[0]), now = pair.moved && item.mark === pair.labels.at(-1) ? pair.fresh.at(-1) : !pair.time && c >= 0 && leaderOf(old, c, true) === item.mark ? leaderOf(next, pair.column(c), true) : null;
      if (now && now !== item.mark) { turn[item.mark] = now; put(item, 'mark', item.mark, now); }
    }
    const texts = slide.items.filter(x => x.type === 'text' && !isSample(x)).sort((a, b) => b.size - a.size);
    for (const item of texts) words(item, 'text', item.text);
    for (const item of shown) words(item, 'title', item.title);
    words(null, 'notes', slide.notes);
  });
  return { changes, left };
}

// Puts the chosen words in. A slide with nothing left to look at no longer asks for it.
export function withWords(project, changes, left = []) {
  const names = [...new Set(project.tables.flatMap(labelsOf))].filter(Boolean).slice(0, 5000);
  return { ...project, slides: project.slides.map((slide, i) => {
    const mine = changes.filter(x => x.slide === i), notes = mine.find(x => x.field === 'notes');
    const items = mine.length ? slide.items.map(item => mine.filter(x => x.item === item.id).reduce((made, x) => { const next = { ...made, [x.field]: x.after }; return x.field === 'text' ? { ...next, size: sizeFor(slide.items, next) } : next; }, item)) : slide.items;
    const said = () => read([slide.notes, ...items.map(x => x.type === 'text' ? x.text : x.title ?? '')].join('\n'));
    const quiet = slide.check && !left.some(x => x.slide === i) && (mine.some(x => x.field !== 'mark') || !/\d/.test(said()) && !named(said(), names).length);
    return mine.length || quiet ? { ...slide, items, ...(notes && { notes: notes.after }), ...(quiet && { check: undefined }) } : slide;
  }) };
}

// Several tables may come at once, from one workbook. The words are followed table by table and compared with where they began.
export function followed(project, news) {
  let bare = project, full = project; const left = [];
  for (const [name, next, renamed] of news) {
    const before = full;
    bare = replaceTable(bare, name, next, renamed); full = replaceTable(full, name, next, renamed);
    const found = renew(before, full, name, renamed);
    full = withWords(full, found.changes); left.push(...found.left);
  }
  const changes = bare.slides.flatMap((slide, i) => [...slide.items.flatMap((item, k) => ['text', 'title', 'mark'].flatMap(field => item[field] !== full.slides[i].items[k][field] ? [{ slide: i, item: item.id, field, before: item[field], after: full.slides[i].items[k][field] }] : [])),
    ...(slide.notes !== full.slides[i].notes ? [{ slide: i, item: undefined, field: 'notes', before: slide.notes, after: full.slides[i].notes }] : [])]);
  return { project: bare, changes, left };
}

// A slide that says what changed since last time: before and now for every place that stands in both tables.
const CHANGED = ' changes', BEFORE = 'Before', NOW = 'Now';
export function whatChanged(old, next, column, renamed = {}) {
  const pair = pairOf(old, next, { ...laterColumns(old, next), ...renamed }), c = old.columns.indexOf(column), d = pair.column(c);
  if (pair.time || c < 1 || d < 1) return null;
  const rows = pair.labels.filter(x => x && pair.single(x) && pair.was(x, c) !== null && pair.is(x, c) !== null).map(x => [x, pair.was(x, c), pair.is(x, c)]);
  if (rows.length < 2 || rows.length > 12 || rows.every(row => row[1] === row[2])) return null;
  return makeTable(old.name.slice(0, 31 - CHANGED.length) + CHANGED, [[old.columns[0], BEFORE, NOW], ...rows]);
}
export function changeWords(table, column) {
  const moved = table.rows.map(([x, a, b]) => [x, tidy(b - a)]), up = moved.filter(x => x[1] > 0).sort((a, b) => b[1] - a[1]), down = moved.filter(x => x[1] < 0).sort((a, b) => a[1] - b[1]);
  const [a, b] = [1, 2].map(i => sum(table.rows.map(row => row[i]))), say = list => list.slice(0, 3).map(([x, n]) => `${x} ${n > 0 ? '+' : '−'}${show(Math.abs(n))}`).join(', ') + (list.length > 3 ? ` and ${list.length - 3} more` : '');
  const still = moved.length - up.length - down.length;
  return [!adds(column) || a === b ? `${column}: ${up.length} up, ${down.length} down` : `${column} ${b > a ? 'rose' : 'fell'} from ${show(a)} to ${show(b)}`,
    [up.length && 'Up: ' + say(up) + '.', down.length && 'Down: ' + say(down) + '.', still && `The same: ${still}.`].filter(Boolean).join('  ')];
}
export const changeSlide = (table, column) => { const [line, more] = changeWords(table, column); return { notes: '', items: [heading(line), { ...dataItem('chart', table, { x: .7, y: 1.9, w: 11.9, h: 4.4 }), kind: 'column', values: [BEFORE, NOW], title: column }, words(more, .7, 6.55, 11.9, .7, 22)] }; };
// Puts the slide after the first one that shows these figures. The one from last time is replaced where it stands.
export function withChange(project, name, made, column) {
  const at = project.slides.findIndex(slide => slide.items.some(x => x.table === made.name)), slide = changeSlide(made, column), there = project.tables.some(t => t.name === made.name);
  const shown = project.slides.findIndex(s => s.items.some(x => x.table === name));
  return { ...project, tables: there ? project.tables.map(t => t.name === made.name ? made : t) : [...project.tables, made], slides: at >= 0 ? project.slides.with(at, { ...slide, notes: project.slides[at].notes }) : project.slides.toSpliced(shown + 1, 0, slide) };
}
export const mainColumn = (project, name) => { const t = project.tables.find(x => x.name === name), used = project.slides.flatMap(s => s.items.filter(x => x.table === name).flatMap(x => x.values ?? [])), list = numbers(t).map(c => t.columns[c]); return list.toSorted((a, b) => used.filter(x => x === b).length - used.filter(x => x === a).length)[0]; };

// A file that has the same places and columns as a table that is already here brings its next figures.
export function comesNext(project, tables) {
  for (const next of tables) for (const old of project.tables) {
    const later = laterColumns(old, next), columns = old.columns.map(x => later[x] ?? x), labels = labelsOf(old).filter(Boolean), fresh = new Set(labelsOf(next));
    if (old.columns[0] === next.columns[0] && columns.filter(x => next.columns.includes(x)).length >= old.columns.length * .6 && labels.length > 1 && labels.filter(x => fresh.has(x)).length >= labels.length / 2 && JSON.stringify([old.columns, old.rows]) !== JSON.stringify([next.columns, next.rows])) return { name: old.name, next };
  }
  return null;
}
