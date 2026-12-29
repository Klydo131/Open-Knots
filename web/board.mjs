// The Union board: reads a folder of reports, shows the history of a union, and plays it on a big screen.
// The folder is only read. Nothing is copied into the browser except which folder it was.
import { MAX_FILE, MEASURES, STEPS, TEMPLATE, buildHistory, valueOf, shown, members, breakdown, bandsOf, reporting, comparison, usualOf, fairTimes, fairTable, sizeable, inWords, togetherInWords, movesOf, changesBetween, periods, periodName, span,
  stepsIn, topOrgs, parentOf, hasMembers, measuresOf, correctionsOf, say, historyTable, membersTable, sampleFiles, latestChange, gapsIn, changeTable, recordsOf, recordsTable, tileMeasures, totalsTable, DAY_TEMPLATE, STANDARD, RULES, PROGRAMS, templateBook, earlier as sooner, latestFor, reaches, shortName, startsYear, stepOf } from './history.mjs';
import { clip, parseDelimited, toCsv } from './table.mjs';
import { makeWorkbook, readWorkbook } from './office.mjs';
import { readKey, writeKey } from './store.mjs';
import { calm, svg, makeWorld, shownValue } from './world.mjs';
import { keepPlace, lookNow, takeDeck, takeTables } from './builder.mjs';
import { decisionsDeck } from './layouts.mjs';
import { keyAction, stepIndex } from './story.mjs';
import { LOCKED_REPORT, SAMPLE_PASSWORD, lockReport, lockedName, openReport } from './lock.mjs';
import { confirmed } from './account.mjs';
import { STANDING, checkReport, nameOf, sameOffice, session, standing } from './card.mjs';
import { mailboxTool, openedMailboxes, tryMailbox } from './mailbox.mjs';
import { ask, handOver, lockChoice, passwordBox, showBox } from './ask.mjs';
import { grown } from './days.mjs';
import { decideCard, restartSample } from './decide.mjs';
import { depthParts, depthSvg, flat, turnable } from './depth.mjs';

const EVERY = 5000, SCENE = 14000, MOST = () => innerHeight > innerWidth ? 6 : 8;
const files = new Map(); // path: { sig, when, tables, error, locked }
let own = []; // How the person said that a union's own columns are counted: [name, kind].
const passwords = []; // Typed since the page opened. They are never saved.
let typing = ''; // A password being typed stays when a new report redraws the page.
let source = null; // { kind: 'folder' | 'files' | 'sample', name, handle, state, checked }
let history = null, news = [], fresh = new Set(), freshUntil = 0;
let at = { org: '', measure: '', step: '', period: '', shown: [] };
let arrived = [], earlier = null, playing = 0, lastDrawn = '', started = false, reading = null, stale = false, timer = 0, screen = null, refresh = () => {}, onPage = () => false;
export const folderSupported = () => 'showDirectoryPicker' in globalThis;
const clock = new Intl.DateTimeFormat(undefined, { timeStyle: 'short' });

async function readSource(file) {
  if (/\.(xls|xlsm|ods)$/i.test(file.name)) throw new Error('Save this file again as an Excel workbook (.xlsx) or a CSV.');
  if (/\.gsheet$/i.test(file.name)) throw new Error('This is only a link to a Google Sheet. Keep the sheet in the folder as an Excel file (.xlsx).');
  if (LOCKED_REPORT.test(file.name)) {
    // Locking makes a file about twice as large.
    if (file.size > MAX_FILE * 2) throw new Error('This locked file is too large.');
    const inside = await openReport(await file.text(), [...passwords, ...openedMailboxes()]);
    if (!inside) throw Object.assign(new Error('This report is locked. Type its password on the board.'), { locked: file });
    const signed = inside.signed && await checkReport(inside.signed, { name: inside.name, when: inside.when, to: inside.to, data: inside.bytes });
    return Object.assign(await readSource(new File([inside.bytes], inside.name)), { signed, when: Math.min(file.lastModified, inside.when ?? file.lastModified) });
  }
  if (file.size > MAX_FILE) throw new Error('This file is larger than 20 MB.');
  if (/\.xlsx$/i.test(file.name)) {
    if (!globalThis.JSZip) await new Promise(done => addEventListener('load', done, { once: true }));
    return readWorkbook(await file.arrayBuffer());
  }
  let text;
  try { text = new TextDecoder('utf-8', { fatal: true }).decode(await file.arrayBuffer()); } catch (error) {
    if (error instanceof TypeError) throw new Error('Save this file as “CSV UTF-8”.');
    throw error;
  }
  const [head, ...rows] = parseDelimited(text);
  return [{ name: 'CSV', columns: head.map(cell => cell.trim()), rows: rows.map(row => row.map(cell => cell.trim() === '' ? null : cell)) }];
}
// Every mission can have its own folder inside the shared one.
async function* walk(folder, path = '', depth = 0) {
  for await (const [name, handle] of folder.entries()) {
    if (/^[.~]/.test(name)) continue;
    if (handle.kind === 'directory') { if (depth < 3) yield* walk(handle, path + name + '/', depth + 1); } else if ((/\.(csv|xlsx|gsheet|xls|xlsm|ods)$/i.test(name) || LOCKED_REPORT.test(name))) yield { path: path + name, handle };
  }
}
// Who signed a report, and what that says to the office that reads it. A report that names other organizations than its signer is worth a question.
let people = [];
function signerOf({ path, orgs }) {
  const signed = files.get(path)?.tables.signed;
  if (!signed) return 'Not signed';
  const [who] = signed.chain, names = [...orgs].flatMap(id => { const up = []; for (let n = 0; history.orgs.has(id) && n < 9; n++, id = parentOf(history, id)) up.push(history.orgs.get(id).name); return up; });
  return nameOf(who) + '. ' + STANDING[standing(signed, session.me, people)] + '.' + (names.some(name => sameOffice(name, who.org)) ? '' : ' The report is about another office.');
}
async function take(path, file) {
  const sig = file.size + '|' + file.lastModified, old = files.get(path), mine = source;
  if (old?.sig === sig) return false;
  // Another source may be chosen while a file is read. It must not get this one's figures.
  try { const tables = await readSource(file); if (mine !== source) return false; files.set(path, { sig, when: tables.when ?? file.lastModified, tables, error: '' }); } catch (error) {
    if (mine !== source) return false;
    if (error.name === 'NotFoundError') throw error;
    // A half-synced or locked file keeps its last good figures and is tried again.
    files.set(path, { when: file.lastModified, tables: [], ...old, sig: error.name === 'NotReadableError' ? '' : sig, error: error.name === 'NotReadableError' ? 'This file is in use. It will be read again.' : error.message, locked: error.locked });
    return old?.error !== files.get(path).error;
  }
  return true;
}

// Opens what a new password can open, and says how many reports that were.
async function tryPassword(password) {
  if (!password) throw new Error('Type the password first.');
  const waiting = [...files].filter(([, file]) => file.locked), mine = source, known = passwords.includes(password);
  const mailbox = await tryMailbox(password);
  if (!known) passwords.unshift(password);
  for (const [path, file] of waiting) {
    file.sig = '';
    await take(path, file.locked);
    // Another folder was chosen while this one was being opened.
    if (mine !== source) return 0;
  }
  const opened = waiting.filter(([path]) => files.has(path) && !files.get(path).locked && !files.get(path).error).length;
  if ((mailbox || !opened) && !known) passwords.splice(passwords.indexOf(password), 1);
  if (!opened) { throw new Error(waiting.some(([path]) => files.get(path)?.sig === '') ? 'A locked report is in use or was just changed. Try again in a few seconds.' : 'This password does not open any of the locked reports.'); }
  rebuild();
  return opened;
}

function rebuild() {
  // Stays set when the files cannot be put together, so the board never says "live" over old figures.
  stale = true;
  const next = buildHistory([...(own.length ? [{ name: 'Your own measures', when: 0, tables: [{ name: 'Measures', columns: ['Measure', 'Kind'], rows: own }] }] : []), ...[...files].map(([name, file]) => ({ name, ...file }))]);
  if (history) {
    const { groups, gone } = changesBetween(history, next), time = Date.now();
    const lines = groups.map(g => ({ time, org: g.org, text: g.name + (g.isNew ? ' sent figures for ' : ' changed ' + g.measures.map(m => next.measures[m].label.toLowerCase()).join(', ') + ' for ') + periodName(g.period) }));
    if (gone) lines.push({ time, text: say(gone) + (gone === 1 ? ' figure is' : ' figures are') + ' no longer in the folder' });
    news = [...lines, ...news].slice(0, 30);
    if (groups.length) { fresh = new Set(groups.flatMap(g => g.measures.map(m => [g.org, m, g.period].join('|')))); freshUntil = time + 60000; }
    arrived = groups; earlier = history;
  }
  history = next;
  settle();
  stale = false;
}
// Keeps what is on screen when the data changes, and picks a sensible start.
const tops = () => topOrgs(history).filter(id => measuresOf(history, id).length);
function settle() {
  if (!history.facts) return;
  const newest = () => { const list = periods(history, at.step); return list.findLast(p => Object.keys(history.measures).some(m => valueOf(history, at.org, m, p))) ?? list.at(-1); };
  const steps = stepsIn(history), wasLast = !at.period || at.period === at.last;
  // The union that is reported on now comes before one that has ended.
  if (!history.orgs.has(at.org) || !measuresOf(history, at.org).length) at.org = tops().sort((a, b) => history.orgs.get(b).until - history.orgs.get(a).until || members(history, b, lastPeriod()).ids.length - members(history, a, lastPeriod()).ids.length)[0];
  if (!steps.includes(at.step)) at.step = steps.includes('quarter') ? 'quarter' : steps[0];
  const measures = measuresOf(history, at.org);
  if (!measures.includes(at.measure)) at.measure = measures.includes('baptism') ? 'baptism' : measures[0];
  // A measure that nobody counts every week is shown by the shortest time that it is counted for.
  if (!reaches(history, at.measure, at.step)) at.step = steps.findLast(name => reaches(history, at.measure, name));
  at.shown = at.shown.filter(m => measures.includes(m));
  if (!at.shown.length) at.shown = ['membership', 'baptism', 'profession_of_faith'].filter(m => measures.includes(m));
  if (!at.shown.length) at.shown = measures.slice(0, 3);
  const last = newest();
  if (wasLast || !periods(history, at.step).includes(at.period)) at.period = last;
  at.last = last;
}
const STEP_NAMES = { day: 'Day', week: 'Week', month: 'Month', quarter: 'Quarter', year: 'Year' }, WINDOW = { day: 35, week: 26 };
// Another measure or another length of time. When the two do not go together, the other one follows.
function showMeasure(m) { at.measure = m; if (!reaches(history, m, at.step)) at.period = ''; settle(); }
function showStep(name) {
  if (!reaches(history, at.measure, name)) at.measure = measuresOf(history, at.org, name)[0] ?? Object.keys(history.measures).find(m => reaches(history, m, name));
  at.step = name; at.period = ''; settle();
}
const lastPeriod = () => { const step = stepsIn(history)[0]; return periods(history, step).at(-1); };

async function look() {
  if (reading === source || source?.kind !== 'folder' || !source.handle) return;
  reading = source;
  const was = source.state, mine = source;
  try {
    const seen = new Set();
    let changed = false;
    for await (const { path, handle } of walk(mine.handle)) {
      if (seen.size >= 2000) throw new Error('This folder holds more than 2,000 reports. Choose a smaller one.');
      seen.add(path);
      // A file that vanished since the folder was listed is gone from the next list.
      try { const file = await handle.getFile(); if (mine === source) changed = await take(path, file) || changed; } catch (error) { if (error.name !== 'NotFoundError') throw error; }
      if (mine !== source) return;
    }
    if (mine !== source) return;
    for (const path of files.keys()) if (!seen.has(path)) { files.delete(path); changed = true; }
    source.state = 'live'; source.checked = Date.now(); source.error = '';
    if (changed || stale || !history) { rebuild(); refresh(); screen?.paint(true); } else if (was !== 'live') { refresh(); screen?.paint(); }
  } catch (error) {
    if (mine !== source) return;
    source.state = error.name === 'NotAllowedError' ? 'paused' : 'gone';
    source.error = ['NotFoundError', 'NotAllowedError'].includes(error.name) ? '' : error.message;
    if (was !== source.state) { refresh(); screen?.paint(); }
  } finally { if (reading === mine) reading = null; }
  screen?.tick();
  document.querySelector('.board-checked')?.replaceChildren(checkedText());
}
const checkedText = () => source?.checked ? 'Checked ' + clock.format(source.checked) : '';
function keepLooking() {
  clearTimeout(timer);
  timer = setTimeout(async () => { if (onPage() || screen) await look(); if (onPage() || screen) keepLooking(); }, EVERY);
}
const remember = () => writeKey('board', source?.kind === 'folder' ? { handle: source.handle, name: source.name } : null).then(() => writeKey('boardview', source?.kind === 'folder' ? { org: at.org, shown: at.shown, own } : null)).catch(() => {});
function begin(next) { typing = ''; stale = false; files.clear(); history = null; news = []; fresh = new Set(); at = { org: '', measure: '', step: '', period: '', shown: [] }; own = []; source = next; }

function trend(width, height, { upto = Infinity, onPick, tip } = {}) {
  const list = periods(history, at.step), most = WINDOW[at.step] ?? list.length, from = Math.max(0, list.length - most * (Math.floor((list.length - 1 - Math.max(0, list.indexOf(at.period))) / most) + 1)), all = list.slice(from, from + most), level = history.measures[at.measure].kind === 'level';
  upto -= from;
  const points = all.map((p, i) => { const x = shown(history, at.org, at.measure, p); return { p, i, hidden: x?.hidden, before: members(history, at.org, p).before && x?.basis !== 'reported', full: x?.complete, value: x?.value ?? null }; });
  const values = points.map(x => x.value).filter(v => v !== null), high = Math.max(1, ...values), low = level && values.length ? Math.min(...values) : Math.min(0, ...values);
  const rough = ((high - (level ? low : Math.min(0, low))) || high) / 4, unit = 10 ** Math.floor(Math.log10(rough)), tick = Math.max([1, 2, 2.5, 5, 10].find(n => n * unit >= rough) * unit, high >= 4 || Object.hasOwn(MEASURES, at.measure) ? 1 : 0);
  const floor = Math.floor(low / tick) * tick, roof = Math.ceil(high / tick) * tick || 1;
  const left = 14 + 8 * say(roof).length, right = level ? 14 : 14 + 7 * say(roof).length, top = 30, bottom = 30, slot = (width - left - right) / all.length;
  const x = i => left + slot * (i + .5), y = v => top + (height - top - bottom) * (1 - (v - floor) / (roof - floor || 1));
  const node = svg('svg', { viewBox: '0 0 ' + width + ' ' + height, class: 'trend', role: 'img' });
  for (let v = floor; v <= roof + tick / 2; v += tick) node.append(svg('line', { class: 'grid', x1: left, x2: width - right, y1: y(v), y2: y(v) }), svg('text', { x: left - 8, y: y(v) + 4, 'text-anchor': 'end' }, say(Math.round(v * 1e6) / 1e6)));
  // Each label needs room, and a year is easier to scan than every quarter.
  const every = [1, 2, 4, 8, 12, 24, 48].find(n => n * slot >= 58) ?? 96, first = Math.max(0, all.findIndex(startsYear)), whole = every * STEPS[at.step] % 12 === 0;
  all.forEach((p, i) => { if ((i - first) % every === 0) node.append(svg('text', { x: x(i), y: height - 8, 'text-anchor': 'middle' }, whole ? p.slice(0, 4) : shortName(p))); });
  let labeled = -Infinity;
  for (const { period, text } of movesOf(history, at.org)) {
    const i = all.findLastIndex(p => span(p)[0] <= span(period)[0]);
    if (i >= 0 && i <= upto) node.append(svg('g', {}, svg('title', {}, period + ': ' + text), svg('line', { class: 'move', x1: x(i) - slot / 2, x2: x(i) - slot / 2, y1: top - 14, y2: height - bottom }), ...(x(i) - labeled > 90 ? [svg('text', { class: 'move-label', x: x(i) - slot / 2 + 5, y: top - 6 }, 'Reorganized')] : [])));
    if (i >= 0 && i <= upto && x(i) - labeled > 90) labeled = x(i);
  }
  const drawn = points.filter(point => point.i <= upto), band = usualOf(history, at.org, at.measure, at.period), here = points.find(point => point.p === at.period);
  if (level) {
    let path = '', open = false;
    for (const point of drawn) { if (point.value === null) { open = false; continue; } path += (open ? 'L' : 'M') + x(point.i) + ' ' + y(point.value); open = true; }
    node.append(svg('path', { class: 'level', d: path }));
  }
  for (const point of drawn) {
    if (point.hidden) node.append(svg('text', { x: x(point.i), y: height - bottom - 6, 'text-anchor': 'middle' }, '*'));
    if (point.value === null) continue;
    const kind = 'mark' + (point.before ? ' before' : '') + (point.full ? '' : ' partly') + (point.p === at.period ? ' now' : ''), wide = Math.min(44, Math.max(2, slot - 3)), base = y(Math.max(0, floor));
    node.append(level ? svg('circle', { class: kind, cx: x(point.i), cy: y(point.value), r: point.p === at.period ? 6 : Math.min(4, slot / 3) })
      : svg('rect', { class: kind, x: x(point.i) - wide / 2, y: Math.min(y(point.value), base), width: wide, height: Math.max(1, Math.abs(base - y(point.value))), rx: Math.min(3, wide / 4) }));
  }
  // What is usual for the chosen time, from where its past begins.
  if (band && here && here.i <= upto) {
    const high = y(Math.min(roof, band.high)), low = y(Math.max(floor, band.low)), start = x(Math.max(0, here.i - band.past)) - slot / 2, end = x(here.i) + slot / 2, line = v => svg('line', { x1: start, x2: end, y1: v, y2: v });
    node.append(svg('g', { class: 'usual' }, svg('title', {}, band.words), svg('rect', { x: start, y: high, width: end - start, height: Math.max(1, low - high) }), line(high), line(low), svg('text', { x: start + 4, y: high - 6 }, band.season ? 'usual at this time of year' : 'usual')));
  }
  const now = drawn.find(point => point.p === at.period && point.value !== null);
  // Under the point when the line comes from above, so the number does not cover it.
  const under = now && level && drawn.at(-1) === now && drawn.at(-2)?.value > now.value && y(now.value) + 24 < height - bottom;
  // Beside a taller column the number leans the other way, so it never sits on a column that is not its own.
  const next = way => !level && drawn.find(point => now && point.i === now.i + way)?.value > now?.value, lean = next(-1) === next(1) ? 0 : next(-1) ? 1 : -1, edge = now && x(now.i) - lean * Math.min(44, Math.max(2, slot - 3)) / 2;
  if (now) node.append(svg('text', { class: 'now-label', x: lean ? edge : Math.min(width - right - 26, Math.max(left + 26, edge)), y: y(now.value) + (under ? 22 : -11), 'text-anchor': ['end', 'middle', 'start'][lean + 1] }, say(now.value)));
  // The whole height of a slot answers the pointer, because a thin column is hard to hit.
  for (const point of drawn) {
    const hit = svg('rect', { class: 'hit', x: x(point.i) - slot / 2, y: top, width: slot, height: height - top - bottom });
    if (onPick) hit.onclick = () => onPick(point.p);
    if (tip) {
      hit.onpointermove = event => tip(event, [periodName(point.p), point.hidden ? 'Hidden' : point.value === null ? 'No report' : say(point.value), point.full ? comparison(history, at.org, at.measure, point.p) : point.value === null ? '' : 'Not complete', point.full && usualOf(history, at.org, at.measure, point.p)?.short]);
      hit.onpointerleave = () => tip();
    }
    node.append(hit);
  }
  const ends = points.filter(point => point.value !== null);
  node.setAttribute('aria-label', history.measures[at.measure].label + ' by ' + at.step + (ends.length ? ', from ' + say(ends[0].value) + ' in ' + periodName(ends[0].p) + ' to ' + say(ends.at(-1).value) + ' in ' + periodName(ends.at(-1).p) : '') + (level && floor > 0 ? '. The scale starts at ' + say(floor) : ''));
  return { node, floor: level && floor > 0 ? floor : 0, before: points.some(point => point.before && point.value !== null), partly: points.some(point => point.value !== null && !point.full), hidden: points.some(point => point.hidden) };
}

// The last three years of one figure, or the last weeks, small. A missing or hidden count leaves a gap.
function spark(measure, period) {
  const w = 160, h = 34, step = stepOf(period), list = periods(history, step), some = list.slice(0, list.indexOf(period) + 1).slice(-({ day: 28, week: 26 }[step] ?? 36 / STEPS[step])).map(p => shown(history, at.org, measure, p)), values = some.map(x => x?.value ?? null), known = values.filter(v => v !== null), node = svg('svg', { viewBox: `0 0 ${w} ${h}`, preserveAspectRatio: 'none', 'aria-hidden': 'true' });
  if (known.length < 3) return node;
  const flow = history.measures[measure].kind === 'flow', high = Math.max(...known), low = flow ? Math.min(0, ...known) : Math.min(...known), slot = w / some.length, y = v => 4 + (h - 8) * (high === low ? .5 : (high - v) / (high - low));
  let path = '', open = false;
  values.forEach((v, i) => {
    if (v === null) { open = false; return; }
    if (flow) node.append(svg('rect', { class: some[i].complete ? '' : 'partly', x: i * slot + 1, width: Math.max(1, slot - 2), y: Math.min(y(v), y(0) - 1), height: Math.max(1, Math.abs(y(0) - y(v))), rx: 1.5 }));
    else { path += (open ? 'L' : 'M') + (i * slot + slot / 2).toFixed(1) + ' ' + y(v).toFixed(1); open = true; }
  });
  if (!flow) node.append(svg('path', { d: path }));
  return node;
}
// What the headline number is, in words.
function facts() {
  const { total, before, adds } = breakdown(history, at.org, at.measure, at.period), notes = [];
  // The marks beside the number already say how many reports are in.
  const said = total?.basis === 'members' ? total.note.replace(/^\d+ of \d+ reported(, )?/, '') : total?.note;
  if (said) notes.push(said[0].toUpperCase() + said.slice(1));
  if (total?.draft) notes.push('Includes draft figures');
  if (adds !== null) notes.push('Its own report. The organizations in it add up to ' + say(adds));
  if (before && total && total.basis !== 'reported') notes.push('Before ' + history.orgs.get(at.org).name + ' began. The organizations in it now are added together');
  return { value: total?.value ?? null, words: !total ? 'No report' : total.hidden ? 'Hidden' : say(total.value), compare: total ? comparison(history, at.org, at.measure, at.period) : '', usual: total ? usualOf(history, at.org, at.measure, at.period)?.words ?? '' : '', notes };
}

// Whether an organization is the given one or somewhere under it. It may be gone when its file was removed.
const within = (id, top) => { for (let n = 0; history.orgs.has(id) && n < 9; n++, id = parentOf(history, id)) if (id === top) return true; return false; };
const covers = (big, small) => { const [a, m] = span(big), [b, n] = span(small); return b >= a && b + n <= a + m; };
// People who join are shown as people. Every other measure is shown as ribbons.
const joining = m => ['baptism', 'former_member_baptism', 'profession_of_faith', 'transfer_in'].includes(m);
function picture(period = at.period) {
  const was = at.period;
  at.period = period;
  const view = breakdown(history, at.org, at.measure, period), states = new Map(reporting(history, at.org, period, at.measure).map(x => [x.id, x.state])), now = Date.now() < freshUntil;
  const rows = view.rows.map(row => ({ ...row, state: states.get(row.id), opens: measuresOf(history, row.id).length > 0, fresh: now && [...fresh].some(key => { const [org, measure, when] = key.split('|'); return measure === at.measure && covers(period, when) && within(org, row.id); }), compare: row.value === null ? '' : comparison(history, row.id, at.measure, period), usual: row.value === null ? '' : usualOf(history, row.id, at.measure, period)?.short }));
  const known = facts(), list = periods(history, at.step), upto = list.slice(0, Math.max(list.indexOf(at.last), list.indexOf(period)) + 1), kind = joining(at.measure) ? 'gathering' : 'ribbons', series = bandsOf(history, at.org, at.measure, upto, MOST()), moves = movesOf(history, at.org);
  if (kind === 'gathering' && series.bands.at(-1)?.color < 0) known.notes.push('The ' + (series.bands.length - 1) + ' largest are drawn, ' + series.bands.at(-1).name + ' are not');
  const result = { ...known, kind, series, rows, list: upto, index: upto.indexOf(period), key: [at.org, at.measure, at.step].join('|'), flow: history.measures[at.measure].kind === 'flow',
    events: moves.map(move => upto.findLastIndex(p => span(p)[0] <= span(move.period)[0])),
    reports: view.total?.own ? [] : view.rows.map(row => row.hidden || row.value !== null), name: history.orgs.get(at.org).name, label: history.measures[at.measure].label, period: periodName(period), loose: view.before,
    caption: moves.filter(move => move.period === period).map(move => move.text).join(' ') };
  at.period = was;
  return result;
}

// The membership from one count to the next, up to the chosen period.
function crossing() {
  // Members may be counted by quarter while the page shows weeks.
  const name = reaches(history, 'membership', at.step) ? at.step : stepsIn(history).findLast(s => reaches(history, 'membership', s)), list = name ? periods(history, name) : [], change = measuresOf(history, at.org).includes('membership') ? latestChange(history, at.org, list.filter(p => span(p)[0] <= span(at.period)[0])) : null;
  if (!change) return null;
  const { added, subtracted, net, opening, closing, start, from, to, absent, full, secret, gap, draft } = change, sure = side => side.every(x => x.full && x.value !== null);
  const joined = added.filter(x => joining(x.measure) && x.measure !== 'transfer_in'), lost = subtracted.filter(x => ['dropped', 'missing'].includes(x.measure)), many = joined.reduce((sum, x) => sum + x.value, 0);
  return { change, kind: 'crossing', series: change, rows: [...added, ...subtracted].map(x => ({ name: x.label, value: x.value, hidden: x.value === null })), key: 'change|' + at.org, name: history.orgs.get(at.org).name,
    label: 'Added and subtracted', period: from === to ? periodName(to) : periodName(from) + ' to ' + periodName(to), value: net, words: (net > 0 ? '+' : net < 0 ? '−' : '') + say(Math.abs(net)), reports: [], events: [],
    compare: 'From ' + say(opening) + ' to ' + say(closing) + ' members',
    lost: lost.length === 2 && sure(lost) && joined.length && sure(joined) && many >= 100 ? Math.round((lost[0].value + lost[1].value) / many * 100) : null,
    notes: [draft && 'Includes draft figures', !full && 'Not every report is in, so the difference is not worked out', secret && 'Some counts are hidden, so the difference is not worked out', absent.length && 'Nobody reported: ' + absent.join(', '), gap && say(Math.abs(gap)) + (gap > 0 ? ' more' : ' fewer') + ' members than the reports explain'].filter(Boolean) };
}

const tipOn = (element, hover) => (event, lines) => { hover.hidden = !lines; if (!lines) return; hover.replaceChildren(...lines.filter(Boolean).map((line, i) => element(i === 1 ? 'strong' : 'span', '', line))); hover.style.left = Math.min(innerWidth - hover.offsetWidth - 8, event.clientX + 14) + 'px'; hover.style.top = Math.max(8, event.clientY - hover.offsetHeight - 12) + 'px'; };
// Key figures as buttons. A figure that is counted less often than the chosen time stands there with its own date.
function tilesOf({ element, action }, redraw, most) {
  const h = history, list = periods(h, at.step);
  return tileMeasures(measuresOf(h, at.org), at.measure, most).map(m => {
    const value = element('strong'), about = element('small'), line = element('span', 'board-spark'), node = action('', () => { showMeasure(m); redraw(); });
    node.className = 'board-tile'; node.dataset.key = 'm ' + m; node.setAttribute('aria-pressed', String(m === at.measure));
    node.replaceChildren(element('span', '', h.measures[m].label), value, about, line);
    return { node, draw() {
      // While reports are missing, the last full figure stands beside the new one.
      const now = shown(h, at.org, m, at.period), x = now ?? latestFor(h, at.org, m, at.period), before = now && !now.complete && list.slice(0, list.indexOf(at.period)).findLast(p => { const y = shown(h, at.org, m, p); return y?.complete && !y.hidden; });
      value.textContent = !x ? 'No report' : x.hidden ? 'Hidden' : say(x.value); value.className = x && !x.hidden ? '' : 'none';
      about.textContent = (now ? comparison(h, at.org, m, at.period) : x && 'Newest: ' + periodName(x.period) + (x.complete ? '' : ', not all in yet')) || (before ? (/last known/.test(now.note) ? 'With last known figures. ' : 'Not all in yet. ') + periodName(before) + ': ' + say(shown(h, at.org, m, before).value) : x ? 'Nothing earlier to compare' : '\u00a0');
      line.replaceChildren(...(x ? [spark(m, now ? at.period : x.period)] : []));
    } };
  });
}
// Day, week, month, quarter and year always stand there. The ones nobody has reported yet cannot be pressed.
function stepsRow({ element, action }, redraw) {
  const there = stepsIn(history), row = element('div', 'board-steps-row', ...Object.entries(STEP_NAMES).map(([name, label]) => {
    const node = action(label, () => { showStep(name); redraw(); });
    node.dataset.key = 's ' + name; node.setAttribute('aria-pressed', String(name === at.step));
    if (!there.includes(name)) { node.disabled = true; node.title = 'No report has figures by ' + name + ' yet'; }
    return node;
  }));
  row.setAttribute('role', 'group'); row.setAttribute('aria-label', 'Show by');
  return row;
}

export function board(ui) {
  // A page that is drawn again while history plays rests on the newest period.
  if (playing) { clearInterval(playing); playing = 0; at.period = at.last; }
  const { element, action, text, toolbar, select, check, card, table, status, download } = ui;
  onPage = ui.active;
  const redraw = () => keepPlace(ui.render);
  refresh = () => { if (onPage()) redraw(); };
  const attempt = task => async () => { status(''); try { await task(); } catch (error) { if (error.name !== 'AbortError') status(error.message, true); } };
  const button = (title, task, primary) => action(title, attempt(task), primary);
  const top = (...actions) => element('div', 'page-title', element('div', '', element('h1', '', 'Union board'), text('The history of a union in one place, and a live screen to show it.')), toolbar(...actions));
  confirmed().then(found => { if (JSON.stringify(found) !== JSON.stringify(people)) { people = found; refresh(); } });
  if (!started) {
    started = true;
    readKey('board').then(async kept => {
      if (!kept?.handle || source) return;
      const seen = await readKey('boardview').catch(() => null) ?? kept;
      if (source) return;
      begin({ kind: 'folder', name: kept.name, handle: kept.handle, state: 'paused' });
      at.org = seen.org ?? ''; at.shown = seen.shown ?? []; own = seen.own ?? [];
      if (await kept.handle.queryPermission({ mode: 'read' }) === 'granted') await look();
      refresh();
    }).catch(() => {});
  } else if (source?.kind === 'folder' && source.state !== 'paused') look();
  if (source?.kind === 'folder') keepLooking();

  const ready = () => document.querySelector('.page-title .primary')?.focus({ preventScroll: true });
  const connect = async () => {
    const handle = await showDirectoryPicker({ id: 'union-board', mode: 'read' });
    begin({ kind: 'folder', name: handle.name, handle, state: 'reading' });
    status('Reading ' + handle.name + '…');
    await look();
    await remember(); keepLooking(); redraw(); ready();
    status(!files.size ? 'There are no Excel or CSV files in ' + handle.name + ' yet. New ones will appear here by themselves.' : '');
  };
  const input = element('input');
  Object.assign(input, { type: 'file', multiple: true, accept: '.csv,.xlsx,.json', hidden: true });
  input.onchange = attempt(async () => {
    if (!input.files.length) return;
    begin({ kind: 'files', name: input.files.length + (input.files.length === 1 ? ' file' : ' files'), state: 'files' });
    // Two churches can send files with one name. Neither may push the other out.
    for (const file of input.files) { let name = file.name; for (let n = 2; files.has(name); n++) name = file.name + ' (' + n + ')'; await take(name, file); }
    rebuild(); redraw(); ready();
  });
  const sample = last => { if (!last) restartSample(); if (!last) begin({ kind: 'sample', name: 'Sample data', state: 'files' }); sampleFiles(last).forEach(file => files.set(file.name, file)); if (last) source.done = true; rebuild(); redraw(); if (!last) ready(); };
  // The last sample report, sent the way a careful mission would send it.
  const lockedSample = async () => {
    const [{ name, tables: [table] }] = sampleFiles(true).slice(3), csv = new TextEncoder().encode(toCsv({ ...table, rows: table.rows.slice(-1) }));
    const locked = lockedName(name); status('Locking the sample…');
    await take(locked, new File([await lockReport(name.replace('.xlsx', '.csv'), csv, SAMPLE_PASSWORD)], locked, { lastModified: Date.UTC(2026, 9, 20) }));
    source.done = true; rebuild(); redraw(); status(''); document.querySelector('.board-locked input')?.focus();
  };
  const reportFile = Object.assign(element('input'), { type: 'file', accept: '.csv,.xlsx', hidden: true });
  reportFile.setAttribute('aria-label', 'Report to lock');
  reportFile.onchange = attempt(async () => {
    const file = reportFile.files[0], way = await lockChoice(ui);
    reportFile.value = '';
    if (!file) return;
    if (!/\.(csv|xlsx)$/i.test(file.name)) throw new Error('Choose an Excel (.xlsx) or CSV file.');
    await readSource(file); // A file the board could not read is better found out here.
    ask({ element, action, toolbar }, 'Lock ' + file.name, 'Download locked report', async () => {
      const bytes = await file.arrayBuffer(), locked = await way.seal(file.name, bytes, file.lastModified);
      if (!locked) throw new Error('Choose how to lock it.');
      download(lockedName(file.name), new Blob([locked], { type: 'application/json' }));
      status(way.told() + ' Put it in the shared folder in place of the open one.');
    }, way.boxes);
  });
  const reopen = async () => { const shut = [...files].filter(([, f]) => f.locked); for (const [path, f] of shut) { f.sig = ''; await take(path, f.locked); } if (shut.length) { rebuild(); redraw(); } };
  const lockTool = button('Lock a report', () => reportFile.click());
  const lockedOnes = () => {
    const count = [...files.values()].filter(file => file.locked).length;
    if (!count) return [];
    const secret = passwordBox(element, 'off'), open = button(count === 1 ? 'Open it' : 'Open them', async () => {
      open.disabled = true;
      try { const n = await tryPassword(secret.value); if (!n) return; typing = ''; redraw(); screen?.paint(true); status(n + (n === 1 ? ' locked report' : ' locked reports') + ' opened.'); } finally { open.disabled = false; }
    }, true);
    secret.value = typing;
    secret.oninput = () => { typing = secret.value; };
    secret.onkeydown = event => { if (event.key === 'Enter') open.click(); };
    const box = card(element('h2', '', count + (count === 1 ? ' report is locked' : ' reports are locked')),
      text((source.kind === 'sample' ? 'This is a sample, so its password is “' + SAMPLE_PASSWORD + '”. ' : '') + 'The password is kept until this page closes and is never saved. Later reports with the same password open by themselves. If they were locked for your mailbox, type the password of the mailbox.'),
      element('label', 'field', 'Password', secret), toolbar(open, showBox(element, secret)));
    box.classList.add('board-locked');
    return [box];
  };
  const template = async table => download('Open-Knots-template-by-' + (table === TEMPLATE ? 'quarter' : 'date') + '.xlsx', await makeWorkbook(templateBook(table)));
  const choose = [
    ...(folderSupported() ? [button('Connect a folder', connect, true)] : []),
    button('Open files', () => input.click(), !folderSupported()), input,
  ];
  if (source?.kind === 'folder' && source.state === 'paused') return [top(), card(element('h2', '', 'Your folder is waiting'),
    text('The browser asks again before it reads “' + source.name + '”. Choose “Allow on every visit” if it offers that.'),
    toolbar(button('Resume', async () => { if (await source.handle.requestPermission({ mode: 'read' }) === 'granted') { await look(); keepLooking(); redraw(); } }, true), ...choose.slice(0, -2).map(node => { node.className = 'action'; node.textContent = 'Connect another folder'; return node; }), button('Forget this folder', async () => { begin(null); await remember(); redraw(); })))];
  if (!history?.facts) queueMicrotask(() => { if (onPage()) grown(1); });
  if (!history?.facts) return [top(), card(element('h2', '', source ? 'No figures yet' : 'Start with one shared folder'),
    element('ol', 'board-steps',
      element('li', '', 'Make one folder in Google Drive, OneDrive or Dropbox that syncs to this computer. Give every mission or conference its own folder inside it.'),
      element('li', '', 'Each one saves its figures there as Excel or CSV. Use the template, or the columns you already have, as long as there is a Period and an Organization column.'),
      element('li', '', 'Connect the folder here. New reports appear by themselves as soon as the folder syncs.')),
    toolbar(...choose, button('See a sample', () => sample(false)), button('Template by quarter', () => template(TEMPLATE)), button('Template by date', () => template(DAY_TEMPLATE)), lockTool, reportFile),
    ...(folderSupported() ? [] : [text('This browser cannot watch a folder. Use Chrome or Edge on a computer for the live board. Opening files works here.', 'callout')]),
    text('Use totals only, never names or membership numbers of people. Open Knots reads these files and sends them nowhere. Anyone who can open the folder can read what is in it, unless the reports are locked. Missions can use “Lock a report” first.', 'callout'),
    howTo(), mailboxTool(ui, reopen), ...problems(), ...readings()), ...lockedOnes()];

  const h = history, measures = measuresOf(h, at.org), list = periods(h, at.step), org = h.orgs.get(at.org), up = parentOf(h, at.org), roots = tops();
  const go = id => { at.org = id; settle(); remember(); redraw(); };
  const setPeriod = p => { at.period = p; paint(); };
  const chart = element('div', 'board-chart'), under = element('div'), fields = element('div', 'found'), sums = element('div', 'board-sums'), sizes = element('section', 'card size-card'), hover = element('div', 'board-tip');
  const narrow = innerWidth < 640, ring = hasMembers(h, at.org);
  hover.hidden = true; hover.setAttribute('aria-hidden', 'true');
  const tip = tipOn(element, hover);
  const world = makeWorld(element, { onPick: go, tip }), doors = makeWorld(element, { tip }), changed = element('section', 'board-screen board-panel board-change');
  const slider = element('input');
  Object.assign(slider, { type: 'range', min: 0, max: list.length - 1, step: 1 });
  slider.setAttribute('aria-label', 'Period');
  const stop = () => { clearInterval(playing); playing = 0; play.textContent = 'Play history'; };
  slider.oninput = () => { if (playing) stop(); setPeriod(list[slider.value]); };
  const shownPeriod = element('strong', 'board-period');
  const play = button('Play history', () => {
    if (playing) { stop(); return paint(); }
    play.textContent = 'Stop';
    playing = setInterval(() => {
      const i = list.indexOf(at.period);
      if (!play.isConnected) { clearInterval(playing); playing = 0; at.period = at.last; return; }
      if (i + 2 >= list.length) stop();
      setPeriod(list[Math.min(i + 1, list.length - 1)]);
    }, 700);
    if (at.period === list.at(-1)) { at.period = list[0]; paint(); }
  });
  let every = false, everySize = false, sizeYears = null;
  const tiles = tilesOf(ui, redraw), ground = element('div'), kinds = [['Movement', false], ['3D and 2D', true]].map(([words, deep]) => { const b = button(words, () => { depth = deep; paint(); }); b.setAttribute('aria-pressed', 'false'); return b; }), choice = element('div', 'picture-choice', ...kinds);
  // While the history plays, the picture that moves goes first and each other part gets a frame of its own.
  let nextPart = 0;
  function inTurn(parts) {
    cancelAnimationFrame(nextPart);
    if (playing) chart.classList.remove('enter');
    if (!playing) return parts.forEach(part => part());
    const one = () => { parts.shift()?.(); if (parts.length && chart.isConnected) nextPart = requestAnimationFrame(one); };
    nextPart = requestAnimationFrame(one);
  }
  function paint() {
    const i = list.indexOf(at.period);
    slider.value = i; slider.setAttribute('aria-valuetext', periodName(at.period)); shownPeriod.textContent = periodName(at.period);
    world.show({ ...picture(), ...(playing && { pace: 650 }) });
    tip();
    const land = playing ? null : landscape(element, { tip }), deep = depth && !!land;
    if (!playing || !depth) { ground.replaceChildren(...(deep ? [land.page] : [])); world.node.hidden = deep; const note = world.node.parentNode?.querySelector(':scope > .board-note'); if (note) note.hidden = deep; choice.hidden = !land; kinds.forEach((b, i) => b.setAttribute('aria-pressed', String(deep === !!i))); }
    inTurn([...tiles.map(tile => () => tile.draw()), paintTrend, paintFields, ...(playing ? [] : [paintSizes, showChange, decided.follow])]);
    if (!playing) workAhead();
  }
  // Adds up the other periods while nothing else happens, so that Play history has them ready.
  let ahead = 0;
  function workAhead() {
    if (ahead || !globalThis.requestIdleCallback) return;
    const ids = [at.org, ...(ring ? reporting(h, at.org, at.period, at.measure).map(x => x.id) : [])], jobs = list.flatMap(p => [...new Set([at.measure, ...measuresOf(h, at.org)])].flatMap(m => ids.map(id => () => shown(h, id, m, p))));
    const some = time => { while (jobs.length && time.timeRemaining() > 3) jobs.pop()(); if (jobs.length && chart.isConnected) requestIdleCallback(some); };
    ahead = requestIdleCallback(some);
  }
  function paintTrend() {
    const drawing = trend(narrow ? 350 : 640, narrow ? 260 : 400, { onPick: setPeriod, tip });
    chart.replaceChildren(drawing.node);
    under.replaceChildren(...[drawing.before && 'Lighter: before ' + org.name + ' began, the organizations in it now added together.', drawing.partly && 'Dashed: not every report is in.', drawing.hidden && '* Hidden, so that no count of 1 to 4 people can be worked out.', drawing.floor && 'The scale starts at ' + say(drawing.floor) + ', so small changes look larger.'].filter(Boolean).map(line => text(line, 'hint')));
  }
  function paintFields() {
    if (!ring) return;
    const view = breakdown(h, at.org, at.measure, at.period), then = sooner(at.period).find(p => shown(h, at.org, at.measure, p)) ?? sooner(at.period)[0], old = new Map(breakdown(h, at.org, at.measure, then).rows.map(row => [row.id, row])), states = new Map(reporting(h, at.org, at.period, at.measure).map(x => [x.id, x.state]));
    // Those still waited for come first, and a long list opens when it is asked for.
    const late = new Set([...states].filter(([, s]) => s === 'waiting').map(([id]) => id)), rows = view.rows.length > 8 ? [...view.rows.filter(r => late.has(r.id)), ...view.rows.filter(r => !late.has(r.id))] : view.rows, some = every || rows.length <= 8 ? rows : rows.slice(0, 8), high = Math.max(0, ...view.rows.map(row => row.value ?? 0));
    const named = row => { const bar = element('i'); bar.style.width = (high && row.value > 0 ? row.value / high * 100 : 0) + '%'; return element('div', 'board-name', measuresOf(h, row.id).length ? button(row.name, () => go(row.id)) : element('span', '', row.name), bar); };
    fields.replaceChildren(rows.length ? table(['Organization', periodName(at.period), periodName(then), 'Report'], some.map(row => [
      named(row), shownValue(row), old.has(row.id) ? shownValue(old.get(row.id)).replace('Not in yet', 'No report') : 'No report',
      { reported: 'In', draft: 'In, draft', partly: 'Partly in', waiting: 'Not in yet' }[states.get(row.id)]])) : text('No organization belonged here in ' + periodName(at.period) + '.'), ...(some.length < rows.length ? [button('Show all ' + rows.length, () => { every = true; paint(); })] : []));
  }
  // The places in order of size, each with the range that its number of members leads us to expect. In baptisms, when the chosen figure cannot be compared this way.
  function paintSizes() {
    const { times, best } = fairTimes(h, at.org, sizeable(at.measure) ? at.measure : 'baptism', at.period), fair = times.find(x => x.years === sizeYears) ?? best;
    sizes.hidden = !fair;
    if (!fair) return sizes.replaceChildren();
    const { rows, left, measure, few } = fair, label = h.measures[measure].label, out = rows.filter(x => x.verdict !== 'fits'), some = everySize ? rows : [...out, ...rows.filter(x => x.verdict === 'fits')].slice(0, Math.max(8, out.length)).sort((a, b) => b.size - a.size), names = verdict => out.filter(x => x.verdict === verdict).map(x => x.name).join(', ');
    const pick = times.length > 1 ? [element('div', 'segmented', ...times.map(x => { const b = button(x.when, () => { sizeYears = x.years; paintSizes(); sizes.querySelector('.segmented [aria-pressed=true]').focus(); }); b.setAttribute('aria-pressed', String(x === fair)); return b; }))] : [];
    if (!rows.length) return sizes.replaceChildren(element('h2', '', label + ' for the number of members'), ...pick, text('In ' + fair.when + ', these places are too small or too different for a fair comparison by size. Look at each one beside its own past.'));
    // Every line has its own middle: what is expected there. So a wide range means a small place, not a large figure.
    const most = Math.min(3, Math.max(1.5, ...some.map(x => Math.max(x.high, x.value) / x.expected))), at100 = (n, x) => Math.min(100, n / x.expected / most * 100);
    const line = x => { const track = element('div', 'size-track'), range = element('i'), dot = element('b'), row = element('div', x.verdict, element('span', '', x.name), track, element('span', 'size-words', element('strong', '', say(x.value)), ', expected ' + (x.low === x.high ? say(x.low) : x.low ? say(x.low) + ' to ' + say(x.high) : 'up to ' + say(x.high))));
      range.style.left = at100(x.low, x) + '%'; range.style.right = 100 - at100(x.high, x) + '%'; dot.style.left = at100(x.value, x) + '%'; track.style.setProperty('--middle', 100 / most + '%'); track.append(range, dot); return row; };
    sizes.replaceChildren(element('h2', '', label + ' for the number of members'), ...pick,
      text(!out.length ? 'In ' + fair.when + ', every figure fits the size of the place. ' + (few ? 'The figures are small, so a real difference can still hide here.' : 'A ranking would say more than the figures do.') : [names('more') && 'More than the size leads us to expect: ' + names('more') + '.', names('fewer') && 'Fewer than the size leads us to expect: ' + names('fewer') + '.', 'Ask what is different there.'].filter(Boolean).join(' ')),
      element('div', 'size-rows', ...some.map(line)), ...(some.length < rows.length ? [button('Show all ' + rows.length, () => { everySize = true; paintSizes(); })] : []),
      text('The pale bar is what fits the number of members. It is wider where there are few, because there one family can change the figure. The dot is the report.' + (left.length ? ' Not compared, because a figure is hidden or not in yet: ' + left.slice(0, 6).join(', ') + (left.length > 6 ? ' and ' + (left.length - 6) + ' more' : '') + '.' : ''), 'hint'),
      toolbar(button('Use the comparison in Builder', () => { takeTables([fairTable(h, at.org, fair)]); ui.navigate('builder'); })));
  }
  function showChange() {
    const view = crossing();
    changed.hidden = !view;
    changed.replaceChildren(view ? doors.node : text('There is no full year to compare here yet.'));
    sums.hidden = !view;
    if (!view) return;
    doors.show(view);
    const gaps = gapsIn(h, at.org, view.change), some = gaps.slice(0, 8);
    sums.replaceChildren(card(element('h2', '', 'Do the figures add up?'),
      text(!view.change.full || view.change.secret ? 'This cannot be checked for the whole year yet. The notes in the picture say why.' : gaps.length ? 'Members before, plus added, less subtracted, should give members now. Ask about these:' : 'Yes. Members before, plus added, less subtracted, gives members now for every report.'),
      ...(some.length ? [element('ul', 'board-news', ...some.map(x => element('li', '', x.name + ', ' + periodName(x.period) + ': ' + say(Math.abs(x.gap)) + (x.gap > 0 ? ' more' : ' fewer') + ' than the reports explain.' + (x.absent.length ? ' Not reported: ' + x.absent.join(', ') + '.' : ''))))] : []),
      ...(gaps.length > 8 ? [text('And ' + (gaps.length - 8) + ' more.', 'hint')] : []),
      ...(view.lost === null ? [] : [text('For every 100 people who joined by baptism or profession of faith in this year, ' + say(view.lost) + ' were recorded as dropped or missing.'), text('The people who left may have joined many years ago. A membership audit can record many years of losses at once.', 'hint')])));
  }
  // A column that this app has never seen is not guessed. One press says how it is counted.
  const asking = () => {
    const unknown = history.ask.slice(0, 12), say = (name, kind) => button(kind === 'flow' ? 'Adds up' : 'Count at a date', async () => { own = [...own, [name, kind]]; rebuild(); await remember(); redraw(); });
    const box = card(element('h2', '', 'New columns in these reports'), text('“Adds up” is for things that happen, such as baptisms or tithe: three months make a quarter. “Count at a date” is for what is there on one day, such as members or schools.'),
      ...unknown.map(name => element('div', 'ask-line', element('strong', '', name), toolbar(say(name, 'flow'), say(name, 'level')))));
    box.classList.add('ask-card');
    return unknown.length ? [box] : [];
  };
  const records = recordsOf(h, at.org, list), quarters = at.step === 'quarter' ? 'quarter' : at.step;
  let all = false;
  const recordsCard = () => {
    const { now, left, time, rows } = records, known = rows.filter(row => row.gap !== undefined), ranked = known.length > 15 ? [...known].sort((a, b) => Math.abs(b.gap) - Math.abs(a.gap)) : known, high = Math.max(1, ...time.flatMap(x => [x.reported, x.named]));
    const bar = (kind, value) => { const node = element('i', kind); node.style.width = value / high * 100 + '%'; return node; };
    const box = card(element('h2', '', 'Reported members and names in ACMS'),
      text(!now ? 'The total waits until every report has both counts.' : now.gap ? 'In ' + periodName(now.period) + ', ' + say(Math.abs(now.gap)) + (now.gap > 0 ? ' members are reported without a name in ACMS.' : ' names in ACMS are not among the reported members.') : 'In ' + periodName(now.period) + ', every reported member has a name in ACMS.'),
      ...(left ? [text('At the pace of the last year, this closes in about ' + say(left) + ' more ' + quarters + (left === 1 ? '.' : 's.'))] : []),
      ...(time.length ? [element('div', 'record-bars', ...time.slice(-8).map(x => element('div', '', element('span', '', periodName(x.period)), element('div', '', bar('reported', x.reported), bar('named', x.named)), element('span', '', say(x.named) + ' of ' + say(x.reported))))), text('Pale: members reported. Dark: names in ACMS.', 'hint')] : []),
      ...(known.length ? [table(['Organization', 'Reported', 'In ACMS', 'Difference'], ranked.slice(0, all ? known.length : 15).map(row => [row.name, say(row.reported), say(row.named), say(row.gap)]), true), ...(known.length > 15 && !all ? [button('Show all ' + known.length, () => { all = true; box.replaceWith(recordsCard()); })] : [])] : []),
      element('details', 'tool', element('summary', '', 'Ways to close the difference'), element('ul', 'board-news',
        element('li', '', 'Small difference: correct it in one report, and explain why the total moves.'), element('li', '', 'Large difference: correct a part each quarter, and tell the churches first.'),
        element('li', '', 'People are missing from ACMS: finish entering them. Some may have moved or passed away.'), element('li', '', 'Many are joining: enter the new names before reporting new totals.')),
        text('These follow the General Conference’s advice of 2026. A smaller, true number is not a loss: those people had already gone, and now they can be looked for.', 'hint')),
      ...(time.length ? [toolbar(button('Use these in Builder', () => { takeTables([recordsTable(h, at.org, records)]); ui.navigate('builder'); }))] : []));
    box.classList.add('record-card');
    return box;
  };
  const waiting = reporting(h, at.org, at.last, at.measure).filter(x => x.state === 'waiting' || x.state === 'partly');
  const line = element('p', 'board-source', element('span', source.state === 'live' ? 'dot live' : 'dot'),
    source.kind === 'sample' ? 'Sample data. Every figure is fictional.' : source.kind === 'files' ? source.name + ' open in this tab. Connect a folder to keep it live.' :
      source.state === 'gone' ? (source.error || 'The folder “' + source.name + '” cannot be reached.') + ' The last figures stay on screen.' : 'Live from “' + source.name + '”, ' + files.size + (files.size === 1 ? ' file. ' : ' files. '),
    element('span', 'board-checked', source.kind === 'folder' ? ' ' + checkedText() : ''));
  const faults = [...files.values()].filter(file => file.error).length + h.issues.length;
  const crossed = measures.includes('membership'), more = element('details', 'menu board-more', element('summary', 'action', 'More'), element('div', 'menu-list',
    ...(ring ? [button('Send the totals of ' + org.name, () => {
      const to = Object.assign(element('input', 'action'), { value: up ? h.orgs.get(up).name : '', autocomplete: 'off', maxLength: 120 }), name = org.name.replace(/[^\p{L}\p{N} -]/gu, '').trim().replace(/\s+/g, '-');
      handOver(ui, 'Send the totals of ' + org.name, (source.kind === 'sample' ? 'SAMPLE ' : '') + name + '-totals.csv', () => totalsTable(h, at.org, at.step, to.value.trim()),
        'Totals by ' + at.step + ' only. The organizations in it are not named. A total that still waits for someone is marked Draft. Small counts are included, so the next totals stay right.', () => { if (!to.value.trim()) throw new Error('Type which organization these totals go to.'); }, element('label', 'field', 'Goes to', to));
    })] : []),
    ...choose.map(node => { node.classList.remove('primary'); return node; }), lockTool, reportFile));
  const past = card(element('h2', '', h.measures[at.measure].label + (STEPS[at.step] < 1 ? ' over the weeks' : ' over the years')), chart, under);
  const happening = card(element('h2', '', 'What is happening'),
        ...(news.length ? [element('ul', 'board-news', ...news.slice(0, 8).map(item => element('li', '', element('time', '', clock.format(item.time)), ' ' + item.text + '.')))] : [text(source.kind === 'folder' ? 'New and changed reports are listed here while this board is open.' : 'Changes are listed here when a report arrives.', 'hint')]),
    ...(source.kind === 'sample' && !source.done ? [toolbar(button('Add the last sample report', () => sample(true)), button('Try a locked report', lockedSample))] : []),
    ...movesOf(h, at.org).map(move => text(periodName(move.period) + ': ' + move.text)));
  happening.classList.add('board-happening');
  const decided = decideCard(ui, { h, at, sample: source.kind === 'sample', makeDeck: (found, table) => takeDeck(decisionsDeck(h, at.org, found, table, lookNow(), source.kind === 'sample')) });
  const page = [
    element('div', 'page-title led', element('div', '', element('p', 'board-eyebrow', 'Union board'), element('h1', '', org.name), line),
      toolbar(button('Use in Builder', () => { takeTables([historyTable(h, at.org, at.measure, at.step), ...(ring ? [membersTable(h, at.org, at.shown, at.period)] : []), ...(crossing() ? [changeTable(h, at.org, crossing().change)] : [])]); ui.navigate('builder'); }), more, button('Show on screen', () => showScreen(ui), true))),
    ...(faults ? [toolbar(button(faults + (faults === 1 ? ' thing needs' : ' things need') + ' attention', () => { const list = document.querySelector('.board-issues'); list.open = true; list.scrollIntoView({ block: 'center' }); list.firstChild.focus(); }))] : []),
    ...lockedOnes(), ...asking(),
    element('div', 'scopebar board-bar',
      ...(roots.length > 1 && !up ? [select('Organization', roots.map(id => [id, h.orgs.get(id).name]), at.org, go)] : []),
      ...(up ? [element('div', 'field', 'Inside ' + h.orgs.get(up).name, button('Back to ' + h.orgs.get(up).name, () => go(up)))] : []),
      select('Measure', measures.map(m => [m, h.measures[m].label]), at.measure, value => { showMeasure(value); redraw(); }),
      stepsRow(ui, redraw),
      element('div', 'board-time', slider, shownPeriod, play)),
    element('div', 'board-tiles', ...tiles.map(tile => tile.node)),
    element('div', 'board-grid board-main',
      element('section', 'board-screen board-panel', choice, world.node, ground, ...(ring ? [text((joining(at.measure) ? 'Paler crowd: no report yet.' : 'Thickness follows the figure, from zero. Dashed: no report yet, drawn at its last figure. Paler: before ' + org.name + ' began.') + ' Choose one to see its own figures.', 'board-note')] : [])),
      ...(ring ? [card(element('h2', '', 'Who has reported'), fields,
        ...(waiting.length ? [text(h.measures[at.measure].label + ', ' + periodName(at.last) + '. Still waiting for ' + waiting.slice(0, 12).map(x => x.name).join('; ') + (waiting.length > 12 ? '; and ' + (waiting.length - 12) + ' more' : '') + '.'), button('Copy a reminder', async () => { await navigator.clipboard.writeText('Peace to you. We are still waiting for this figure: ' + h.measures[at.measure].label + ', ' + periodName(at.last) + '\n\n' + waiting.map(x => '- ' + x.name).join('\n') + '\nThank you for your faithful service.'); status('Reminder copied. Paste it in your group chat.'); }), text('If one has closed or merged, add a row for it with the status Closed.', 'hint')] : ring ? [text(h.measures[at.measure].label + ', ' + periodName(at.last) + ': every report is in.')] : []),
        text('Counts of 1 to 4 are hidden, with others so they cannot be worked out from the totals, the years or the membership.', 'hint'))] : [past])),
    element('div', 'board-grid' + (ring ? '' : ' alone'), ...(ring ? [past] : []), element('div', 'board-stack', happening, sums)),
    sizes, decided.node,
    ...(crossed ? [changed] : []),
    ...(records ? [recordsCard()] : []),
    card(mailboxTool(ui, reopen), element('details', 'tool', element('summary', '', 'What the big screen goes through'),
        ...measures.map(m => { const box = check(h.measures[m].label, on => { at.shown = measures.filter(x => x === m ? on : at.shown.includes(x)); if (!at.shown.length) { at.shown = [m]; box.querySelector('input').checked = true; } remember(); }); box.querySelector('input').checked = at.shown.includes(m); return box; })),
      ...corrections(), ...problems(), ...readings(), howTo(), meaning()), hover,
  ];
  paint();
  const drawn = [at.org, at.measure, at.step].join('|');
  chart.classList.toggle('enter', drawn !== lastDrawn);
  lastDrawn = drawn;
  return page;

  function problems() {
    const broken = [...files].filter(([, file]) => file.error).map(([name, file]) => [name, file.error]), notes = [...files].filter(([, file]) => file.tables?.notes).map(([name, file]) => [name, file.tables.notes]), all = [...broken, ...notes, ...(history?.issues ?? []).map(x => [x.file, x.text])];
    return all.length ? [element('details', 'tool board-issues', element('summary', '', 'Needs attention (' + all.length + (all.length >= 200 ? '+' : '') + ')'), table(['File', 'What to fix'], all, true))] : [];
  }
  function readings() {
    const all = (history?.read ?? []).filter(x => x.rows), order = (a, b) => span(a)[0] - span(b)[0];
    return all.length ? [element('details', 'tool', element('summary', '', 'What was read (' + all.length + ')' + ([...files.values()].some(x => x.tables.signed) ? ', and who signed it' : '')), text('Check this after a first report. A figure that is not listed here was not read, and “Needs attention” says why.'),
      table(['File', 'Signed by', 'Rows', 'Organizations', 'Time', 'Figures'], all.slice(0, 200).map(x => { const [from, to] = [x.periods.reduce((a, b) => order(a, b) <= 0 ? a : b), x.periods.reduce((a, b) => order(a, b) >= 0 ? a : b)]; return [x.file, signerOf(x), say(x.rows), say(x.orgs.size), from === to ? periodName(from) : periodName(from) + ' to ' + periodName(to), x.figures.join(', ') || 'None']; }), true))] : [];
  }
  function howTo() {
    return element('details', 'tool board-standard', element('summary', '', 'How to fill in a file'), element('ul', '', ...RULES.map(rule => element('li', '', rule))),
      table(['Column', 'What to write', 'Example'], STANDARD, true), element('dl', '', ...PROGRAMS.flatMap(([name, what]) => [element('dt', '', name), element('dd', '', what)])),
      toolbar(button('Template by quarter', () => template(TEMPLATE)), button('Template by date', () => template(DAY_TEMPLATE))));
  }
  function corrections() {
    const found = correctionsOf(history, at.org), cell = value => value === null ? 'Hidden' : say(value);
    return found.length ? [element('details', 'tool', element('summary', '', 'Corrected figures (' + found.length + ')'), text('A later report replaced these. Where the reports carry no Reported date, the file saved last counts.'),
      table(['Figure', 'Was', 'Now', 'Corrected by'], found.slice(0, 100).map(c => [history.orgs.get(c.org).name + ', ' + history.measures[c.measure].label + ', ' + periodName(c.period), cell(c.was), cell(c.now), c.file]), true))] : [];
  }
  function meaning() {
    return element('details', 'tool', element('summary', '', 'What each measure means'), table(['Measure', 'Over time', 'Meaning'], Object.entries(history.measures).filter(([m]) => measures.includes(m) || !Object.hasOwn(MEASURES, m)).map(([, m]) => [m.label, m.kind === 'flow' ? 'Adds up' : m.mean ? 'Average' : 'Count at a date', m.meaning]), true),
      text('To add a measure, put a CSV in the folder with the columns Measure, Kind and Meaning. Write “adds up” or “count at a date” as the kind. Averages and percentages cannot be added together, so leave them out.', 'hint'),
      ...own.map(([name]) => element('div', 'ask-line', element('strong', '', name), button('Change how it is counted', async () => { own = own.filter(x => x[0] !== name); rebuild(); await remember(); redraw(); }))));
  }
}

// What a touch on the big screen opens: one organization with its figures, its history and the organizations in it.
function explorer(ui, { redraw, go, tip }) {
  const { element, action, text } = ui, h = history, list = periods(h, at.step), path = [], i = list.indexOf(at.period), tall = innerHeight > innerWidth;
  for (let id = at.org; id; id = parentOf(h, id)) path.unshift(id);
  const keyed = (node, key) => { node.dataset.key = key; return node; }, move = (label, by) => { const node = keyed(action(by < 0 ? '‹' : '›', () => { at.period = list[i + by]; redraw(); }), 'p ' + by); node.setAttribute('aria-label', label); node.disabled = !list[i + by]; return node; };
  const way = element('nav', 'explore-path', ...path.map(id => id === at.org ? element('h2', '', h.orgs.get(id).name) : keyed(action(h.orgs.get(id).name, () => go(id)), 'o ' + id)));
  way.setAttribute('aria-label', 'Where you are');
  const when = element('div', 'explore-when', move('Earlier', -1), element('strong', '', periodName(at.period)), move('Later', 1));
  const tiles = tilesOf(ui, redraw, tall ? 4 : 5), inner = h.kids.has(at.org), drawing = trend(tall ? 420 : inner ? 760 : 1240, 360, { onPick: p => { at.period = p; redraw(); }, tip });
  for (const tile of tiles) tile.draw();
  const view = breakdown(h, at.org, at.measure, at.period), rows = view.rows.filter(row => measuresOf(h, row.id).length).sort((a, b) => (b.value ?? -1) - (a.value ?? -1) || a.name.localeCompare(b.name)), sizes = rows.flatMap(row => row.value > 0 ? [row.value] : []).sort((a, b) => a - b),
    // One that is many times larger would leave every other bar a dot, so then there are no bars.
    high = sizes.at(-1) > 20 * sizes[sizes.length >> 1] || sizes.length === 2 && sizes[1] > 20 * sizes[0] ? 0 : sizes.at(-1) ?? 0;
  const inside = element('div', 'explore-list', ...rows.map(row => {
    const node = keyed(action('', () => go(row.id)), 'o ' + row.id), bar = element('i'), newest = row.value === null && !row.hidden && latestFor(h, row.id, at.measure, at.period);
    bar.style.width = (high && row.value > 0 ? row.value / high * 100 : 0) + '%';
    node.replaceChildren(element('span', '', row.name), element('strong', '', shownValue(row)), ...(newest && !newest.hidden ? [element('small', '', periodName(newest.period) + ': ' + say(newest.value) + (newest.complete ? '' : ', not all in yet'))] : []), bar);
    return node;
  }));
  const find = Object.assign(element('input', 'action'), { type: 'search', placeholder: 'Find a church' });
  find.setAttribute('aria-label', 'Find an organization in this list');
  find.oninput = () => rows.forEach((row, n) => { inside.children[n].hidden = !row.name.toLowerCase().includes(find.value.trim().toLowerCase()); });
  const notes = [drawing.partly && 'Dashed: not every report is in.', drawing.hidden && '* Hidden, so that no count of 1 to 4 people can be worked out.', drawing.floor && 'The scale starts at ' + say(drawing.floor) + '.', usualOf(h, at.org, at.measure, at.period)?.words].filter(Boolean).join(' ');
  return element('div', 'explore' + (rows.length ? '' : ' alone'), element('div', 'explore-head', way, element('div', 'explore-time', stepsRow(ui, redraw), when)), element('div', 'board-tiles', ...tiles.map(tile => tile.node)),
    element('section', 'explore-past', element('h3', '', h.measures[at.measure].label), drawing.node, text(notes || 'Touch a point to see that time.', 'board-note')),
    ...(rows.length ? [element('section', 'explore-in', element('h3', '', 'In ' + h.orgs.get(at.org).name), ...(rows.length > 12 ? [find] : []), inside)] : []));
}

// Every organization over the last periods, as columns that people can turn. A figure that is hidden stays hidden here,
// and one that has not come in is an empty place, never a low column.
const HUES = { low: '#28406a', high: '#a9cdf5', line: '#ffffff2b', shade: '#0a0b0d' };
function landRows() {
  const all = periods(history, at.step), list = all.slice(0, all.indexOf(at.period) + 1).slice(innerWidth < 640 ? -6 : -12);
  if (list.length < 3) return null;
  const { bands } = bandsOf(history, at.org, at.measure, list, 7), rows = bands.map(band => band.name), cells = bands.map(band => band.cells.map(cell => cell?.kind === 'hidden' ? 'hidden' : cell?.kind === 'in' ? cell.value : null));
  if (bands.length < 2 || !cells.flat().some(v => v > 0) || cells.flat().some(v => v < 0)) return null;
  return { list, rows, cells };
}
function landscape(element, { tip, onTurn } = {}) {
  const land = landRows();
  if (!land) return null;
  const { list, rows, cells } = land;
  const words = list.map(p => periodName(p)), label = history.measures[at.measure].label;
  const said = label + '. ' + rows.map((name, r) => name + ': ' + cells[r].map((v, i) => words[i] + ' ' + (v === null ? 'no report' : v === 'hidden' ? 'hidden' : say(v))).join(', ')).join('; ');
  let wide = 900, high = 420;
  const draw = (angle, into) => { const w = wide / 72, h = Math.max(260, high - 44) / 72, tall = high > wide * 1.15, big = Math.min(60, Math.max(11.5, wide / (tall ? 58 : 78)));
    const picture = depthSvg(depthParts({ rows, columns: words, cells, ...angle, w, h, colors: HUES, show: say, cut: clip, size: big, ...(tall && { floor: 1 }) }), w, h, '#f3f1ec', '"Instrument Sans",sans-serif', into); if (!into) { picture.setAttribute('role', 'img'); picture.setAttribute('aria-label', said); } return picture; };
  const view = turnable({ rows: () => rows.length, calm, draw, onTurn, shape: innerWidth < 640 || innerHeight > innerWidth * 1.15 ? { turn: -26, tilt: 48 } : undefined, tip: tip && ((event, cell) => { if (!cell) return tip(); const v = cells[cell[0]][cell[1]]; tip(event, [rows[cell[0]] + ', ' + words[cell[1]], v === null ? 'No report' : v === 'hidden' ? 'Hidden' : say(v)]); }) });
  new ResizeObserver(() => { if (!view.node.clientWidth) return; wide = Math.max(300, view.node.clientWidth); high = view.node.clientHeight; view.redraw(); }).observe(view.node);
  return { ...view, page: element('div', 'board-depth', element('div', '', element('h2', 'board-owner', history.orgs.get(at.org).name), element('p', 'board-label', label + ', ' + words[0] + ' to ' + words.at(-1))), view.node, element('p', 'board-note', 'Turn it by dragging. An empty place means no report' + (cells.flat().includes('hidden') ? ', and hidden figures are marked' : '') + '.')) };
}

let depth = false; // The board shows the picture that can be turned.
const QUIET = 90000; // An open organization gives the screen back to the tour after this long without a touch.
function showScreen(ui) {
  const { element, action, status } = ui;
  const player = element('dialog', 'theater board-screen'), stage = element('div', 'board-stage'), foot = element('div', 'toolbar'), live = element('p', 'board-live'), banner = element('p', 'board-banner'), rail = element('div', 'board-rail'), parts = element('div', 'board-parts');
  const kept = { ...at }, opener = document.activeElement, tall = innerHeight > innerWidth;
  const world = makeWorld(element, { onPick: id => explore(id) }), doors = makeWorld(element);
  let exploring = false, quiet = 0;
  let index = 0, paused = false, turn = 0, due = 0, left = 0, moving = 0, resting = 0, pace = 0, awake = null;
  const landable = m => { const was = at.measure; at.measure = m; const yes = !!at.period && !!landRows(); at.measure = was; return yes; };
  let tilting = 0;
  // Asked for at every step, and slow to work out, so it is kept until a report, a place or a choice changes.
  let scened = '', order = [], readFrom = null;
  const scenes = () => { const key = [at.org, at.step, at.shown, news.length, innerWidth < 640].join('|'); if (key !== scened || readFrom !== history) { order = listScenes(); scened = key; readFrom = history; } return order; };
  const listScenes = () => [...at.shown.flatMap(m => [{ m, kind: 'world' }, ...(joining(m) && periods(history, at.step).length > 1 ? [{ m, kind: 'history' }] : []), ...(landable(m) ? [{ m, kind: 'land' }] : []), ...(m === 'membership' && crossing() ? [{ m, kind: 'change' }] : [])]), ...(news.length ? [{ m: at.shown[0], kind: 'news' }] : [])];
  const pause = action('Pause', () => { paused = !paused; pause.textContent = paused ? 'Continue' : 'Pause'; world.still(paused); doors.still(paused); player.classList.toggle('still', paused); tick(); if (moving) return; if (paused) { left = Math.max(0, due - performance.now()); clearTimeout(turn); } else next(left || SCENE); });
  const move = kind => { const count = scenes().length; index = kind === 'next' ? (index + 1) % count : kind === 'previous' ? (index + count - 1) % count : stepIndex(index, kind, count); paint(); };
  // Anyone at the screen can open an organization. The tour waits until they are done.
  function explore(id) {
    clearInterval(moving); clearTimeout(turn); clearTimeout(tilting); moving = 0;
    exploring = true; at.org = id; at.period = ''; settle(); drawExplore(); stage.querySelector('.explore button')?.focus();
  }
  function drawExplore() {
    const key = document.activeElement?.dataset?.key, spot = stage.querySelector('.explore-list')?.scrollTop ?? 0, same = stage.dataset.org === at.org;
    hover.hidden = true;
    const page = explorer(ui, { redraw: drawExplore, go: explore, tip });
    if (same) page.classList.add('same');
    stage.replaceChildren(page); stage.dataset.org = at.org;
    if (same) { const now = stage.querySelector('.explore-list'); if (now) now.scrollTop = spot; }
    if (key) [...stage.querySelectorAll('[data-key]')].find(node => node.dataset.key === key && !node.disabled)?.focus({ preventScroll: true });
    player.dataset.scene = 'explore'; rail.hidden = parts.hidden = true; controls(); tick(); wait();
  }
  const wait = () => { clearTimeout(quiet); if (exploring) quiet = setTimeout(tour, QUIET); };
  function tour() { clearTimeout(quiet); exploring = false; delete stage.dataset.org; at = { ...kept, shown: at.shown, period: '' }; settle(); controls(); paint(); player.focus(); }
  function controls() { foot.replaceChildren(...(exploring ? [action('Back to the tour', tour, true), close] : [action('Previous', () => move('previous')), where, action('Next', () => move('next')), pause, action('Explore', () => explore(at.org), true), close])); }
  function next(time = SCENE) { clearTimeout(turn); left = 0; due = performance.now() + time; if (!paused) turn = setTimeout(() => move('next'), time); }
  // One part for each scene. The present one fills while it lasts, so people know how long it stays and how much is to come.
  function showParts(count, time) {
    parts.replaceChildren(...Array.from({ length: count }, (_, i) => { const part = element('i', i < index ? 'done' : i === index ? 'now' : '', element('b')); if (i === index) part.firstChild.style.animationDuration = time + 'ms'; return part; }));
  }
  // Runs a drawing through time, then rests on the finished one. A pause holds it where it is.
  function run(count, each, done) {
    clearInterval(moving); clearTimeout(turn); moving = 0;
    let i = calm() || paused ? count - 1 : 0; pace = Math.min(900, Math.max(120, 11000 / count));
    showParts(scenes().length, (count - 1 - i) * pace + SCENE);
    const step = () => { each(i); if (++i >= count) { clearInterval(moving); moving = 0; done?.(); next(); } };
    if (i < count - 1) moving = setInterval(() => { if (!paused) step(); }, pace);
    step();
  }
  function tick() {
    const state = source.kind === 'sample' ? 'Sample data, every figure is fictional' : source.state === 'live' ? 'Live · checked ' + clock.format(source.checked) : source.kind === 'files' ? 'Not live' : 'Not live since ' + (source.checked ? clock.format(source.checked) : 'the start');
    live.replaceChildren(element('span', source.state === 'live' ? 'dot live' : 'dot'), (paused && !exploring ? 'Paused  ·  ' : '') + state + (exploring ? '' : world.node.isConnected ? '  ·  Touch an organization to open it' : '  ·  Choose Explore to look closer'));
  }
  function paint(justIn) {
    clearInterval(moving); clearTimeout(tilting); moving = 0; hover.hidden = true;
    if (!history?.facts) return player.close();
    settle();
    if (exploring) { if (justIn === true && arrived.length) banner.textContent = 'Just in: ' + arrived[0].name + ', ' + periodName(arrived[0].period); return drawExplore(); }
    let list = scenes();
    // A new report takes the screen at once, on the first chosen measure that it changed.
    const mine = justIn === true ? arrived.filter(g => within(g.org, at.org) && covers(at.last, g.period)) : [], place = list.findIndex(scene => scene.kind === 'world' && mine.some(g => g.measures.includes(scene.m)));
    justIn = place >= 0;
    if (justIn) index = place;
    const scene = list[index = Math.min(index, list.length - 1)];
    at.measure = scene.m; at.step = kept.step; at.period = ''; settle();
    const senders = mine.filter(g => g.measures.includes(scene.m)), was = justIn && earlier.orgs.has(at.org) ? shown(earlier, at.org, at.measure, at.period)?.value ?? null : null;
    // The number counts up from the old total, unless the step would tell a hidden figure.
    const from = senders.some(g => shown(history, g.org, at.measure, g.period)?.hidden) ? null : was;
    banner.textContent = justIn ? 'Just in: ' + senders[0].name + (senders.length > 1 ? ' and ' + (senders.length - 1) + ' more' : '') + ', ' + periodName(senders[0].period) : '';
    const label = history.measures[at.measure].label, points = periods(history, at.step), upto = points.slice(0, points.indexOf(at.period) + 1);
    const events = movesOf(history, at.org).map(move => points.findLastIndex(p => span(p)[0] <= span(move.period)[0])).filter(i => i > 0), share = i => (points.length < 2 ? 100 : i / (points.length - 1) * 100) + '%';
    const done = element('i'), ends = [element('span', '', periodName(points[0])), element('span', '', periodName(points.at(-1)))];
    rail.replaceChildren(element('div', 'track', done, ...events.map(i => { const mark = element('b'); mark.style.left = share(i); return mark; })), element('div', 'ends', ...ends));
    rail.hidden = points.length < 2 || ['news', 'change', 'land'].includes(scene.kind) || (scene.kind === 'world' && !joining(scene.m));
    const reach = i => { done.style.transform = 'scaleX(' + (points.length < 2 ? 1 : i / (points.length - 1)) + ')'; };
    showParts(list.length, SCENE); parts.hidden = false;
    player.dataset.scene = scene.kind === 'world' && joining(scene.m) ? 'gathering' : scene.kind;
    const title = (words, said) => element('div', '', element('h2', 'board-owner', history.orgs.get(at.org).name), element('p', 'board-label', words), ...(said ? [element('p', 'board-say', said)] : []));
    if (scene.kind === 'world') {
      if (world.node.parentNode !== stage) stage.replaceChildren(world.node);
      let caption = '', since = 0;
      if (justIn) { reach(upto.length - 1); world.show({ ...picture(), from }); next(); }
      else run(upto.length, i => {
        const view = picture(upto[i]);
        reach(i);
        // What happened in a period stays readable while the years go on.
        if (view.caption) { caption = periodName(upto[i]) + ': ' + view.caption; since = i; }
        world.show({ ...view, caption: i - since < 8 ? caption : '', ...(i < upto.length - 1 && { pace }) });
      });
    } else if (scene.kind === 'land') {
      // First the shape, then the same picture from above with its figures. A touch gives it to the person at the screen.
      const land = landscape(element, { tip, onTurn: () => { clearTimeout(tilting); showParts(list.length, SCENE); next(); } }), said = togetherInWords(history, at.org, at.measure, upto);
      if (said) land.page.firstChild.append(element('p', 'board-say', said));
      stage.replaceChildren(land.page);
      tilting = setTimeout(() => { if (!paused) land.to(flat(2), 1600); }, SCENE * .45); next();
    } else if (scene.kind === 'change') {
      if (doors.node.parentNode !== stage) stage.replaceChildren(doors.node);
      doors.show({ ...crossing(), pace: 2600 }); next();
    } else if (scene.kind === 'history') {
      const spot = element('div', 'board-chart'); let size = tall ? [380, 420] : [1100, 440];
      const draw = i => trend(...size, { upto: i }); let full = draw(upto.length - 1); const moves = movesOf(history, at.org);
      stage.replaceChildren(element('div', 'board-story', title(label + ', ' + periodName(points[0]) + ' to ' + periodName(at.period), inWords(history, at.org, at.measure, upto)), spot, element('div', 'board-notes', ...[full.before && 'Fainter: before ' + history.orgs.get(at.org).name + ' began, the organizations in it now added together', full.partly && 'Dashed: not every report is in', full.floor && 'The scale starts at ' + say(full.floor), ...(moves.length ? [periodName(moves.at(-1).period) + ': ' + moves.at(-1).text] : [])].filter(Boolean).map(line => element('p', 'board-note', line)))));
      // The drawing takes the shape of its place, so a wide wall and a tall phone are both filled.
      const shape = spot.clientWidth / spot.clientHeight;
      if (shape > 0) { size = tall ? [380, Math.min(640, Math.max(260, 380 / shape))] : [Math.min(1280, Math.max(560, 350 * shape)), 350]; full = draw(upto.length - 1); }
      run(upto.length, i => { reach(i); spot.replaceChildren(i === upto.length - 1 ? full.node : draw(i).node); });
    } else { stage.replaceChildren(element('div', 'board-list', title('Latest reports'), element('ul', 'board-news', ...news.slice(0, 6).map(item => element('li', '', element('time', '', clock.format(item.time)), ' ' + item.text))))); next(); }
    where.textContent = (index + 1) + ' / ' + list.length;
    tick();
  }
  const where = element('span'), close = action('Close', () => player.close());
  const hover = element('div', 'board-tip'); hover.hidden = true; hover.setAttribute('aria-hidden', 'true');
  const tip = tipOn(element, hover);
  controls();
  rail.setAttribute('aria-hidden', 'true');
  parts.setAttribute('aria-hidden', 'true');
  player.append(parts, live, stage, banner, rail, foot, hover);
  banner.setAttribute('role', 'status');
  player.setAttribute('aria-label', 'Union board on screen');
  player.addEventListener('cancel', event => { if (exploring) { event.preventDefault(); tour(); } });
  player.addEventListener('keydown', event => { if (exploring) return; const kind = keyAction(event); if (kind && !['black', 'white'].includes(kind)) { event.preventDefault(); move(kind); } });
  // The controls leave when nobody touches them, so the screen holds only the story.
  const wake = () => { player.classList.remove('idle'); wait(); clearTimeout(resting); resting = setTimeout(() => player.classList.toggle('idle', !exploring), 4000); };
  for (const type of ['pointermove', 'pointerdown', 'keydown']) player.addEventListener(type, wake);
  player.addEventListener('click', event => { if (event.detail && !exploring) player.focus(); });
  // A wall screen should not go dark. The browser drops this when the tab is hidden, so it is asked for again.
  const stayOn = async () => { if (document.visibilityState === 'visible') awake = await navigator.wakeLock?.request('screen').catch(() => null); };
  document.addEventListener('visibilitychange', stayOn);
  player.onclose = () => {
    clearTimeout(turn); clearTimeout(tilting); clearTimeout(resting); clearTimeout(quiet); clearInterval(moving); screen = null; awake?.release(); document.removeEventListener('visibilitychange', stayOn);
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    player.remove(); at = { ...kept }; settle(); refresh(); if (opener?.isConnected) opener.focus();
  };
  document.body.append(player); player.showModal(); player.tabIndex = -1; player.focus(); wake();
  player.requestFullscreen?.().catch(() => {});
  screen = { paint, tick }; stayOn(); status(''); paint(); keepLooking();
}
