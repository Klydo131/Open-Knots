import { calm, fileNamed, madeWith } from './comfort.mjs';
import { headingRow, parseDelimited, makeTable, figured, toCsv, toClipboard, sortRows, filterRows, groupRows, notNumbers, columnsToRows, move, cellValue, uniqueName,
  FILTERS, TOTALS, MAX_COLUMNS, MAX_ROWS, MAX_CELL } from './table.mjs';
import { WIDTH, HEIGHT, FONTS, EFFECTS, CHARTS, COLORS, TEXT_STYLES, MAX_IMAGE, MAX_VIDEO, MAX_MEDIA, MAX_PROJECT, MAX_SERIES, MAX_ITEMS,
  palette, onBox, drawing, goalOf, BUILDS, chartColors, textItem, artItem, dataItem, newId, LOOKS, chartData, slideTable, describe, renameColumn, saveProject, openProject, show,
  MEMBERSHIP, membership, membershipValues, lostColumns, replaceTable, readCaptions, plainVideo } from './project.mjs';
import { makePowerPoint, makeWorkbook, readWorkbook, readPowerPoint, sheetNames } from './office.mjs';
import { ROADS, ROAD_ROWS, THINGS, drawnRoad, roadFrame } from './road.mjs';
import { comesNext, followed, laterColumns, mainColumn, whatChanged, withChange, withWords } from './renew.mjs';
import { BOARD_TITLE, LAYOUTS, arrangements, deckFrom, finished, clearest, openPlace, settled, sizeFor, isSample, headlines, fairOfData, usualOfData, sampleProject, tall } from './layouts.mjs';
import { ARTS, SIGNATURES, toSvg } from './art.mjs';
import { icon } from './icons.mjs';
import { personColumns } from './private.mjs';
import { LEVELS, mended, proof } from './proof.mjs';
import { abandoned, place as spot, readKey, waiting, writeKey, saveLocal, loadLocal, cloudSupported, writeFile, askToKeep } from './store.mjs';
import { angles, flat, turnable, SHAPE } from './depth.mjs';
import { clicks, present as startShow, preview } from './show.mjs';
import { ask as askOver, newPassword as passwordBoxes, passwordBox, showBox } from './ask.mjs';
import { keyFor, lockWith, lockedParts, sameSalt, unlockWith } from './lock.mjs';

let project = sampleProject(), step = 'slides', slideAt = 0, tableAt = 0, chosen = null, pageAt = 0;
// Whether the properties are open on a small screen, and whether a new text is ready to type into.
let sheet = false, typeNow = false;
let past = [], ahead = [], lastEdit = null;
const urls = new Map();
const PAGE = 50;

// Leaving a field can redraw the page. That waits until the press that left it is over, or the button under it would be gone.
let pressed = false, later = null;
const settle = () => { pressed = false; const task = later; later = null; task?.(); };
const soon = task => { later = task; if (!pressed) setTimeout(settle); };
document.addEventListener('pointerdown', () => { pressed = true; }, true);
for (const type of ['pointerup', 'pointercancel']) document.addEventListener(type, () => setTimeout(settle), true);

// Redrawing replaces every control, so the open sections and the focused control are found again by their labels.
const spoken = node => node.getAttribute('aria-label') ?? node.closest('label')?.firstChild.textContent ?? node.textContent;
export function keepPlace(draw) {
  const reach = () => [...document.querySelectorAll(':is(#page,dialog) :is(button,input,select,textarea,summary,[tabindex="0"])')];
  const before = document.activeElement, list = reach(), at = list.indexOf(before), label = at < 0 ? '' : spoken(before), nth = list.slice(0, at).filter(x => spoken(x) === label).length;
  const caret = at >= 0 && before.matches('textarea,input:not([type])') && [before.selectionStart, before.selectionEnd];
  const sections = () => [...document.querySelectorAll('details.tool')], open = sections().filter(x => x.open).map(x => x.firstChild.textContent);
  draw();
  for (const section of sections()) if (open.includes(section.firstChild.textContent)) section.open = true;
  if (at < 0 || before.isConnected) return;
  const now = reach(), next = now.filter(x => spoken(x) === label && !x.disabled)[nth] ?? now.slice(Math.min(at, now.length - 1)).find(x => !x.disabled);
  next?.focus({ preventScroll: true });
  if (caret && next && spoken(next) === label) next.setSelectionRange(...caret);
}

let shortcut = () => {}, keysHere = {}, held = null;
document.addEventListener('keydown', event => shortcut(event));
for (const type of ['copy', 'cut', 'paste']) document.addEventListener(type, event => shortcut(event));
// Menus close on a click elsewhere or on Escape.
const closeMenus = keep => document.querySelectorAll('.menu[open]').forEach(menu => { if (menu !== keep) menu.open = false; });
document.addEventListener('click', event => closeMenus(event.target.closest('.menu')));
document.addEventListener('keydown', event => {
  const menu = event.key === 'Escape' && event.target.closest?.('.menu[open]');
  if (menu) { menu.open = false; menu.querySelector('summary').focus(); }
});

// A locked file is a third larger than what is in it.
const MAX_LOCKED = MAX_PROJECT * 4 / 3 + 1000;
// Saving. Each change goes to this browser within half a second, then to every connected file.
// A copy too broken to be written as a project is still handed over as it is.
const written = copy => { try { return saveProject(copy); } catch { return JSON.stringify(copy); } };
let damaged = []; // Saved copies that could not be opened.
let owner = false, unsaved = false, localSaved = '', localTimer, keeps = null, announce = () => {};
// Files Open Knots writes: the project itself, an Excel workbook and a PowerPoint file, each at most once.
const out = {}, MAKE = { cloud: saveProject, xlsx: p => makeWorkbook(finished(p)), pptx: p => makePowerPoint(finished(p)) };
// Files Open Knots reads: one entry per connected table, found by the table's link.
let links = {};
const clock = () => new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
addEventListener('beforeunload', event => { if (unsaved && !abandoned()) event.preventDefault(); });
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) return lookForChanges();
  if (unsaved) keepLocal();
  for (const kind in out) if (out[kind].waiting) keepFile(kind);
});
async function keepLocal() {
  clearTimeout(localTimer);
  if (!owner) return;
  const saving = project;
  try {
    await saveLocal(saving);
    if (saving === project) unsaved = false;
    localSaved = 'Saved on this device at ' + clock();
    if (keeps === null) keeps = await askToKeep().catch(() => null) ?? undefined;
  } catch { localSaved = 'This browser could not save your work. Use Save project now.'; }
  announce();
}
// A change that is made during a save needs another one.
waiting.add(async () => { for (let n = 0; unsaved && owner && n < 3; n++) await keepLocal(); return !(unsaved && owner); });
// Only the tab that owns the saved copy may change what it is connected to.
const storeLinks = async () => { if (owner) await writeKey('links', links).catch(() => {}); };
const storeOut = async (kind, target) => owner && writeKey(kind, target ? { handle: target.handle, seen: target.seen, ...(target.lock && { lock: target.lock }) } : null);
async function keepFile(kind, force = false, target = out[kind], saving = project) {
  if (!target) return;
  clearTimeout(target.timer);
  if (target.busy || (!force && ['ask', 'conflict'].includes(target.state))) return;
  const { lock } = target;
  target.busy = true;
  try {
    target.state = await writeFile(target, lock ? await lockWith(lock, MAKE[kind](saving)) : await MAKE[kind](saving), force) ? 'saved' : 'conflict';
    target.time = clock();
    if (saving === project && lock === target.lock) target.waiting = false;
    if (target === out[kind]) await storeOut(kind, target);
  } catch (error) { target.state = error.name === 'NotAllowedError' ? 'ask' : 'failed'; }
  target.busy = false;
  if (target.last) { const last = target.last; target.last = null; return keepFile(kind, false, target, last); }
  if (target === out[kind] && target.waiting && ['saved', 'failed'].includes(target.state)) laterFile(kind);
  announce();
}
const inUse = () => [...new Set(project.slides.flatMap(s => s.items.map(x => x.media).filter(Boolean)))].map(id => project.media[id]);
// Large projects wait longer, so a video is not uploaded again after every small change.
function laterFile(kind) {
  const target = out[kind], big = inUse().reduce((n, m) => n + m.data.length, 0) > 10e6;
  clearTimeout(target.timer);
  target.timer = setTimeout(keepFile, big ? 60000 : target.state === 'failed' ? 15000 : 4000, kind);
}
function connectOut(kind, target) {
  clearTimeout(out[kind]?.timer);
  if (target) out[kind] = target; else delete out[kind];
  storeOut(kind, target).catch(() => {});
}
// Notices when Excel, Google Drive or another app has saved one of the connected files.
let looking = false;
async function lookForChanges() {
  if (looking || document.hidden) return;
  looking = true;
  let news = false;
  const note = (item, key, value) => { if (item[key] !== value) { item[key] = value; news = true; } };
  for (const { link } of project.tables) if (links[link] && links[link].state !== 'ask') {
    try { note(links[link], 'state', (await links[link].handle.getFile()).lastModified === links[link].seen ? 'same' : 'changed'); }
    catch (error) { note(links[link], 'state', error.name === 'NotAllowedError' ? 'ask' : 'gone'); }
  }
  for (const target of Object.values(out)) if (target.state === 'saved' && !target.busy && target.seen !== undefined) {
    try {
      const { lastModified } = await target.handle.getFile();
      if (!target.busy && lastModified !== target.seen) note(target, 'state', 'conflict');
    } catch { /* The next save reports a missing file. */ }
  }
  looking = false;
  if (news) announce();
}
setInterval(lookForChanges, 3000);
function touched() {
  if (rehearsal) return;
  unsaved = true;
  clearTimeout(localTimer); localTimer = setTimeout(keepLocal, 500);
  for (const kind in out) { out[kind].waiting = true; laterFile(kind); }
}
// Practising. A lesson works on a copy that is never saved, while the real work waits here untouched and saved on this device.
let rehearsal = null;
export const practice = {
  get on() { return Boolean(rehearsal); },
  now: () => project,
  wrong: () => checked().filter(x => x.level === 'wrong'),
  async begin(copy = sampleProject()) {
    while (!opened) await new Promise(done => setTimeout(done, 50));
    practice.end();
    if (owner && unsaved) { await keepLocal(); if (unsaved) throw new Error('Your work could not be saved, so practising is not safe now. Press File, then Save project.'); }
    clearTimeout(localTimer);
    for (const target of Object.values(out)) { clearTimeout(target.timer); if (target.waiting) keepFile(Object.keys(out).find(kind => out[kind] === target)); }
    rehearsal = { project, past, ahead, slideAt, tableAt, pageAt, chosen, step, links, owner, unsaved, out: { ...out } };
    for (const kind in out) delete out[kind];
    // Nothing is written while the tab does not own the saved copy.
    owner = false; links = {}; project = copy; past = []; ahead = []; lastEdit = null; slideAt = tableAt = pageAt = 0; chosen = null; step = 'slides'; nextFigures = null;
  },
  bring(tables) { nextFigures = tables; step = 'data'; },
  data() { step = 'data'; },
  end() {
    if (!rehearsal) return false;
    for (const target of Object.values(out)) clearTimeout(target.timer);
    for (const kind in out) delete out[kind];
    const { out: files, ...was } = rehearsal;
    ({ project, past, ahead, slideAt, tableAt, pageAt, chosen, step, links, owner, unsaved } = was);
    rehearsal = null; lastEdit = null; nextFigures = null; Object.assign(out, files);
    for (const kind in out) if (out[kind].waiting) laterFile(kind);
    return true;
  },
};
function replaceProject(next, target = null) {
  practice.end();
  // The last changes still go to the files that were connected, unless the same file was just opened again.
  for (const kind in out) if (out[kind].waiting) {
    const old = out[kind], was = project, same = kind === 'cloud' && target ? target.handle.isSameEntry(old.handle) : Promise.resolve(false);
    same.then(again => { if (again) return; if (old.busy) old.last = was; else keepFile(kind, false, old, was); }).catch(() => {});
  }
  project = next; past = []; ahead = []; lastEdit = null; slideAt = tableAt = pageAt = 0; chosen = null;
  // Connected files belong to the presentation that was open, so another one never writes over them.
  for (const kind in MAKE) connectOut(kind, kind === 'cloud' ? target : null);
  links = {}; storeLinks();
  unsaved = true; keepLocal();
}
// One tab owns the saved copy, so two tabs cannot overwrite each other.
// Until the saved copy is on screen there is nothing to edit, so an early change cannot replace it.
let opened = false;
export const restoreBuilder = () => restore().finally(() => { opened = true; });
async function restore() {
  if (!globalThis.indexedDB || !navigator.locks) { localSaved = 'This browser cannot save automatically. Use Save project.'; return; }
  await new Promise(done => navigator.locks.request('open-knots-' + spot('builder'), { ifAvailable: true }, lock => {
    owner = Boolean(lock);
    done();
    return lock && new Promise(() => {});
  }));
  if (!owner) { localSaved = 'The Builder is open in another tab. Changes here are not saved automatically.'; return; }
  try {
    damaged = [await readKey('damaged') ?? []].flat();
    const kept = await loadLocal();
    if (!kept) return;
    try { project = openProject(saveProject(kept)); } catch {
      // Set aside first, so saving new work can start again without destroying the old copy.
      if (!damaged.some(copy => JSON.stringify(copy) === JSON.stringify(kept))) await writeKey('damaged', damaged = [...damaged, kept]);
      return;
    }
    localSaved = 'Restored from this device';
  } catch { localSaved = 'This browser could not open its saved copy, so changes here are not saved automatically. Use Save project.'; owner = false; return; }
  try {
    for (const kind in MAKE) {
      const target = await readKey(kind);
      if (!target) continue;
      out[kind] = { ...target, waiting: true, state: await target.handle.queryPermission({ mode: 'readwrite' }) === 'granted' ? 'saved' : 'ask' };
      if (out[kind].state === 'saved') laterFile(kind);
    }
    links = await readKey('links') ?? {};
    // An earlier version kept the last figures of a connected file here, where they are not encrypted.
    if (Object.values(links).some(x => x.given)) { for (const link of Object.values(links)) delete link.given; await storeLinks(); }
    for (const link of Object.values(links)) link.state = await link.handle.queryPermission({ mode: 'read' }) === 'granted' ? 'same' : 'ask';
    lookForChanges();
  } catch { localSaved += '. Connected files could not be reached, so connect them again'; }
}

const arrived = [];
export function receiveFiles(handles) { arrived.push(...handles); }
async function utf8(file, advice) {
  try { return new TextDecoder('utf-8', { fatal: true }).decode(await file.arrayBuffer()); } catch { throw new Error(advice); }
}
export async function readTables(file) {
  if (file.size > 10e6) throw new Error('Data files can be up to 10 MB.');
  if (!/\.(csv|tsv|txt)$/i.test(file.name)) { const tables = await readWorkbook(await file.arrayBuffer()); return Object.assign(tables.map(figured), { notes: tables.notes }); }
  const grid = parseDelimited(await utf8(file, 'Save this file as “CSV UTF-8” and open it again.'));
  return [figured(makeTable(file.name.replace(/\.[^.]+$/, ''), grid.slice(headingRow(grid))))];
}
// Slides are made to be shown, so a table that seems to be about people is pointed to the Private room.
const aboutPeople = tables => tables.some(t => personColumns(t, false).length) ? 'This table may hold names or contact details. If it does, press Undo and keep it under More, Private and public. Use only its totals here.' : '';
const told = tables => [tables.notes, aboutPeople(tables)].filter(Boolean).join(' ');
export const takeTables = list => { practice.end(); step = 'data'; if (!untouched() && comesNext(project, list)) { nextFigures = list; return; } addTables(list); };
let nextFigures = null;
// Slides made on another page stand after the ones that are here, or in place of the untouched sample. Undo takes them back.
export const lookNow = () => project.look ?? 'plain';
// What the home page shows of the Builder: the work that is here, and a slide drawn from any project.
export const pictureOf = (deck, index) => drawSlide(deck.slides[index], false, deck);
export const atHome = () => !opened || rehearsal ? null : untouched() ? {} : { title: project.title || 'My presentation', theme: project.theme, count: project.slides.length, saved: localSaved, picture: () => pictureOf(project, 0) };
export async function takeDeck({ title, theme, tables, slides, pictures = {}, apart }) {
  practice.end();
  if (apart && (JSON.stringify(project.slides).includes(apart) || apart === BOARD_TITLE && project.tables.some(t => /^Our (flock|records)/.test(t.name)))) throw new Error('The open presentation holds slides ' + (apart === BOARD_TITLE ? 'for the church board' : 'for the whole church') + '. Save it, start a new one in the Builder, and then make these. The two must not travel in one file.');
  const media = {}, ids = new Map();
  for (const [name, file] of Object.entries(pictures)) { const id = newId(); ids.set(name, id); media[id] = await readImage(file); }
  const own = sampleProject().tables.map(t => JSON.stringify(t)), sample = untouched(), kept = sample ? project.tables.filter(t => !own.includes(JSON.stringify(t))) : project.tables, names = kept.map(t => t.name), now = new Map(tables.map(t => { const name = uniqueName(t.name, names, 'Table', 31); names.push(name); return [t.name, name]; }));
  if (names.length > 50 || slides.length + (sample ? 0 : project.slides.length) > 200) throw new Error('This presentation is full. Start a new one in the Builder first.');
  slideAt = sample ? 0 : project.slides.length; tableAt = pageAt = 0; chosen = null; step = 'slides';
  edit({ ...(sample && { title, ...(theme && { theme }) }), media: { ...project.media, ...media }, tables: [...kept, ...tables.map(t => ({ ...t, name: now.get(t.name) }))], slides: [...(sample ? [] : project.slides), ...slides.map(s => ({ ...s, items: s.items.map(x => x.table ? { ...x, table: now.get(x.table) } : ids.has(x.media) ? { ...x, media: ids.get(x.media) } : x) }))] });
}

// Repeated edits to one field count as a single undo step.
function edit(next, key = null) {
  if (!key || key !== lastEdit) past = [...past.slice(-49), project];
  ahead = [];
  lastEdit = key;
  project = { ...project, ...next };
  touched();
}
const alone = () => !rehearsal && untouched(); // Nothing of anybody's is lost when this is replaced.
const table = () => project.tables[tableAt];
const slide = () => project.slides[slideAt];
const setTable = (next, key) => edit({ tables: project.tables.map((t, i) => i === tableAt ? next : t) }, key);
const setSlide = (next, key) => edit({ slides: project.slides.map((s, i) => i === slideAt ? { ...s, ...next } : s) }, key);
const setItem = (id, next, key) => setSlide({ items: slide().items.map(item => item.id === id ? { ...item, ...next } : item) }, key);
function addTables(list, fresh = false) {
  const tables = [...project.tables];
  for (const t of list) tables.push({ name: uniqueName(t.name, tables.map(x => x.name), 'Table', 31), columns: t.columns, rows: t.rows, ...(fresh && t.link && { link: t.link }) });
  if (tables.length > 50) throw new Error('A project can have up to 50 tables.');
  edit({ tables });
  tableAt = project.tables.length - list.length; pageAt = 0;
}

const toBase64 = blob => new Promise((resolve, reject) => {
  const reader = new FileReader();
  reader.onload = () => resolve(reader.result.slice(reader.result.indexOf(',') + 1));
  reader.onerror = () => reject(new Error('The file could not be read.'));
  reader.readAsDataURL(blob);
});
function mediaUrl(id, poster = false) {
  const m = project.media[id], source = poster ? m.poster : m.data;
  if (!urls.has(source)) urls.set(source, URL.createObjectURL(new Blob([Uint8Array.from(atob(source), c => c.charCodeAt(0))], { type: poster ? 'image/png' : m.type })));
  return urls.get(source);
}
const picture = (source, w, h, type, draw) => new Promise(resolve => {
  const canvas = document.createElement('canvas');
  canvas.width = w; canvas.height = h;
  draw(canvas.getContext('2d'));
  canvas.toBlob(resolve, type, .9);
});
async function readImage(file) {
  if (!['image/png', 'image/jpeg', 'image/gif', 'image/webp'].includes(file.type)) throw new Error('Choose a PNG, JPEG, GIF or WebP picture.');
  if (file.size > MAX_IMAGE) throw new Error('Pictures can be up to 15 MB.');
  let image;
  try { image = await createImageBitmap(file); } catch { throw new Error('This picture could not be opened.'); }
  // A photo carries the place it was taken and the phone's name. Drawing it again leaves only the picture, the right way up. A GIF would stop moving, and older Office and Keynote versions cannot read WebP.
  const blob = file.type === 'image/gif' ? file : await picture(image, image.width, image.height, file.type === 'image/jpeg' ? file.type : 'image/png', c => c.drawImage(image, 0, 0));
  if (!blob) throw new Error('This picture is too large. Make it smaller and try again.');
  return { name: file.name, type: blob.type, data: await toBase64(blob), w: image.width, h: image.height };
}
async function readVideo(file) {
  if (file.type !== 'video/mp4') throw new Error('Choose an MP4 video. MP4 with H.264 plays on Windows, Mac and Linux.');
  if (file.size > MAX_VIDEO) throw new Error('Videos can be up to 80 MB.');
  file = new File([plainVideo(new Uint8Array(await file.arrayBuffer()))], file.name, { type: file.type });
  const video = document.createElement('video'), url = URL.createObjectURL(file);
  const media = { name: file.name, type: file.type, data: await toBase64(file), w: 1280, h: 720 };
  video.muted = true; video.preload = 'auto'; video.src = url;
  const ready = await new Promise(resolve => {
    video.onloadeddata = () => { video.currentTime = Math.min(1, video.duration / 2 || 0); };
    video.onseeked = () => resolve(true);
    video.onerror = () => resolve(false);
    setTimeout(resolve, 8000, false);
  });
  if (ready && video.videoWidth) {
    media.w = video.videoWidth; media.h = video.videoHeight;
    media.poster = await toBase64(await picture(video, media.w, media.h, 'image/png', c => c.drawImage(video, 0, 0)));
  }
  video.removeAttribute('src');
  URL.revokeObjectURL(url);
  return { media, playable: ready };
}

const svgNode = (tag, attributes, text) => {
  const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
  if (text !== undefined) node.textContent = text;
  return node;
};
// Splits words over lines the way Office does under a column.
function wrap(text, room) {
  const lines = [''];
  for (const word of text.split(' ')) {
    if (lines.at(-1) && (lines.at(-1) + ' ' + word).length > room) lines.push('');
    lines.push((lines.pop() + ' ' + word).trim());
  }
  return lines.map(line => line.length > room ? line.slice(0, Math.max(1, room - 1)) + '…' : line).slice(0, 3);
}
// New things on a road start as plain dots. A presentation that was saved with another thing keeps it.
const asKind = (it, kind) => ({ kind, ...(kind === 'road' && it.kind !== 'road' && !it.thing && { thing: 'dot' }) });
function bridgeSvg(item, data, colors, svg, add, label) {
  const w = item.w * 72, h = item.h * 72, { bars, floor, marks } = data.bridge, band = (w - 16) / bars.length;
  const names = data.labels.map(name => wrap(name, Math.max(3, Math.floor(band / 6.3)))), deep = Math.max(...names.map(lines => lines.length)) + 1;
  const box = { y: 40, h: h - 50 - deep * 14 }, high = Math.max(...bars.flatMap(bar => [bar.from, bar.to]));
  // The words in brackets say what is not exact, so a long title gets two smaller lines before it is shortened.
  const title = wrap(data.title, Math.floor(w / 9)), two = wrap(data.title, Math.floor(w / 6.8));
  title.length === 1 ? label(title[0], w / 2, 22, 18, 'middle', 700) : two.slice(0, 2).forEach((line, i) => label(line, w / 2, 14 + i * 16, 13, 'middle', 700));
  if (box.h < 20) return svg;
  const spot = value => box.y + box.h - (Math.max(value, floor) - floor) / (high - floor || 1) * box.h;
  bars.forEach((bar, i) => {
    const x = 8 + (i + .5) * band, top = spot(Math.max(bar.from, bar.to));
    const color = colors.series[bar.total ? 0 : bar.to < bar.from ? 1 : 2];
    const mark = add('rect', { x: x - band / 2.8, y: top, width: band / 1.4, height: Math.max(.5, spot(Math.min(bar.from, bar.to)) - top), fill: color, 'data-row': i, 'data-grow': bar.to < bar.from ? 'down' : 'up' });
    mark.append(svgNode('title', {}, data.labels[i] + ': ' + marks[i]));
    [...names[i], marks[i]].forEach((line, n) => { const words = label(line, x, box.y + box.h + 16 + n * 14, 12); if (n === names[i].length) words.dataset.row = i; });
  });
  add('line', { x1: 8, x2: w - 8, y1: box.y + box.h, y2: box.y + box.h, stroke: '#808080' });
  return svg;
}
// Drawings and counted dots: the same shapes the exported files get.
function drawnSvg(item, deck) {
  const { paths, texts, pictures = [], roads } = drawing(deck, item), moves = x => ({ ...(x.row !== undefined && { 'data-row': x.row }), ...(x.far !== undefined && { 'data-far': x.far }), ...(x.way !== undefined && { 'data-way': x.way }) }), svg = svgNode('svg', { viewBox: `0 0 ${item.w * 72} ${item.h * 72}` }), ink = palette(deck.theme).ink;
  svg.append(...paths.map(p => svgNode('path', { d: toSvg(p.d), ...moves(p), ...(p.line ? { fill: 'none', stroke: p.color, 'stroke-width': p.line * 72 } : { fill: p.color }) })),
    ...pictures.map(p => svgNode('image', { href: mediaUrl(p.media), x: p.x * 72, y: p.y * 72, width: p.w * 72, height: p.h * 72, ...moves(p) })),
    ...texts.map(t => svgNode('text', { x: (t.x + (t.align === 'center' ? t.w / 2 : t.align === 'right' ? t.w : 0)) * 72, y: t.y * 72 + t.size * .92, 'font-size': t.size, 'font-weight': t.bold ? 700 : 400, 'font-family': 'Arial, sans-serif', 'text-anchor': { center: 'middle', right: 'end' }[t.align] ?? 'start', fill: t.color ?? ink, ...(t.color && { 'data-count': '' }), ...moves(t) }, t.text)));
  if (roads) svg.roads = roads; // The show moves things along these.
  return svg;
}
// Drawn in points, so text matches the size used in the exported files.
// Figures stand beside their marks. When they would lie over each other, the chart gets a scale instead.
function chartSvg(item, data, colors, scaled = false) {
  const w = item.w * 72, h = item.h * 72, svg = svgNode('svg', { viewBox: `0 0 ${w} ${h}` });
  const add = (tag, attributes, text) => { const node = svgNode(tag, attributes, text); svg.append(node); return node; };
  const label = (text, x, y, size, anchor = 'middle', weight = 400) => add('text', { x, y, 'font-size': size, 'text-anchor': anchor, 'font-weight': weight, 'font-family': 'Arial, sans-serif', fill: colors.ink }, text);
  if (data.bridge) return bridgeSvg(item, data, colors, svg, add, label);
  if (['people', 'number', 'road', 'depth'].includes(item.kind)) return drawnSvg(item, project);
  const lit = i => data.mark < 0 || i === data.mark, count = data.labels.length, across = item.kind === 'bar', line = item.kind === 'line', valued = !scaled && count * data.series.length <= 12, placed = [];
  const all = data.series.flatMap(s => s.values).filter(v => v !== null);
  const rough = Math.max(0, ...all) - Math.min(0, ...all) || 1, power = 10 ** Math.floor(Math.log10(rough / 4));
  const gap = [1, 2, 5, 10].find(n => n * power * 4 >= rough) * power;
  const low = Math.floor((Math.min(0, ...all) - (valued && across && Math.min(...all) < 0 ? rough * 1.4 * Math.max(48, 10 + 8 * show(Math.min(...all)).length) / w : 0)) / gap) * gap, high = Math.ceil((Math.max(0, ...all) + (valued ? rough * .06 : 0)) / gap) * gap || gap;
  const legend = data.series.length > 1, cut = (text, room) => text.length > room ? text.slice(0, Math.max(1, room - 1)) + '…' : text;
  const wide = Math.max(...(valued ? all : [low, high]).map(v => show(v).length), 1);
  const left = across ? Math.min(w * .3, 14 + 7.5 * Math.max(...data.labels.map(l => l.length))) : valued ? 8 : Math.max(48, 14 + 7 * wide);
  const box = { x: left, y: 40, w: w - left - (across ? valued ? Math.max(48, 10 + 8 * wide) : Math.max(12, 3.6 * wide) : 12), h: h - 40 - (legend ? 54 : 30) };
  let crowded = false;
  if (box.w < 20 || box.h < 20) return svg;
  const box0 = box.y + box.h + 6; // Below this stand the names.
  const spot = value => across ? box.x + (value - low) / (high - low) * box.w : box.y + box.h - (value - low) / (high - low) * box.h;
  label(cut(data.title, Math.floor(w / 9)), w / 2, 22, 18, 'middle', 700);
  if (!valued) for (let v = low; v <= high + gap / 2; v += gap) {
    const at = spot(v), value = Number(v.toPrecision(12));
    add('line', across ? { x1: at, x2: at, y1: box.y, y2: box.y + box.h, stroke: '#808080', 'stroke-width': .5 } : { x1: box.x, x2: box.x + box.w, y1: at, y2: at, stroke: '#808080', 'stroke-width': .5 });
    across ? label(show(value), at, box.y + box.h + 16, 12) : label(show(value), box.x - 6, at + 4, 12, 'end');
  }
  const band = (across ? box.h : box.w) / count, n = data.series.length, thick = band / 1.6 / n, every = Math.ceil((across ? 16 : Math.max(46, 8 + 7.5 * Math.min(12, ...[Math.max(...data.labels.map(l => l.length))]))) / band);
  data.labels.forEach((text, i) => {
    if (i % every) return;
    const middle = (i + .5) * band;
    const strong = i === data.mark ? 700 : 400;
    across ? label(cut(text, Math.floor((left - 8) / 7.5)), box.x - 8, box.y + middle + 5, 14, 'end', strong) : (name => label(name, Math.min(w - name.length * 3.8, Math.max(name.length * 3.8, box.x + middle)), box.y + box.h + 19, 14, 'middle', strong))(cut(text, Math.floor(band * every / 7.8)));
  });
  data.series.forEach((s, k) => {
    const color = chartColors(colors, data)[k];
    s.values.forEach((value, i) => {
      if (value === null) return;
      const start = (i + .5) * band + (k - n / 2) * thick, zero = spot(0), at = spot(value);
      let mark, x, y;
      if (line) {
        x = box.x + (i + .5) * band; y = at;
        if (s.values[i - 1] != null) svg.prepend(svgNode('path', { d: 'M' + (x - band) + ' ' + spot(s.values[i - 1]) + 'L' + x + ' ' + y, fill: 'none', stroke: color, 'stroke-width': 2, 'stroke-linecap': 'round', 'data-row': i }));
        mark = add('circle', { cx: x, cy: y, r: 4.5, fill: color, 'data-row': i });
      } else {
        mark = add('rect', { ...(across ? { x: Math.min(zero, at), y: box.y + start + .75, width: Math.abs(at - zero), height: Math.max(.5, thick - 1.5) }
          : { x: box.x + start + .75, y: Math.min(zero, at), width: Math.max(.5, thick - 1.5), height: Math.abs(at - zero) }), fill: data.mark < 0 ? color : lit(i) ? colors.accent : colors.mute, 'data-row': i, 'data-grow': across ? value < 0 ? 'left' : 'right' : value < 0 ? 'down' : 'up' });
        x = across ? at : box.x + start + thick / 2; y = across ? box.y + start + thick / 2 : at;
      }
      mark.append(svgNode('title', {}, data.labels[i] + ', ' + s.name + ': ' + show(value)));
      if (valued) {
        const words = show(value), size = across ? Math.min(14, Math.max(9.5, thick)) : line ? 14 : Math.min(14, Math.max(9.5, thick / words.length / .54)), long = words.length * size * .56, bold = i === data.mark ? 700 : 400;
        // On a line the figure may also stand under its point.
        const dips = line && [s.values[i - 1], s.values[i + 1]].filter(v => v != null).every(v => v > value) && count > 1;
        for (const under of line ? [dips, !dips] : [false]) {
          const at = across ? [x + (value < 0 ? -5 : 5), y + size * .36] : [x, y + (under || (value < 0 && !line) ? size + 4 : -8)], from = across ? value < 0 ? at[0] - long : at[0] : at[0] - long / 2, box = [from, at[1] - size * .74, from + long, at[1]];
          if (placed.some(p => p.words === words && Math.abs(p.box[0] - box[0]) < 2 && Math.abs(p.box[1] - box[1]) < 2)) { x = null; break; }
          if (at[1] > box0 || placed.some(p => p.box[0] < box[2] + 2 && box[0] < p.box[2] + 2 && p.box[1] < box[3] && box[1] < p.box[3])) continue;
          placed.push({ words, box }); label(words, ...at, size, across ? value < 0 ? 'end' : 'start' : 'middle', bold).dataset.row = i; x = null; break;
        }
        if (x !== null) crowded = true;
      }
    });
    if (legend) {
      const x = w / 2 + (k - n / 2) * Math.min(170, w / n);
      add('rect', { x, y: h - 18, width: 11, height: 11, fill: color });
      label(cut(s.name, Math.floor((Math.min(170, w / n) - 26) / 7.5)), x + 17, h - 8, 14, 'start');
    }
  });
  if (crowded) return chartSvg(item, data, colors, true);
  const zero = spot(0);
  add('line', across ? { x1: zero, x2: zero, y1: box.y, y2: box.y + box.h, stroke: '#808080' } : { x1: box.x, x2: box.x + box.w, y1: zero, y2: zero, stroke: '#808080' });
  return svg;
}

// Sizes use container units (100cqw is the slide width), so one drawing serves the editor, the show and print.
const pt = size => size / 9.6 + 'cqw';
function place(node, item) {
  Object.assign(node.style, { left: item.x / WIDTH * 100 + '%', top: item.y / HEIGHT * 100 + '%', width: item.w / WIDTH * 100 + '%', height: item.h / HEIGHT * 100 + '%' });
}
function drawItem(item, playing = false, deck = project) {
  const node = document.createElement('div'), colors = palette(deck.theme);
  node.className = 'piece ' + item.type;
  node.dataset.id = item.id;
  place(node, item);
  if (item.type === 'text') {
    const color = colors[item.color], box = item.effect === 'box';
    node.textContent = item.text;
    Object.assign(node.style, { fontSize: pt(item.size), fontFamily: `"${item.font}", ${item.font === 'Arial' ? 'sans-serif' : 'serif'}`,
      fontWeight: item.bold ? 700 : 400, fontStyle: item.italic ? 'italic' : 'normal', textAlign: item.align, color: box ? onBox(colors, item) : item.effect === 'outline' ? colors.bg : color });
    if (box) { node.style.background = color; node.classList.add('boxed'); }
    if (item.effect === 'glow') node.style.textShadow = `0 0 ${pt(14)} ${color}99`;
    if (item.effect === 'outline') node.style.webkitTextStroke = pt(1.5) + ' ' + color;
  } else if (item.type === 'art') {
    if (item.kind !== 'block') node.classList.add(item.w > item.h ? 'wide' : 'tall');
    node.append(drawnSvg(item, deck));
  } else if (item.type === 'chart' || item.type === 'table') {
    const data = item.type === 'chart' ? chartData(deck, item) : slideTable(deck, item);
    node.style.color = colors.ink;
    if (!data) { node.classList.add('empty'); node.textContent = item.kind === 'bridge' ? 'This chart needs a starting figure, the changes and an ending figure' : item.kind === 'people' ? 'Dots need whole numbers and up to 12 rows' : item.kind === 'depth' ? 'This picture needs figures of zero or more' : item.kind === 'road' ? 'Things that move need up to ' + ROAD_ROWS + ' rows' : 'Choose a table and columns'; }
    else if (item.kind === 'depth' && playing) node.append(turnable({ rows: () => data.series.length, start: angles(item.turn, item.tilt), calm, draw: at => drawnSvg({ ...item, ...at }, deck) }).node);
    else if (item.type === 'chart') node.append(['people', 'number', 'road', 'depth'].includes(item.kind) ? drawnSvg(item, deck) : chartSvg(item, data, colors));
    else {
      const grid = document.createElement('table');
      grid.style.fontSize = pt(14);
      [data.columns, ...data.rows].forEach((row, r) => {
        const tr = grid.insertRow();
        row.forEach((value, i) => {
          const cell = document.createElement(r ? 'td' : 'th');
          cell.textContent = value;
          if (data.right[i]) cell.className = 'right';
          tr.append(cell);
        });
      });
      node.append(grid);
    }
  } else {
    const media = project.media[item.media], still = item.type === 'image' || (media.poster && !playing);
    const view = document.createElement(still ? 'img' : 'video');
    view.src = mediaUrl(item.media, still && item.type === 'video');
    if (still) { view.alt = describe(project, item); view.draggable = false; }
    else {
      if (item.captions && playing) {
        const track = document.createElement('track');
        if (!urls.has(item.captions)) urls.set(item.captions, URL.createObjectURL(new Blob([item.captions], { type: 'text/vtt' })));
        Object.assign(track, { kind: 'captions', label: 'Captions', default: true, src: urls.get(item.captions) });
        view.append(track);
      }
      view.controls = playing; view.preload = 'metadata'; view.setAttribute('aria-label', describe(project, item));
    }
    node.append(view);
  }
  return node;
}
// The largest words on a slide, so the slide list says more than a number to a screen reader.
// Reading a whole deck takes a few milliseconds, so it is done once for each change.
let read = null, readFor = null;
const checked = () => { if (readFor !== project) { read = proof(project); readFor = project; } return read; };
const titleOf = slide => { const first = slide.items.filter(it => it.type === 'text' && it.text.trim()).sort((a, b) => b.size - a.size)[0]; return first ? ': ' + first.text.replace(/\s+/g, ' ').trim().slice(0, 80) : ''; };
const bare = slides => JSON.stringify(slides, (key, value) => key === 'id' ? undefined : value), untouched = () => bare(project.slides) === bare(sampleProject().slides);
const drawSlideAt = (index, playing) => drawSlide(project.slides[index], playing);
function drawSlide(slide, playing = false, deck = project) {
  const node = document.createElement('div');
  node.className = 'canvas-slide';
  node.style.background = palette(deck.theme).bg;
  node.append(...slide.items.map(item => drawItem(item, playing, deck)));
  return node;
}

export function builder({ element, action, text, toolbar, select, check, card, status, download, render, figures, how }) {
  if (!opened) return [element('h1', '', 'Opening your saved work…')];
  const attempt = task => async (...input) => {
    try { status(''); await task(...input); } catch (error) { status(error instanceof DOMException || !error.message ? 'The browser did not allow that. Try again.' : error.message, true); }
  };
  const field = (label, control) => element('label', 'field', label, control);
  const redraw = focus => { if (focus) { render(); document.querySelector(focus)?.focus({ preventScroll: true }); } else keepPlace(render); };
  const button = (label, task, primary) => action(label, attempt(task), primary);
  const named = (control, label) => { control.setAttribute('aria-label', label); return control; };
  function pickFile(label, accept, task) {
    const input = element('input', 'visually-hidden');
    input.type = 'file'; input.accept = accept; input.tabIndex = -1;
    input.setAttribute('aria-label', label);
    input.onchange = attempt(async () => { const file = input.files[0]; input.value = ''; if (file) await task(file); });
    return element('span', '', input, action(label, () => input.click()));
  }
  const fileName = extension => (project.title.replace(/[^\p{L}\p{N} _-]/gu, '').trim() || 'presentation').replace(/\s+/g, '-') + extension;

  function busy(label, task, primary) {
    const b = button(label, async () => {
      b.disabled = true;
      status('Preparing ' + label + '…');
      try { await task(); status(label + ' is ready.'); } finally { b.disabled = false; }
    }, primary);
    return b;
  }
  const iconed = (node, name) => { node.prepend(icon(name)); return node; };
  // An icon alone still needs words for screen readers and a tooltip for everyone else.
  const iconButton = (name, label, task) => { const b = iconed(button('', task), name); b.classList.add('icon'); b.title = label; return named(b, label); };
  function menu(label, name, ...items) {
    const summary = iconed(element('summary', 'action', label), name), list = element('div', 'menu-list', ...items);
    list.addEventListener('click', event => { if (event.target.closest('button')) closeMenus(); });
    const node = element('details', 'menu', summary, list);
    node.addEventListener('toggle', () => keepOnScreen(list));
    return node;
  }
  // A menu near an edge opens upward or moves in, so all of it can be reached.
  function keepOnScreen(list) {
    list.classList.remove('up'); list.style.translate = '';
    const box = list.getBoundingClientRect();
    if (!box.width) return;
    if (box.bottom > innerHeight && list.closest('.quick') && list.parentNode.getBoundingClientRect().top > box.height) list.classList.add('up');
    list.style.translate = Math.max(8 - box.left, Math.min(0, document.documentElement.clientWidth - 8 - box.right)) + 'px';
  }
  // A menu with drawings in it is filled when it opens, so a long deck stays quick to edit.
  function lateMenu(label, name, fill) {
    const node = menu(label, name), list = node.lastChild;
    node.ontoggle = () => { list.replaceChildren(...(node.open ? fill() : [])); keepOnScreen(list); };
    return node;
  }
  function travel(back) {
    if (!(back ? past : ahead).length) return;
    const from = project;
    if (back) { project = past.at(-1); past = past.slice(0, -1); ahead = [...ahead, from]; }
    else { project = ahead.at(-1); ahead = ahead.slice(0, -1); past = [...past, from]; }
    // Undoing an update leaves the file with newer figures, so they are offered again. Redo takes the offer back.
    for (const t of project.tables) {
      const link = links[t.link], given = link?.given;
      if (given && back && !same(t, given) && from.tables.some(x => x.link === t.link && same(x, given))) { link.seen = -1; link.state = 'changed'; storeLinks(); }
      else if (given && !back && same(t, given)) { link.seen = link.read; link.state = 'same'; storeLinks(); }
    }
    lastEdit = null; touched();
    // Show the slide that changed, or the change would go unseen.
    const at = project.slides.findIndex((s, i) => s !== from.slides[i]);
    if (at >= 0 && project.slides[slideAt] === from.slides[slideAt]) slideAt = at;
    slideAt = Math.min(slideAt, project.slides.length - 1);
    if (!slide().items.some(x => x.id === chosen)) chosen = null;
    tableAt = Math.max(0, Math.min(tableAt, project.tables.length - 1));
    redraw();
  }
  const undo = iconButton('undo-2', 'Undo', () => travel(true)), redo = iconButton('redo-2', 'Redo', () => travel(false));
  const changed = () => { undo.disabled = !past.length; redo.disabled = !ahead.length; };
  changed();
  shortcut = event => {
    if (!top.isConnected || document.querySelector('dialog[open]')) return;
    const typing = event.target.closest?.('textarea,input:not([type=checkbox],[type=file])'), slides = document.querySelector('.stage');
    // Text that is marked on the page is copied as usual.
    if (!event.key) { if (slides && !typing && (event.type === 'paste' || getSelection().isCollapsed)) attempt(() => keysHere[event.type === 'cut' ? 'copy' : event.type](event))(); return; }
    // F5 loads the page again in a browser, so there it needs Ctrl. In the installed app it starts the show.
    const command = event.ctrlKey || event.metaKey, app = matchMedia('(display-mode: standalone),(display-mode: window-controls-overlay)').matches;
    if (event.key === 'F5' && !event.altKey && (command || app)) { event.preventDefault(); if (!event.repeat) present((command ? !event.shiftKey : event.shiftKey) ? slideAt : 0); return; }
    const key = event.key.toLowerCase(), back = key === 'z' && !event.shiftKey;
    if (command && !event.altKey && !event.shiftKey && slides && !typing && ['m', 'd', 'b', 'i'].includes(key)) { event.preventDefault(); if (!event.repeat) attempt(keysHere[key])(); return; }
    // Inside a text field the browser's own undo is what people expect.
    if (!command || event.altKey || !(key === 'z' || key === 'y') || typing) return;
    event.preventDefault();
    attempt(() => travel(back))();
  };
  const replacing = 'This replaces the presentation that is open now. Save it first if you want to keep it. Continue?';
  const saveFile = () => download(fileName('.open-knots.json'), new Blob([saveProject(project)], { type: 'application/json' }));
  const newPassword = () => passwordBoxes({ element, text });
  const saveLocked = () => {
    const secret = newPassword();
    ask('Save a locked project', 'Save locked project', async () => {
      const lock = await secret.key(), plain = saveProject(project), locked = await lockWith(lock, plain);
      // Opened once before it is handed over, because a file that does not open is worse than none.
      if (await unlockWith(lock, lockedParts(locked)) !== plain) throw new Error('The project could not be locked. Try again.');
      download(fileName('-locked.open-knots.json'), new Blob([locked], { type: 'application/json' }));
      status('Locked project saved. Keep the password somewhere safe and apart from the file.');
    }, secret.boxes);
  };
  // Opens a project file and asks for its password when it has one. "use" gets the project, and the key when it was locked.
  async function readProject(file, use, known) {
    if (file.size > MAX_LOCKED) throw new Error('This project file is too large.');
    const words = await file.text(), parts = lockedParts(words);
    if (!parts && file.size > MAX_PROJECT) throw new Error('This project file is too large.');
    if (!parts) return use(openProject(words));
    if (known && sameSalt(known.salt, parts.salt)) { const open = await unlockWith(known, parts).catch(() => null); if (open !== null) return use(openProject(open), known); }
    const secret = passwordBox(element, 'off');
    ask('This presentation is locked', 'Open', async () => {
      const lock = await keyFor(secret.value, parts.salt);
      use(openProject(await unlockWith(lock, parts)), lock);
    }, field('Password of ' + file.name, secret), showBox(element, secret));
  }
  const kinds = [{ description: 'Open Knots presentation', accept: { 'application/json': ['.json'] } }];
  // Closing the file window is a choice, not an error.
  const picking = async open => { try { return await open(); } catch (error) { if (error.name === 'AbortError') return null; throw error; } };
  const saving = element('div', 'saving'), connections = element('div', 'connections');
  const APP = { xlsx: 'Excel', pptx: 'PowerPoint' };
  const outNote = kind => {
    const { state, waiting, time, handle: { name } } = out[kind];
    return { saved: waiting ? 'Saving to ' + name + '…' : name + ' is up to date' + (time ? ' (' + time + ')' : '') + '.', ask: name + ' is paused until you allow it again.',
      failed: name + ' could not be saved. If it is open in ' + APP[kind] + ', close it there. It will try again.', conflict: name + ' was changed in another app, so it was not replaced.' }[state];
  };
  const resume = async kind => { if (await out[kind].handle.requestPermission({ mode: 'readwrite' }) === 'granted') { out[kind].state = 'saved'; await keepFile(kind); } };
  const outButtons = kind => [...(out[kind].state === 'ask' ? [button('Resume ' + APP[kind] + ' file', () => resume(kind))] : []),
    ...(out[kind].state === 'conflict' ? [...(kind === 'xlsx' ? [button('Use the figures from Excel', pullWorkbook)] : []), button('Replace the ' + APP[kind] + ' file', () => keepFile(kind, true))] : [])];
  const connectionList = () => Object.keys(APP).filter(kind => out[kind]).map(kind => element('p', 'connection', element('span', '', outNote(kind)),
    button('Disconnect ' + APP[kind], () => { connectOut(kind, null); announce(); redraw(); })));
  async function connectOutput(kind) {
    const type = 'application/vnd.openxmlformats-officedocument.' + (kind === 'xlsx' ? 'spreadsheetml.sheet' : 'presentationml.presentation');
    const handle = await picking(() => showSaveFilePicker({ suggestedName: fileNamed(fileName('.' + kind)), types: [{ description: APP[kind] + ' file', accept: { [type]: ['.' + kind] } }] }));
    if (!handle) return;
    for (const link of Object.values(links)) if (await link.handle.isSameEntry(handle)) throw new Error('Your figures come from this file, and Open Knots would write over it. Choose a new file.');
    connectOut(kind, { handle, state: 'saved', waiting: true });
    await keepFile(kind, true);
    redraw();
  }
  // Brings in a changed file. A column that a chart needs and cannot find goes to the form, where it can be matched.
  async function pull(name, quiet) {
    const at = project.tables.findIndex(t => t.name === name), t = project.tables[at], link = links[t.link];
    const file = await link.handle.getFile(), tables = await readTables(file);
    const next = tables.find(x => x.name === link.sheet) ?? (link.only && tables.length === 1 ? tables[0] : null);
    const done = () => { link.seen = link.read = file.lastModified; link.given = next; link.state = 'same'; storeLinks(); };
    if (!next) throw new Error('The sheet “' + link.sheet + '” is no longer in ' + file.name + '.');
    if (same(t, next)) { done(); announce(); return; }
    if (quiet && (!next.rows.length || lostColumns(project, name, next).length)) throw new Error(file.name + ' no longer has the columns this presentation needs. The last figures stay on the screen.');
    tableAt = at;
    if (!next.rows.length || lostColumns(project, name, next).length) return replaceForm([next], done);
    if (!quiet) { const { changes, left } = followed(project, [[name, next]]); if (changes.length || left.length) return replaceForm([next], done); }
    takeLive(name, next);
    done(); if (quiet) stale = true; else redraw();
    status(name + ' now has the figures from ' + file.name + '. Undo brings the old ones back.');
  }
  // A workbook does not keep empty rows, so they are not a difference.
  const same = (a, b) => { const [x, y] = [a, b].map(t => JSON.stringify([t.columns, t.rows.filter(row => row.some(v => v !== null))])); return x === y; };
  async function pullWorkbook() {
    const target = out.xlsx, file = await target.handle.getFile(), tables = await readWorkbook(await file.arrayBuffer(), true);
    const names = sheetNames(project.tables);
    let next = project; const news = [];
    for (const [i, t] of project.tables.entries()) {
      const found = tables.find(x => x.name === names[i]);
      // Going on without it would write the old figures back over the person's work.
      if (!found && t.rows.length) throw new Error('The sheet “' + names[i] + '” was renamed, hidden or emptied in ' + file.name + '. Put it back in Excel, or replace the Excel file.');
      if (!found || same(t, found)) continue;
      const lost = lostColumns(next, t.name, found);
      if (lost.length) throw new Error('A chart needs the column ' + lost.join(', ') + ' in the sheet “' + found.name + '”. Put it back in Excel, or replace the Excel file.');
      next = replaceTable(next, t.name, found); news.push([t.name, found]);
    }
    target.seen = file.lastModified; target.state = 'saved';
    const count = news.length, words = count ? followed(project, news) : null;
    if (count) { edit(next); if (words.changes.length || words.left.length) { const list = wordsList(words); ask('New figures are in', 'Use these words', () => { edit(withWords(project, list.chosen, [...words.left, ...list.skipped])); redraw(); }, list.node); } } else { await storeOut('xlsx', target); if (target.waiting) laterFile('xlsx'); }
    redraw();
    status(count ? 'Updated ' + count + (count === 1 ? ' table' : ' tables') + ' from ' + file.name + '. Undo brings the old figures back.' : 'The figures in ' + file.name + ' are the same as here.');
  }
  async function readDeck(file) {
    if (file.size > MAX_PROJECT) throw new Error('This presentation is too large.');
    if (!alone() && !confirm(replacing)) return;
    status('Opening ' + file.name + '…');
    let room = MAX_MEDIA;
    const { project: next, left, redrawn } = await readPowerPoint(await file.arrayBuffer(), file.name.replace(/\.pptx$/i, ''), async item => {
      if ((room -= item.size) < 0) throw new Error('No room left.');
      return item.type === 'video/mp4' ? (await readVideo(item)).media : readImage(item);
    });
    replaceProject(next); step = 'slides'; redraw();
    const missed = Object.entries(left).map(([what, n]) => n + ' ' + what + (n > 1 ? 's' : ''));
    status('Opened ' + file.name + '. Your original file is unchanged. Colors follow the theme here, and template pictures, cropping, rotation and animation are not brought in.' + (missed.length ? ' Left out: ' + missed.join(', ') + '.' : '') + (redrawn ? ' ' + redrawn + (redrawn > 1 ? ' charts look' : ' chart looks') + ' different here. Compare with the original.' : ''));
  }
  // Files opened from the computer's own file list, when Open Knots is installed.
  const openOutside = async handle => {
    // A file that was only chosen or dropped cannot be followed later, so its figures are taken once.
    const file = handle.getFile ? await handle.getFile() : handle;
    if (/\.pptx$/i.test(handle.name)) await readDeck(file);
    else if (/\.json$/i.test(handle.name)) {
      await readProject(file, next => { if (alone() || confirm(replacing)) { replaceProject(next); redraw(); } });
    } else { let notes; if (offerNext(await readTables(file))) return; if (handle.getFile) notes = await connectFile(handle); else { const tables = await readTables(file); addTables(tables); notes = told(tables); } step = 'data'; redraw(); status(notes); }
  };
  if (arrived.length) queueMicrotask(attempt(async () => { const faults = [];
    for (const handle of arrived.splice(0)) try { await openOutside(handle); } catch (error) { faults.push(handle.name + ': ' + error.message); }
    if (faults.length) throw new Error(faults.join(' '));
  }));
  async function connectFile(handle) {
    for (const target of Object.values(out)) if (await target.handle.isSameEntry(handle)) throw new Error('Open Knots writes this file itself. Choose the file your figures come from.');
    const file = await handle.getFile(), tables = await readTables(file);
    for (const t of tables) { t.link = newId(); links[t.link] = { handle, sheet: t.name, only: tables.length === 1, seen: file.lastModified, state: 'same' }; }
    addTables(tables, true);
    storeLinks();
    return told(tables);
  }
  async function copy(parts, what) {
    if (!navigator.clipboard?.write) throw new Error('This browser cannot copy here. Download the file instead.');
    try { await navigator.clipboard.write([new ClipboardItem(parts)]); } catch { throw new Error('The browser did not allow copying. Click the page and try again.'); }
    status(what + ' copied. Paste it into Excel, Google Sheets, PowerPoint, Google Slides or Word.');
  }
  // Drawn at three times its size, so it stays sharp on a projector.
  async function chartPicture(it) {
    const colors = palette(project.theme), svg = chartSvg(it, chartData(project, it), colors), w = it.w * 216, h = it.h * 216;
    // A picture inside a picture cannot fetch anything, so it is written into it.
    if (it.media) for (const x of svg.querySelectorAll('image')) x.setAttribute('href', 'data:' + project.media[it.media].type + ';base64,' + project.media[it.media].data);
    svg.setAttribute('xmlns', 'http://www.w3.org/2000/svg'); svg.setAttribute('width', w); svg.setAttribute('height', h);
    const image = new Image(), url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(svg)], { type: 'image/svg+xml' }));
    try {
      image.src = url; await image.decode();
      return await picture(image, Math.round(w), Math.round(h), 'image/png', c => { c.fillStyle = colors.bg; c.fillRect(0, 0, w, h); c.drawImage(image, 0, 0, w, h); });
    } finally { URL.revokeObjectURL(url); }
  }
  async function openCloudFile(target, state = 'saved') {
    const file = await target.handle.getFile();
    // A copy that was locked here stays locked, whatever was put in its place.
    await readProject(file, (next, lock = target.lock) => { replaceProject(next, { handle: target.handle, seen: file.lastModified, state, time: clock(), lock });
      if (lock) { out.cloud.waiting = true; laterFile('cloud'); }
      redraw(); }, target.lock);
  }
  announce = () => {
    if (rehearsal) {
      connections.replaceChildren(); saving.replaceChildren(iconed(element('span', 'saved', 'Practice copy. Your own presentation is safe and comes back after the lesson.'), 'save'),
        button('Back to my presentation', () => { practice.end(); redraw(); }));
      return;
    }
    const parts = [iconed(element('span', 'saved', localSaved || 'Your work saves on this device as you go.'), 'save')];
    if (keeps === false && !out.cloud) parts.push(element('span', 'warn', 'This browser may clear it if the disk gets full. Install the app or keep a cloud copy.'));
    if (!cloudSupported()) parts.push(element('span', '', 'Cloud copy: use File, Save locked project and put the file in your Google Drive, OneDrive or Dropbox folder. Chrome and Edge can do this by themselves.'));
    else if (!out.cloud) parts.push(button('Keep a cloud copy', () => {
      const secret = newPassword(), locking = check('Lock it with a password, so that only people who know it can open it', on => { secret.boxes.hidden = !on; });
      locking.firstChild.checked = true;
      ask('Keep a cloud copy', 'Choose where', async () => {
        const lock = locking.firstChild.checked ? await secret.key() : undefined;
        const handle = await picking(() => showSaveFilePicker({ suggestedName: fileName('.open-knots.json'), types: kinds }));
        if (!handle) return false;
        connectOut('cloud', { handle, state: 'saved', waiting: true, lock });
        keepFile('cloud', true);
      }, text('Pick a place in your Google Drive, OneDrive or Dropbox folder. Each change is saved there by itself.', 'hint'), locking, secret.boxes);
    }), button('Open cloud copy', async () => {
      const picked = await picking(() => showOpenFilePicker({ types: kinds }));
      if (!picked) return;
      // Browsers allow this question only for a few seconds after a click, so it comes before ours.
      // Without the right to write, the backup still opens and "Resume cloud copy" asks again.
      const allowed = await picked[0].requestPermission({ mode: 'readwrite' }).catch(() => 'prompt');
      if (confirm(replacing)) await openCloudFile({ handle: picked[0] }, allowed === 'granted' ? 'saved' : 'ask');
    }), element('span', '', 'Pick your Google Drive, OneDrive or Dropbox folder.'));
    else {
      const { cloud } = out, { name } = cloud.handle;
      parts.push(element('span', '', { saved: cloud.waiting ? 'Cloud copy: saving to ' + name + '…' : (cloud.lock ? 'Locked cloud' : 'Cloud') + ' copy: saved to ' + name + (cloud.time ? ' at ' + cloud.time : ''),
        ask: 'Cloud copy is paused until you allow it again.', failed: 'Cloud copy could not be saved. It will try again.',
        conflict: name + ' was changed somewhere else. Your work here is safe on this device.' }[cloud.state]));
      if (cloud.state === 'ask') parts.push(button('Resume cloud copy', () => resume('cloud')));
      if (cloud.state === 'conflict') parts.push(button('Open the other version', () => confirm(replacing) && openCloudFile(cloud)), button('Keep mine', () => keepFile('cloud', true)));
      if (['saved', 'failed'].includes(cloud.state)) parts.push(button(cloud.lock ? 'Change password' : 'Lock cloud copy', () => {
        const secret = newPassword();
        ask(cloud.lock ? 'Change the password' : 'Lock the cloud copy', cloud.lock ? 'Change password' : 'Lock cloud copy', async () => {
          cloud.lock = await secret.key(); cloud.waiting = true;
          keepFile('cloud');
        }, text('Your cloud service may keep older versions of this file, ' + (cloud.lock ? 'which still open with the old password.' : 'which anyone with access can still read. Delete them there.'), 'callout'), secret.boxes);
      }));
      parts.push(button('Stop cloud copy', () => { connectOut('cloud', null); announce(); }));
    }
    for (const kind of ['xlsx', 'pptx']) if (out[kind] && out[kind].state !== 'saved') parts.push(element('span', 'warn', outNote(kind)), ...outButtons(kind));
    for (const t of project.tables) {
      const link = links[t.link], name = link?.handle.name;
      if (link?.state === 'changed') parts.push(element('span', 'warn', name + ' has new figures for ' + t.name + '.'), button('Update ' + t.name, () => pull(t.name)));
      if (link?.state === 'gone') parts.push(element('span', 'warn', name + ' cannot be found, so ' + t.name + ' keeps its last figures.'));
      if (link?.state === 'ask') parts.push(element('span', '', t.name + ' is connected to ' + name + '.'), button('Reconnect ' + t.name, async () => {
        if (await link.handle.requestPermission({ mode: 'read' }) === 'granted') { link.state = 'same'; await lookForChanges(); announce(); }
      }));
    }
    if (damaged.length) parts.push(element('span', 'warn', 'An earlier saved copy could not be opened. It was set aside, and new work is saved as usual.'),
      button('Download the earlier copy', () => damaged.forEach((copy, i) => download('earlier-copy' + (i ? '-' + (i + 1) : '') + '.open-knots.json', new Blob([written(copy)], { type: 'application/json' })))),
      button('Delete the earlier copy', async () => { if (confirm('Delete the earlier copy from this browser? This cannot be undone.')) { await writeKey('damaged', null); damaged = []; announce(); } }));
    keepPlace(() => { connections.replaceChildren(...connectionList()); saving.replaceChildren(...parts); });
  };
  const title = named(element('input', 'deck-title'), 'Presentation title');
  title.value = project.title; title.maxLength = 80; title.spellcheck = false;
  title.oninput = () => { edit({ title: title.value }, 'title'); changed(); };
  const openFile = pickFile('Open project', '.json,application/json', async file => {
    await readProject(file, next => { if (confirm(replacing)) { replaceProject(next); redraw(); } });
  });
  iconed(openFile.lastChild, 'folder-open');
  const openPowerPoint = pickFile('Open PowerPoint', '.pptx,application/vnd.openxmlformats-officedocument.presentationml.presentation', readDeck);
  iconed(openPowerPoint.lastChild, 'presentation');
  const steps = element('div', 'segmented', ...[['data', 'Data', 'sheet'], ['slides', 'Slides', 'presentation'], ['export', 'Share', 'share-2']].map(([key, label, name]) => {
    const b = iconed(action(label, () => { step = key; status(''); redraw(`[data-step=${key}]`); }), name);
    b.dataset.step = key;
    b.setAttribute('aria-pressed', String(step === key));
    return b;
  }));
  const top = element('div', 'builder-bar', element('h1', 'visually-hidden', 'Builder'),
    element('div', 'bar-start', menu('File', 'file-text',
      iconed(button('New presentation', () => { if (confirm(replacing)) { replaceProject(sampleProject()); redraw(); } }), 'file-plus-2'),
      openFile, openPowerPoint, iconed(button('Save project', saveFile), 'save'), iconed(button('Save locked project', saveLocked), 'save')), title), steps,
    element('div', 'bar-end', ...(how ? [how] : []), undo, redo, ...(project.tables.some(t => links[t.link]) ? [Object.assign(button('Present live', () => presentLive()), { title: 'The slides follow the connected file' })] : []), iconed(action('Present', () => present(), true), 'play')));

  const saveCopy = () => download(fileName('-before-' + new Date().toLocaleDateString('en-CA') + '.open-knots.json'), new Blob([saveProject(project)], { type: 'application/json' }));
  const ask = (...parts) => askOver({ element, action, toolbar }, ...parts);
  const keepBox = checked => { const box = check('Download a copy of the presentation as it is now', () => {}); box.firstChild.checked = checked; return { box, get on() { return box.firstChild.checked; } }; };

  function membershipForm(name) {
    const from = project.tables.find(t => t.name === name), old = from && membershipValues(from), keep = keepBox(false);
    const inputs = Object.entries(MEMBERSHIP).map(([key, line]) => {
      const input = element('input', 'action');
      input.inputMode = key === 'records' ? 'text' : 'numeric'; input.value = old?.[key] ?? '';
      return [key, input, field(line[1], input)];
    });
    const place = element('input', 'action');
    place.maxLength = 120; place.placeholder = 'Riverside Church, 4th quarter 2026';
    ask(old ? 'Edit membership figures' : 'Why did membership change?', old ? 'Update the slide' : 'Make the slide', () => {
      const values = {};
      for (const [key, input] of inputs) {
        const value = cellValue(input.value.replace('−', '-').replace(/^\s*\+/, ''));
        if (value !== null && typeof value !== 'number') throw new Error(MEMBERSHIP[key][0] + ': type a whole number.');
        if (value !== null) values[key] = value;
      }
      const made = membership(values), next = makeTable('Membership change', made.grid);
      if (old) {
        if (keep.on) saveCopy();
        let words = new Map();
        // Figures typed by hand in the table may not add up, which is what this form is here to repair.
        try { const before = membership(old); words = new Map([[before.headline, made.headline], [before.summary, made.summary]]); } catch { /* No sentence matches them. */ }
        const changed = replaceTable(project, name, next);
        edit({ ...changed, slides: changed.slides.map(s => ({ ...s, items: s.items.map(item => item.type === 'text' && words.has(item.text) ? { ...item, text: words.get(item.text) } : item) })) });
      } else {
        if (project.slides.length >= 200 || project.tables.length >= 50) throw new Error('This presentation is full.');
        next.name = uniqueName(next.name, project.tables.map(t => t.name), 'Table', 31);
        edit({ tables: [...project.tables, next], slides: project.slides.toSpliced(slideAt + 1, 0, { notes: '', items: membershipItems(next, made, place.value.trim()) }) });
        slideAt++; chosen = null;
      }
      redraw();
    }, text('Type totals only, never names. Leave a line empty when it is zero.', 'callout'),
    ...(old ? [] : [field('Church and period', place)]), element('div', 'pair', ...inputs.map(([, , label]) => label)), ...(old ? [keep.box] : []));
  }
  const membershipItems = (from, made, where) => [
    ...(where ? [textItem('Body', { text: where, y: .5, w: 11.9, h: .45, size: 20, color: 'accent' })] : []),
    textItem('Headline', { text: made.headline, y: .95, h: .8 }),
    dataItem('chart', from, { kind: 'bridge', title: 'What changed', y: 1.85, h: 4.3 }),
    textItem('Body', { text: made.summary, y: 6.35, w: 11.9, h: .75, size: 18 })];

  // The words that follow the figures, each with a tick, and the ones that a person has to write.
  function wordsList({ changes, left }) {
    const boxes = changes.filter(x => x.field !== 'mark').map(change => {
      const box = check('', () => {}); box.firstChild.checked = true;
      box.append(element('span', 'reworded', element('small', '', 'Slide ' + (change.slide + 1) + (change.field === 'notes' ? ', notes' : change.field === 'title' ? ', chart title' : '')), element('del', '', change.before), element('ins', '', change.after),
        ...(left.some(x => x.slide === change.slide && x.item === change.item && x.field === change.field) ? [element('small', 'part', 'Part of this text still needs you. See below.')] : [])));
      return [change, box];
    });
    const node = element('div', 'rewording',
      ...(boxes.length ? [element('h3', '', boxes.length === 1 ? '1 text follows the figures' : boxes.length + ' texts follow the figures'), element('div', 'rewords', ...boxes.map(x => x[1]))] : []),
      ...(left.length ? [element('h3', '', left.length === 1 ? '1 sentence needs you' : left.length + ' sentences need you'), element('ul', 'findings', ...left.slice(0, 30).map(x => element('li', 'finding look', element('span', '', element('strong', '', 'Slide ' + (x.slide + 1)), element('span', '', x.text), element('span', 'hint', x.why)))))] : []));
    return { node, get chosen() { return [...changes.filter(x => x.field === 'mark'), ...boxes.filter(([, box]) => box.firstChild.checked).map(([change]) => change)]; }, get skipped() { return boxes.filter(([, box]) => !box.firstChild.checked).map(([change]) => change); } };
  }
  function replaceForm(given = [], done = () => {}, instead) {
    const old = table(), paste = element('textarea', 'speaker'), keep = keepBox(true), found = element('div', 'found');
    let tables = given, at = 0, renamed = {}, left = [], list = null, changed = null, change = null;
    paste.rows = 4; paste.placeholder = 'Copy the new cells, with their column names, and paste them here.';
    const form = ask('Replace “' + old.name + '” with new figures', 'Replace figures', () => {
      const next = tables[at];
      if (!next) throw new Error('Paste the new cells or open a file first.');
      if (!next.rows.length) throw new Error('There are no rows under the column names.');
      const lost = lostColumns(project, old.name, next);
      if (lost.some(name => !renamed[name])) throw new Error('Choose the new column for ' + lost.filter(name => !renamed[name]).join(', ') + '.');
      if (keep.on) saveCopy();
      let made = replaceTable(project, old.name, next, renamed);
      if (list) made = withWords(made, list.chosen, [...left, ...list.skipped]);
      if (change?.firstChild.checked) made = withChange(made, old.name, changed, mainColumn(project, old.name));
      edit(made);
      done();
      pageAt = 0;
      const count = project.slides.filter(s => s.check).length;
      if (count) { step = 'slides'; slideAt = project.slides.findIndex(s => s.check); chosen = null; }
      redraw();
      status('New figures are in.' + (count ? ' Check the words on ' + count + (count === 1 ? ' slide.' : ' slides.') : ''));
    }, text('Charts, tables and the sentences that these figures prove are updated together. Your design stays.', 'callout'),
    ...(given.length ? [] : [field('Paste cells', paste), toolbar(pickFile('Open new CSV or Excel', '.csv,.tsv,.txt,.xlsx', async file => {
      try { tables = await readTables(file); paste.value = ''; at = 0; form.say(tables.notes ?? ''); } catch (error) { tables = []; form.say(error.message); }
      review();
    }))]), found, keep.box);
    if (instead) form.form.lastChild.append(action('Add as a new table', () => { form.form.closest('dialog').close(); instead(); }));
    paste.oninput = () => {
      try { tables = paste.value.trim() ? [figured(makeTable('New figures', parseDelimited(paste.value)))] : []; at = 0; form.say(''); } catch (error) { tables = []; form.say(error.message); }
      review();
    };
    review();
    function review() {
      const next = tables[at];
      renamed = {}; list = null; changed = null;
      if (!next) { found.replaceChildren(); return; }
      const lost = lostColumns(project, old.name, next), later = laterColumns(old, next), words = element('div', 'rewording'), slides = element('div');
      for (const name of lost) if (later[name]) renamed[name] = later[name];
      const compare = () => {
        list = null; changed = null; change = null; left = [];
        if (!next.rows.length || lost.some(name => !renamed[name])) { words.replaceChildren(); slides.replaceChildren(); return; }
        const result = followed(project, [[old.name, next, renamed]]), column = mainColumn(project, old.name);
        left = result.left; list = wordsList(result); words.replaceChildren(list.node);
        changed = column && whatChanged(old, next, column, renamed);
        const room = project.slides.length < 200 && (project.tables.length < 50 || project.tables.some(t => t.name === changed?.name));
        change = changed && room ? check('Add a slide that shows what changed in ' + column, () => {}) : null;
        if (change) change.firstChild.checked = true;
        slides.replaceChildren(...(change ? [change] : []));
      };
      const columns = [['', 'Choose…'], ...next.columns.map(name => [name, name])];
      found.replaceChildren(...(tables.length > 1 ? [select('Sheet', tables.map((t, i) => [String(i), t.name]), String(at), value => { at = Number(value); review(); })] : []),
        text(next.rows.length + (next.rows.length === 1 ? ' row' : ' rows') + ' found. The table now has ' + old.rows.length + '.', 'hint'),
        ...lost.map(name => select('“' + name + '” is now', columns, renamed[name] ?? '', value => { renamed[name] = value; compare(); })), words, slides);
      compare();
    }
  }
  // What the show may do with figures: take one that was typed there, or bring in a connected file that changed.
  // Nobody can press a button for each sentence in the middle of a talk. So the sentences follow at once. One that the rules are not sure of leaves
  // the screen of the show, because a room believes what it reads. The presenter is told, and in the Builder it stays for a person to look at.
  let doubts = [], began = null, stale = false; // The Builder behind the show is drawn again when the show closes, never during a movement.

  function takeLive(name, next, key) {
    // Back to the figures it began with: the first words come back too.
    if (began && began.tables.every((t, i) => t.name === project.tables[i]?.name && same(t, t.name === name ? next : project.tables[i])) && began.tables.length === project.tables.length) { doubts = []; edit({ ...replaceTable(project, name, next), slides: began.slides }, key); return; }
    const { project: made, changes, left } = followed(project, [[name, next]]);
    edit(withWords(made, changes, left), key);
    const text = (i, id) => { const s = project.slides[i], it = s?.items.find(x => x.id === id); return [s?.notes, it?.text, it?.title].join('\n'); };
    doubts = [...left.filter(x => x.field !== 'notes'), ...doubts].filter((x, i, all) => text(x.slide, x.item).includes(x.text) && all.findIndex(y => y.slide === x.slide && y.text === x.text) === i);
  }
  const onScreen = () => ({ ...finished(project), slides: finished(project).slides.map((s, i) => { const mine = doubts.filter(x => x.slide === i); return !mine.length ? s : { ...s, items: s.items.map(it => mine.filter(x => x.item === it.id).reduce((made, x) => ({ ...made, [x.field]: made[x.field].replace(x.text, '').trim() }), it)) }; }) });
  const LIVE = {
    doubts: i => doubts.filter(x => x.slide === i).map(x => x.text),
    lost: () => project.tables.some(t => links[t.link] && links[t.link].state !== 'same' && links[t.link].state !== 'changed'),
    linked: () => project.tables.some(t => links[t.link]),
    set(name, column, row, value) {
      if (!Number.isFinite(value)) throw new Error('Type a number.');
      const t = project.tables.find(x => x.name === name), at = t.columns.indexOf(column);
      takeLive(name, { ...t, rows: t.rows.map((r, i) => i === row ? r.with(at, value) : r) }, 'live' + name + row);
      stale = true; return onScreen();
    },
    async follow() {
      await lookForChanges();
      const news = project.tables.filter(t => links[t.link]?.state === 'changed').map(t => t.name), before = project.tables;
      for (const name of news) await pull(name, true);
      return project.tables === before ? null : onScreen();
    },
  };
  // Two ways to present. Once: nothing changes unless the presenter types it. Live: the slides follow a file.
  async function presentLive() {
    closeMenus();
    const mine = project.tables.filter(t => links[t.link]);
    if (mine.length) {
      for (const t of mine) if (links[t.link].state === 'ask' && await links[t.link].handle.requestPermission({ mode: 'read' }) === 'granted') links[t.link].state = 'same';
      await lookForChanges(); announce();
      return present(slideAt, { follow: true });
    }
    const used = project.tables.filter(t => project.slides.some(s => s.items.some(x => x.table === t.name)));
    if (!used.length) throw new Error('No slide shows figures from a table yet. Add a chart first.');
    const go = async (handle, tables, seen) => {
      const pairs = used.flatMap(t => { const next = tables.find(x => same(t, x)) ?? comesNext({ tables: [t] }, tables)?.next; return next ? [[t.name, next, newId(), same(t, next)]] : []; });
      if (!pairs.length) throw new Error('This file does not have the names and columns that your slides use. Choose another one, or let the app make the file.');
      for (const [, next, id, equal] of pairs) links[id] = { handle, sheet: next.name, only: tables.length === 1, seen: equal ? seen : 0, state: equal ? 'same' : 'changed' };
      edit({ tables: project.tables.map(t => { const pair = pairs.find(x => x[0] === t.name); return pair ? { ...t, link: pair[2] } : t; }) });
      storeLinks();
      for (const [name, , , equal] of pairs) if (!equal) await pull(name, true);
      // Setting up and going on stage are two moments. A browser also gives the whole screen only to a fresh press.
      redraw(); status('The slides now follow ' + handle.name + '. Press Present live when you are ready.');
      setTimeout(() => document.querySelector('[data-live-start]')?.focus());
    };
    const excel = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
    const typed = () => present(slideAt, { typing: true });
    if (!cloudSupported()) return ask('Present live', 'Type them during the show', typed, text('This browser cannot follow a file. Chrome and Edge on a computer can. Here you can type new figures while you present, and the slides move to them.'));
    const form = ask('Present live', 'Choose my Excel or CSV file', async () => {
      const picked = await picking(() => showOpenFilePicker({ types: [{ description: 'Excel or CSV', accept: { [excel]: ['.xlsx'], 'text/csv': ['.csv'] } }] }));
      if (!picked) throw new Error('No file was chosen.');
      for (const target of Object.values(out)) if (await target.handle.isSameEntry(picked[0])) throw new Error('Open Knots writes this file itself. Choose the file your figures come from.');
      const file = await picked[0].getFile(); await go(picked[0], await readTables(file), file.lastModified);
    }, text('While you speak, the slides follow a file on this computer. Change a figure there and save it. The chart moves, and the sentences follow.'),
    text('No file yet? The app can make one from the figures on your slides.', 'hint'));
    const close = () => form.form.closest('dialog').close();
    form.form.lastChild.append(action('Make the file for me', async () => { try {
      const handle = await picking(() => showSaveFilePicker({ suggestedName: fileName('-live.xlsx'), types: [{ description: 'Excel file', accept: { [excel]: ['.xlsx'] } }] }));
      if (!handle) return;
      const stream = await handle.createWritable(); await stream.write(await makeWorkbook({ ...project, tables: used, slides: [], media: {} })); await stream.close();
      const file = await handle.getFile(); await go(handle, await readTables(file), file.lastModified); close();
    } catch (error) { form.say(error.message); } }), action('Type them during the show', () => { close(); typed(); }), form.form.lastChild.children[1]);
  }
  function present(from = slideAt, more = {}) {
    closeMenus(); doubts = []; began = project;
    startShow({ project: finished(project), draw: s => drawSlide(s, true), from, live: LIVE, ...more, element, action, toolbar, status, closed: () => { if (stale) { stale = false; redraw(); } document.querySelector('.builder-bar .primary')?.focus(); } });
  }

  // The same places and columns again: the figures of the next period. A new table is one press away.
  function offerNext(tables) {
    const found = alone() ? null : comesNext(project, tables);
    if (!found) return false;
    tableAt = project.tables.findIndex(t => t.name === found.name);
    // A workbook may bring several tables. Each is offered in turn, and one that is new is added.
    const rest = tables.filter(t => t !== found.next && !project.tables.some(old => same(old, t)));
    replaceForm([found.next], () => { if (rest.length) setTimeout(() => { if (!offerNext(rest)) { addTables(rest); redraw(); } }); }, () => { addTables(tables); redraw(); status(told(tables)); });
    return true;
  }
  if (nextFigures) { const tables = nextFigures; nextFigures = null; queueMicrotask(() => offerNext(tables)); }
  function dataStep() {
    const paste = element('textarea', 'speaker');
    paste.rows = 4; paste.placeholder = 'Copy cells in Excel or Google Sheets, then paste them here.';
    const sources = card(element('h2', '', 'Add a table'),
      text('Use totals, never names. Files stay on this device.', 'callout'),
      field('Paste cells', paste),
      toolbar(button('Add pasted table', () => { const tables = [figured(makeTable('Pasted table', parseDelimited(paste.value)))]; addTables(tables); redraw(); status(told(tables)); }, true),
        pickFile('Open CSV or Excel', '.csv,.tsv,.txt,.xlsx', async file => {
          const tables = await readTables(file);
          if (offerNext(tables)) return;
          addTables(tables); redraw(); status(told(tables));
        }),
        ...(cloudSupported() ? [button('Connect a file', async () => {
          const picked = await picking(() => showOpenFilePicker({ types: [{ description: 'Excel or CSV', accept: { 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': ['.xlsx'], 'text/csv': ['.csv'] } }] }));
          if (!picked) return;
          const notes = await connectFile(picked[0]); redraw(); status(notes);
        })] : []),
        button('Use Studio figures', () => { addTables(figures()); redraw(); })),
      ...(cloudSupported() ? [text('A connected file stays yours. When you save it in Excel, or in Google Sheets as an Excel file in a synced folder, the new figures are offered here.', 'hint')] : []));
    if (!project.tables.length) return [element('div', 'builder builder-data', sources)];
    const t = table();
    const options = t.columns.map(name => [name, name]);
    const choice = (label, list, first) => { const node = select(label, list, first ?? list[0]?.[0], () => {}); return { node, get value() { return node.querySelector('select').value; } }; };
    const numeric = t.columns.find((_, i) => t.rows.some(row => typeof row[i] === 'number')) ?? t.columns[0];
    const sortBy = choice('Column', options), sortHow = choice('Order', [['up', 'A to Z, low to high'], ['down', 'Z to A, high to low']]);
    const filterBy = choice('Column', options), filterHow = choice('Rule', Object.entries(FILTERS)), filterTo = element('input', 'action');
    const groupBy = choice('One row for each', options), groupHow = choice('Show', Object.entries(TOTALS)), groupOf = choice('Of', options, numeric);
    const stack = choice('Column to keep', options);
    const tool = (title, hint, ...controls) => element('details', 'tool', element('summary', '', title), text(hint), ...controls);
    const tools = card(element('h2', '', 'Shape this table'),
      tool('Sort', 'Reorders this table.', sortBy.node, sortHow.node, button('Sort rows', () => { setTable(sortRows(table(), sortBy.value, sortHow.value === 'down')); redraw(); })),
      tool('Filter', 'Makes a new table with only the matching rows.', filterBy.node, filterHow.node, field('Value', filterTo),
        button('Keep matching rows', () => { addTables([{ ...filterRows(table(), filterBy.value, filterHow.value, filterTo.value), name: t.name + ' filtered' }]); redraw(); })),
      tool('Group and total', 'Makes a new table with one total for each group.', groupBy.node, groupHow.node, groupOf.node,
        button('Make totals', () => { const left = groupHow.value === 'count' ? 0 : notNumbers(table(), groupOf.value); addTables([{ ...groupRows(table(), groupBy.value, groupHow.value, groupOf.value), name: t.name + ' totals' }]); redraw();
          if (left) status(left + (left === 1 ? ' cell in “' : ' cells in “') + groupOf.value + '” ' + (left === 1 ? 'is not a number and was' : 'are not numbers and were') + ' left out of the totals. Type figures without words or signs, for example 1200.', true); })),
      tool('Columns into rows', 'Makes a new table with one figure per row. Power BI and pivot tables work best with this shape.', stack.node,
        button('Turn columns into rows', () => { addTables([{ ...columnsToRows(table(), stack.value), name: t.name + ' rows' }]); redraw(); })));

    const pages = Math.max(1, Math.ceil(t.rows.length / PAGE));
    pageAt = Math.min(pageAt, pages - 1);
    const grid = element('table', 'sheet'), header = element('tr');
    const swapColumns = change => { setTable({ ...table(), columns: change(table().columns), rows: table().rows.map(change) }); redraw(); };
    t.columns.forEach((name, i) => {
      const input = named(element('input'), 'Column ' + (i + 1) + ' name');
      input.value = name;
      input.onchange = attempt(() => {
        const next = uniqueName(input.value, table().columns.filter((_, j) => j !== i), 'Column ' + (i + 1));
        edit(renameColumn(project, table().name, name, next)); soon(redraw);
      });
      const left = named(action('←', () => swapColumns(list => move(list, i, i - 1))), 'Move ' + name + ' left'),
        right = named(action('→', () => swapColumns(list => move(list, i, i + 1))), 'Move ' + name + ' right'),
        gone = named(action('×', () => swapColumns(list => list.filter((_, j) => j !== i))), 'Delete column ' + name);
      left.disabled = i === 0; right.disabled = i === t.columns.length - 1; gone.disabled = t.columns.length === 1;
      const cell = element('th', '', input, element('span', 'mini', left, right, gone));
      cell.scope = 'col';
      header.append(cell);
    });
    header.append(element('th', '', 'Row'));
    grid.append(element('thead', '', header));
    const body = element('tbody'), follow = (row, way) => `[aria-label="Move row ${row} ${way}"]`;
    t.rows.slice(pageAt * PAGE, (pageAt + 1) * PAGE).forEach((row, k) => {
      const r = pageAt * PAGE + k, line = element('tr');
      row.forEach((value, i) => {
        const input = named(element('input', typeof value === 'number' ? 'right' : ''), t.columns[i] + ', row ' + (r + 1));
        input.value = value ?? ''; input.maxLength = MAX_CELL;
        input.onchange = () => {
          // 25% typed under a column of percentages is one more figure there.
          const typed = cellValue(t.columns[i].includes('%') ? input.value.replace(/^\s*(-?[\d.,]+)\s*%\s*$/, '$1') : input.value);
          setTable({ ...table(), rows: table().rows.map((old, j) => j === r ? old.with(i, typed) : old) });
          input.value = typed ?? '';
          input.className = typeof typed === 'number' ? 'right' : '';
          changed();
        };
        line.append(element('td', '', input));
      });
      const up = named(action('↑', () => { setTable({ ...table(), rows: move(table().rows, r, r - 1) }); redraw(r > 1 ? follow(r, 'up') : follow(r, 'down')); }), 'Move row ' + (r + 1) + ' up'),
        down = named(action('↓', () => { setTable({ ...table(), rows: move(table().rows, r, r + 1) }); redraw(follow(r + 2, r + 2 < t.rows.length ? 'down' : 'up')); }), 'Move row ' + (r + 1) + ' down'),
        gone = named(action('×', () => { setTable({ ...table(), rows: table().rows.filter((_, j) => j !== r) }); redraw(); }), 'Delete row ' + (r + 1));
      up.disabled = r === 0; down.disabled = r === t.rows.length - 1;
      line.append(element('td', 'mini', up, down, gone));
      body.append(line);
    });
    grid.append(body);
    const previous = action('Previous rows', () => { pageAt--; redraw(); }), next = action('Next rows', () => { pageAt++; redraw(); });
    previous.disabled = pageAt === 0; next.disabled = pageAt === pages - 1;
    const title = element('input', 'action');
    title.value = t.name; title.maxLength = 31;
    title.onchange = attempt(() => {
      const name = uniqueName(title.value, project.tables.filter(x => x !== table()).map(x => x.name), 'Table', 31);
      edit({ tables: project.tables.map((x, i) => i === tableAt ? { ...x, name } : x),
        slides: project.slides.map(s => ({ ...s, items: s.items.map(item => item.table === t.name ? { ...item, table: name } : item) })) });
      soon(redraw);
    });
    const addRow = button('Add row', () => { if (table().rows.length >= MAX_ROWS) throw new Error('This table is full.'); setTable({ ...table(), rows: [...table().rows, table().columns.map(() => null)] }); pageAt = Infinity; redraw(); });
    const addColumn = button('Add column', () => {
      if (table().columns.length >= MAX_COLUMNS) throw new Error('This table is full.');
      setTable({ ...table(), columns: [...table().columns, uniqueName('New column', table().columns, 'New column')], rows: table().rows.map(row => [...row, null]) }); redraw();
    });
    return [element('div', 'builder builder-data', element('div', 'builder-side', sources, tools), card(
      element('div', 'toolbar', select('Table', project.tables.map((x, i) => [String(i), x.name]), String(tableAt), value => { tableAt = Number(value); pageAt = 0; redraw(); }), field('Table name', title)),
      ...(links[t.link] ? [element('p', 'connection', element('span', '', 'Connected to ' + links[t.link].handle.name + '. Changes you make here are not written to it.'),
        button('Disconnect file', () => { delete links[t.link]; storeLinks(); redraw(); }))] : []),
      element('div', 'table-wrap', grid),
      toolbar(iconed(button('Copy table', () => { const { html, text: plain } = toClipboard(table());
        return copy({ 'text/html': new Blob([html], { type: 'text/html' }), 'text/plain': new Blob([plain], { type: 'text/plain' }) }, 'Table'); }), 'copy'), iconed(button('Make slides from this table', () => {
          const made = deckFrom(project, table());
          if (!made.length) throw new Error('This table has no figures to draw yet.');
          if (project.slides.length + made.length > 200) throw new Error('A presentation can have up to 200 slides.');
          // The sample is replaced. Slides that someone worked on stay, and the new ones follow them.
          const at = untouched() ? 0 : project.slides.length;
          edit({ slides: [...project.slides.slice(0, at), ...made], ...(!at && { title: table().name }) });
          step = 'slides'; slideAt = at; chosen = null; redraw();
          status(made.length + ' slides made from ' + table().name + '. Undo takes them back.');
        }, true), 'presentation'), iconed(action('Replace with new figures', () => replaceForm()), 'sheet'), ...(membershipValues(t) ? [action('Edit membership figures', () => membershipForm(table().name))] : []), addRow, addColumn, action('Delete table', () => { edit({ tables: project.tables.filter((_, i) => i !== tableAt) }); tableAt = 0; redraw(); }),
        ...(pages > 1 ? [previous, text('Rows ' + (pageAt * PAGE + 1) + ' to ' + Math.min(t.rows.length, (pageAt + 1) * PAGE) + ' of ' + t.rows.length, 'hint'), next] : []))))];
  }

  // When Builder opens, the small slides are drawn one in each frame, so that the page never waits for all of them.
  let opening = true;
  function slidesStep() {
    const first = opening; opening = false;
    const stage = element('div', 'stage'), film = element('div', 'slides-strip'), panel = element('aside', 'builder-panel');
    const quick = element('div', 'quick');
    panel.setAttribute('aria-label', 'Properties'); stage.tabIndex = -1;
    quick.setAttribute('role', 'toolbar'); quick.setAttribute('aria-label', 'Tools for what you chose');
    const small = () => matchMedia('(max-width:760px)').matches;
    const showSheet = open => { sheet = open; panel.classList.toggle('open', open); quick.hidden = open || !item(); if (open && matchMedia('(max-width:1080px)').matches) stage.scrollIntoView({ block: 'start' }); };
    const item = () => slide().items.find(x => x.id === chosen);
    const said = element('ul', 'findings'); said.setAttribute('aria-label', 'What to check on this slide');
    let waitToSay = 0;
    const tell = () => { said.replaceChildren(...checked().filter(x => x.slide === slideAt && x.level !== 'better').slice(0, 2).map(x => findingRow(x, redraw, true))); said.hidden = !said.childElementCount;
      const wrong = new Set(checked().filter(x => x.level === 'wrong').map(x => x.slide));
      [...film.children].forEach((b, i) => b.classList.toggle('to-check', Boolean(project.slides[i]?.check) || wrong.has(i))); };
    const thumb = i => { const shot = element('span', 'thumb', drawSlideAt(i)); shot.setAttribute('aria-hidden', 'true'); shot.inert = true; return shot; };
    function paint() {
      const focused = stage.contains(document.activeElement);
      const drawn = drawSlideAt(slideAt), waits = clicks(project, slide());
      for (const node of drawn.children) {
        const it = slide().items.find(x => x.id === node.dataset.id);
        node.tabIndex = 0; node.setAttribute('role', 'button');
        node.setAttribute('aria-label', it.type + ': ' + describe(project, it).slice(0, 200));
        node.setAttribute('aria-pressed', String(it.id === chosen));
        if (isSample(it)) node.classList.add('sample');
        if (it.id === chosen) node.append(element('i', 'grip'));
        // The number of the click that brings it on, as other presentation programs show it.
        const turn = waits.findIndex(c => c.id === it.id) + 1;
        if (turn) { const badge = element('i', 'click-badge', String(turn)); badge.setAttribute('aria-hidden', 'true'); node.append(badge); node.setAttribute('aria-label', node.getAttribute('aria-label') + ', comes on click ' + turn); }
      }
      stage.replaceChildren(drawn);
      film.children[slideAt]?.querySelector('.thumb').replaceWith(thumb(slideAt));
      if (focused) stage.querySelector('[aria-pressed=true]')?.focus({ preventScroll: true });
      changed(); follow();
      // Not while somebody types or drags.
      clearTimeout(waitToSay); waitToSay = setTimeout(() => { if (stage.isConnected && !stage.querySelector('.writing') && !pressed) tell(); }, 700);
    }
    // The tools stand above or below what is chosen, where they cover the fewest other words and figures. On a phone they stay at the foot of the screen.
    function follow() {
      const it = item();
      if (!it || !quick.offsetWidth) return;
      const scale = stage.clientWidth / WIDTH, high = quick.offsetHeight, left = limit((it.x + it.w / 2) * scale - quick.offsetWidth / 2, 0, Math.max(0, stage.clientWidth - quick.offsetWidth));
      const covers = top => slide().items.filter(x => x !== it && x.type !== 'art' && x.y * scale < top + high && (x.y + x.h) * scale > top && x.x * scale < left + quick.offsetWidth && (x.x + x.w) * scale > left).length;
      const spots = [it.y * scale - high - 12, (it.y + it.h) * scale + 14].filter(top => top > -high && top < stage.clientHeight + 16);
      quick.style.top = (spots.sort((a, b) => covers(a) - covers(b))[0] ?? 8) + 'px';
      quick.style.left = left + 'px';
    }
    const choose = id => { if (chosen !== id) { chosen = id; lastEdit = null; inspect(); } paint(); };
    const refresh = () => { paint(); keepPlace(inspect); follow(); };
    const ratio = it => it.type === 'image' || it.type === 'video' ? it.h / it.w : 0;
    const limit = (v, low, high) => Math.min(high, Math.max(low, v));
    const placed = (it, x, y) => ({ x: limit(x, .3 - it.w, WIDTH - .3), y: limit(y, .3 - it.h, HEIGHT - .3) });
    // Edges and centres settle on the slide's margins and centre lines when they come close.
    const snap = (at, size, full) => {
      const found = [[.7, .7], [full / 2 - size / 2, full / 2], [full - .7 - size, full - .7], [0, 0], [full - size, 0]].find(([to]) => Math.abs(at - to) < .1);
      return found ? { at: found[0], line: found[1] } : { at, line: 0 };
    };
    function guides(x, y) {
      stage.querySelectorAll('.guide').forEach(node => node.remove());
      const draw = (kind, side, at, full) => { const line = element('i', 'guide ' + kind); line.style[side] = at / full * 100 + '%'; stage.firstChild.append(line); };
      if (x) draw('down', 'left', x, WIDTH);
      if (y) draw('across', 'top', y, HEIGHT);
    }
    const sized = (it, w, h) => { const wide = limit(w, .4, ratio(it) ? Math.min(WIDTH, HEIGHT / ratio(it)) * 1.5 : WIDTH * 1.5); return { w: wide, h: ratio(it) ? wide * ratio(it) : limit(h, .3, HEIGHT * 1.5) }; };
    // Words are typed where they stand. A phone uses the larger box in the properties, because a slide that small cannot be read while typing.
    function write() {
      const it = item(), node = stage.querySelector('[aria-pressed=true]');
      const before = it?.text;
      if (it?.type !== 'text' || !node) return;
      if (small()) { showSheet(true); panel.querySelector('textarea').focus(); return; }
      const box = named(element('textarea', 'writing'), 'Words on the slide'), grow = () => { box.style.height = 'auto'; box.style.height = box.scrollHeight + 'px'; };
      box.value = it.text; box.maxLength = 5000; box.rows = 1;
      node.replaceChildren(box);
      for (const name of ['role', 'tabindex', 'aria-pressed', 'aria-label']) node.removeAttribute(name);
      quick.hidden = true;
      box.oninput = () => { setItem(it.id, { text: box.value }, 'text' + it.id); const words = panel.querySelector('textarea'); if (words) words.value = box.value; grow(); changed(); };
      let done = false;
      const finish = back => {
        if (done) return;
        done = true;
        const now = item();
        if (now?.id === it.id) {
          if (!now.text.trim()) { remove(); return; }
          // Room is measured from the box as it was, so words that grew do not hide what they now cover.
          fitWords(now, now.text === before ? {} : { size: sizeFor(slide().items, now) }, 'text' + it.id);
          quick.hidden = sheet;
        }
        paint();
        if (back) stage.querySelector('[aria-pressed=true]')?.focus({ preventScroll: true });
      };
      box.onblur = () => finish(false);
      box.onkeydown = event => { event.stopPropagation(); if (event.key === 'Escape') { event.preventDefault(); finish(true); } };
      box.focus({ preventScroll: true }); grow();
      if (Object.values(TEXT_STYLES).some(style => style.text === it.text)) box.select();
    }
    // A text box grows with its words, so what stands under it is easy to choose.
    const fitWords = (it, next, key) => { const now = { ...it, ...next }, high = tall(now.text, now.size, now.w, now.bold); setItem(it.id, { ...next, h: Number.isFinite(high) ? Math.max(now.h, high) : now.h }, key); };
    stage.onpointerdown = event => {
      if (event.target.matches('.writing')) return;
      if (sketch && event.target.closest('.road-pad')) return sketch(event);
      if (sketch) { sketch = null; paint(); }
      const node = event.target.closest('.piece');
      if (!node) { chosen = null; inspect(); paint(); return; }
      event.preventDefault();
      const grip = event.target.className === 'grip', start = slide().items.find(x => x.id === node.dataset.id), again = chosen === start.id, row = again && event.target.dataset.row;
      // Something that covers the whole slide is a background, and a slip of the hand must not move it.
      const still = !grip && start.x <= 0 && start.y <= 0 && start.x + start.w > WIDTH - .01 && start.y + start.h > HEIGHT - .01, slack = event.pointerType === 'mouse' ? 4 : 8;
      choose(start.id);
      stage.querySelector('[aria-pressed=true]').focus({ preventScroll: true });
      stage.setPointerCapture(event.pointerId);
      const scale = WIDTH / stage.clientWidth, key = 'drag' + event.timeStamp;
      stage.onpointermove = moveEvent => {
        const dx = (moveEvent.clientX - event.clientX) * scale, dy = (moveEvent.clientY - event.clientY) * scale;
        if (still || (lastEdit !== key && Math.hypot(moveEvent.clientX - event.clientX, moveEvent.clientY - event.clientY) < slack)) return;
        quick.hidden = true;
        if (grip) setItem(start.id, sized(start, start.w + dx, start.h + dy), key);
        else {
          const x = snap(start.x + dx, start.w, WIDTH), y = snap(start.y + dy, start.h, HEIGHT);
          setItem(start.id, placed(start, x.at, y.at), key);
          guides(x.line, y.line);
        }
        place(stage.querySelector('[aria-pressed=true]'), item());
      };
      stage.onpointerup = stage.onpointercancel = end => {
        stage.onpointermove = stage.onpointerup = stage.onpointercancel = null;
        if (lastEdit === key) { inspect(); paint(); }
        else if (end.type === 'pointerup' && again && !grip) {
          // A second tap opens the words, or brings one bar forward.
          if (start.type === 'text') write();
          else if (row && markable(chartData(project, start))) highlight(chartData(project, start).labels[row]);
        }
      };
    };
    const highlight = label => { setItem(chosen, { mark: item().mark === label ? undefined : label }, 'mark' + chosen); refresh(); };
    stage.addEventListener('focusin', event => { const node = event.target.closest('.piece'); if (node && node.dataset.id !== chosen) choose(node.dataset.id); });
    stage.onkeydown = event => {
      const it = item(), step = { ArrowLeft: [-.1, 0], ArrowRight: [.1, 0], ArrowUp: [0, -.1], ArrowDown: [0, .1] }[event.key];
      if (!it) return;
      if (event.key === 'Enter' && it.type === 'text') { event.preventDefault(); write(); return; }
      if (step) {
        event.preventDefault();
        setItem(it.id, event.shiftKey ? sized(it, it.w + step[0] + (ratio(it) ? step[1] : 0), it.h + step[1]) : placed(it, it.x + step[0], it.y + step[1]), 'keys' + it.id);
        paint();
      } else if (event.key === 'Delete' || event.key === 'Backspace') { event.preventDefault(); remove(); }
    };
    const remove = () => { setSlide({ items: slide().items.filter(x => x.id !== chosen) }); chosen = null; inspect(); paint(); stage.focus({ preventScroll: true }); };
    const add = (next, media) => {
      if (slide().items.length >= MAX_ITEMS) throw new Error('A slide can hold up to ' + MAX_ITEMS + ' things. Use another slide.');
      edit({ ...(media && { media: { ...project.media, ...media } }), slides: project.slides.with(slideAt, { ...slide(), items: [...slide().items, next] }) });
      chosen = next.id; typeNow = next.type === 'text' && !sheet; redraw('.stage [aria-pressed=true]');
    };
    // A chart, table or picture never lands on the words. When the slide has no room for it, it gets a slide of its own.
    const addInRoom = (it, media, what) => {
      const place = slide().items.length < MAX_ITEMS && openPlace(slide().items, it);
      if (place) return add(place, media);
      if (project.slides.length >= 200) throw new Error('A presentation can have up to 200 slides.');
      edit({ ...(media && { media: { ...project.media, ...media } }), slides: project.slides.toSpliced(slideAt + 1, 0, { notes: '', items: [it] }) });
      slideAt++; chosen = it.id; redraw('.stage [aria-pressed=true]');
      status('That slide had no room left, so the ' + what + ' is on a new slide after it. Undo takes it away.');
    };
    const roomFor = media => { if ([media, ...inUse()].reduce((sum, m) => sum + m.data.length * .75, 0) > MAX_MEDIA) throw new Error('Pictures and videos in one project can add up to 120 MB.'); };
    function addMedia(media, type) {
      roomFor(media);
      const id = newId(), fit = Math.min(8 / media.w, 5 / media.h), w = media.w * fit, h = media.h * fit;
      addInRoom({ id: newId(), type, media: id, alt: '', x: (WIDTH - w) / 2, y: (HEIGHT - h) / 2, w, h }, { [id]: media }, type === 'video' ? 'video' : 'picture');
    }
    const again = it => add({ ...it, id: newId(), x: it.x + .3, y: it.y + .3 }), twice = () => again(item());
    const needTable = type => { if (!project.tables.length) throw new Error('Add a table in Data first.'); addInRoom(dataItem(type, table()), null, type); };

    // One control bound to one property. Typing redraws the slide and leaves the panel alone.
    function inspect() {
      const it = item();
      panel.replaceChildren();
      if (!it) {
        const look = project.look ?? SIGNATURES[0], sample = kind => { const chip = element('span', 'chip', drawnSvg(artItem(kind, { x: 0, y: 0, w: 4.4, h: 1.5 }), project)); chip.style.background = palette(project.theme).bg; return chip; },
          inks = theme => { const colors = palette(theme), chip = element('span', 'chip inked', element('b', '', 'Aa'), ...['accent', 'second'].map(key => { const dot = element('i'); dot.style.background = colors[key]; return dot; })); chip.style.background = colors.bg; chip.style.color = colors.ink; chip.setAttribute('aria-hidden', 'true'); return chip; };
        const swatches = element('div', 'swatches', ...Object.keys(LOOKS).map(name => {
          const b = action(name, () => { edit({ theme: name }); redraw('.swatches [aria-pressed=true]'); });
          b.prepend(inks(name));
          b.setAttribute('aria-pressed', String(project.theme === name));
          return b;
        }));
        // One drawing runs through the whole presentation, so changing it here changes it on every slide.
        const drawings = element('div', 'swatches drawings', ...SIGNATURES.map(kind => {
          const b = action(ARTS[kind], () => { edit({ look: kind, slides: project.slides.map(s => ({ ...s, items: s.items.map(x => x.type === 'art' && x.kind === look ? { ...x, kind } : x) })) }); redraw('.drawings [aria-pressed=true]'); });
          b.prepend(sample(kind));
          b.setAttribute('aria-pressed', String(look === kind));
          return b;
        }));
        panel.append(element('section', 'panel-body', element('div', 'panel-head', element('h2', '', 'Design'), closing()), element('div', 'field', 'Colors', swatches), element('div', 'field', 'Drawing', drawings),
          select('Movement in the show', [['', 'Smooth'], ['still', 'None']], project.motion ?? '', value => edit({ motion: value || undefined })),
          element('div', 'tips', element('strong', '', 'Editing'), element('ul', '', element('li', '', 'Click anything on the slide and its tools appear beside it. Click words again to type.'),
            element('li', '', 'Drag to move. Pull the corner to resize. Click a bar twice to highlight it.'), element('li', '', 'Ctrl+C, Ctrl+V and Ctrl+D copy. Ctrl+M adds a slide. On a Mac, use Command.'), element('li', '', 'Arrow keys move, Shift and arrow keys resize, Enter types, Delete removes.')))));
        showSheet(sheet); quick.replaceChildren();
        return;
      }
      const bind = (key, value) => { setItem(it.id, { [key]: value }, key + it.id); paint(); };
      const typed = (label, key, area) => {
        const input = element(area ? 'textarea' : 'input', area ? 'speaker' : 'action');
        if (area) input.rows = 3;
        input.maxLength = area ? 5000 : key === 'title' ? 200 : 500; input.value = item()[key];
        input.oninput = () => bind(key, input.value);
        return field(label, input);
      };
      const segment = (key, options) => {
        const row = element('div', 'segmented', ...options.map(([value, title, name]) => {
          const b = iconButton(name, title, () => { bind(key, value ?? !item()[key]); mark(); });
          return b;
        }));
        const mark = () => options.forEach(([value], i) => row.children[i].setAttribute('aria-pressed', String(value === undefined ? item()[key] : item()[key] === value)));
        mark();
        return row;
      };
      const pickOne = (label, key, options) => select(label, options, it[key], value => bind(key, value));
      const colorsFor = key => {
        const colors = palette(project.theme), row = element('div', 'inks', ...Object.entries(COLORS).map(([name, label]) => {
          const b = named(action('', () => { bind(key, name); keepPlace(inspect); }), label + ' color');
          b.style.background = colors[name]; b.title = label;
          b.setAttribute('aria-pressed', String(it[key] === name));
          return b;
        }));
        return row;
      };
      const controls = [];
      if (it.type === 'text') {
        const size = element('input', 'action');
        size.type = 'number'; size.min = 8; size.max = 200; size.value = it.size;
        size.oninput = () => { if (size.value >= 8 && size.value <= 200) bind('size', Number(size.value)); };
        const inks = colorsFor('color');
        controls.push(typed('Words', 'text', true),
          element('div', 'pair', pickOne('Font', 'font', FONTS.map(f => [f, f])), field('Size', size)),
          element('div', 'row', segment('bold', [[undefined, 'Bold', 'bold']]), segment('italic', [[undefined, 'Italic', 'italic']]),
            segment('align', [['left', 'Align left', 'align-left'], ['center', 'Align center', 'align-center'], ['right', 'Align right', 'align-right']])),
          element('div', 'field', 'Color', inks), pickOne('Effect', 'effect', Object.entries(EFFECTS)));
      } else if (it.type === 'chart' || it.type === 'table') {
        controls.push(select('Table', project.tables.map(t => [t.name, t.name]), it.table, name => {
          const { table: next, label, values } = dataItem(it.type, project.tables.find(t => t.name === name));
          setItem(it.id, { table: next, ...(it.type === 'chart' && { label, values }) }); inspect(); paint();
        }));
        const source = project.tables.find(t => t.name === it.table);
        if (it.type === 'chart' && membershipValues(source)) controls.unshift(action('Edit membership figures', () => membershipForm(source.name), true));
        if (it.type === 'chart' && source) {
          const boxes = source.columns.filter((_, i) => source.rows.some(row => typeof row[i] === 'number')).map(name => {
            const box = check(name, checked => {
              const now = item().values.filter(v => source.columns.includes(v)), values = checked ? [...now, name] : now.filter(v => v !== name);
              if (values.length > MAX_SERIES) { box.firstChild.checked = false; return status('A chart stays readable with up to three columns. Add a second chart for more.', true); }
              bind('values', source.columns.filter(c => values.includes(c))); keepPlace(inspect);
            });
            box.firstChild.checked = it.values.includes(name);
            return box;
          });
          const seen = chartData(project, it);
          controls.push(select('Chart', Object.entries(CHARTS), it.kind, value => { setItem(it.id, asKind(it, value)); keepPlace(inspect); }), ...(markable(seen) ? [select('Highlight', [['', 'Nothing'], ...marks(seen)], it.mark ?? '', value => { bind('mark', value || undefined); keepPlace(inspect); })] : []), pickOne('Labels', 'label', source.columns.map(c => [c, c])),
            element('fieldset', '', element('legend', '', 'Figures'), ...boxes), typed('Chart title', 'title'), ...(it.kind === 'road' ? roadControls(it, bind, source) : []), ...(it.kind === 'depth' ? depthControls(it) : []),
            iconed(button('Copy chart as a picture', () => { if (!chartData(project, item())) throw new Error('Choose a table and columns first.'); return copy({ 'image/png': chartPicture(item()) }, 'Chart'); }), 'copy'));
        }
      } else if (it.type === 'art') {
        controls.push(select('Drawing', Object.entries(ARTS), it.kind, value => { bind('kind', value); keepPlace(inspect); }), element('div', 'field', 'Color', colorsFor('color')));
        if (it.kind !== 'block') controls.push(element('div', 'field', 'Color behind it', colorsFor('ground')));
      } else {
        controls.push(typed('Description for people who cannot see it', 'alt'));
        if (it.type === 'video') controls.push(text(it.captions ? 'Captions are on when you present.' : 'Add captions for people who cannot hear the video.', 'hint'),
          it.captions ? button('Remove captions', () => { bind('captions', undefined); inspect(); })
            : pickFile('Add captions', '.vtt,.srt', async file => { bind('captions', readCaptions(await utf8(file, 'This is not a caption file, or it was not saved as UTF-8 text.'))); inspect(); }),
          text('PowerPoint does not receive them. Add the same file there with Insert Captions.', 'hint'));
        if (it.type === 'image') controls.push(button('Fill the slide', async () => {
          const media = project.media[it.media];
          const image = await createImageBitmap(await (async () => new Blob([Uint8Array.from(atob(media.data), c => c.charCodeAt(0))], { type: media.type }))());
          const w = Math.min(image.width, image.height * WIDTH / HEIGHT), h = w * HEIGHT / WIDTH, type = media.type === 'image/jpeg' ? 'image/jpeg' : 'image/png';
          const out = Math.min(1920, Math.round(w)), high = Math.round(out * HEIGHT / WIDTH);
          const blob = await picture(image, out, high, type, c => c.drawImage(image, (image.width - w) / 2, (image.height - h) / 2, w, h, 0, 0, out, high));
          const data = await toBase64(blob), now = slide().items.find(x => x.id === it.id);
          if (!now) return;
          const id = newId(), next = { ...now, media: id, x: 0, y: 0, w: WIDTH, h: HEIGHT };
          edit({ media: { ...project.media, [id]: { name: media.name, type, data, w: out, h: high } },
            slides: project.slides.map((s, i) => i === slideAt ? { ...s, items: [next, ...s.items.filter(x => x.id !== it.id)] } : s) });
          paint(); keepPlace(inspect);
        }));
      }
      const at = () => slide().items.findIndex(x => x.id === it.id), shift = to => { setSlide({ items: move(slide().items, at(), to) }); paint(); };
      // Numbers give a way to place things without dragging.
      const measure = (label, key) => {
        const input = element('input', 'action');
        input.type = 'number'; input.step = .1; input.value = Math.round(it[key] * 100) / 100;
        input.onchange = () => {
          const value = Number(input.value), now = item();
          if (input.value !== '') setItem(it.id, key === 'x' ? placed(now, value, now.y) : key === 'y' ? placed(now, now.x, value) :
            key === 'w' ? sized(now, value, now.h) : sized(now, ratio(now) ? value / ratio(now) : now.w, value), key + it.id);
          soon(() => { paint(); keepPlace(inspect); });
        };
        return field(label, input);
      };
      panel.append(element('section', 'panel-body', element('div', 'panel-head', element('h2', '', { text: 'Text', chart: 'Chart', table: 'Data table', image: 'Picture', video: 'Video', art: 'Drawing' }[it.type]),
        element('span', 'icons', iconButton('bring-to-front', 'Bring to front', () => shift(slide().items.length - 1)), iconButton('send-to-back', 'Send to back', () => shift(0)),
          iconButton('copy', 'Duplicate', twice), iconButton('trash-2', 'Delete', remove), closing())), ...controls,
        element('details', 'tool', element('summary', '', 'Position and size'), element('div', 'pair', measure('Left (in)', 'x'), measure('Top (in)', 'y')),
          element('div', 'pair', measure('Width (in)', 'w'), measure('Height (in)', 'h')))));
      quickTools(it, bind, colorsFor);
    }

    // The side from which the slide shows it. In the show, people can turn it.
    function depthControls(it) {
      const slide = (label, key, min, max) => field(label, Object.assign(element('input'), { type: 'range', min, max, value: angles(it.turn, it.tilt)[key], oninput: event => { const now = item(); setItem(now.id, { ...angles(now.turn, now.tilt), [key]: Number(event.target.value) }); paint(); } }));
      return [element('h3', '', 'View'), toolbar(button('3D shape', () => { setItem(it.id, SHAPE); refresh(); }), button('2D figures', () => { setItem(it.id, flat(it.values.length)); refresh(); })), slide('Turn', 'turn', -70, 70), slide('Tilt', 'tilt', 0, 90),
        text('3D shows the shape. 2D shows the exact figures. In the show, drag the picture to turn it.', 'hint')];
    }
    // What moves, along which road, and where the road ends.
    function roadControls(it, bind, source) {
      const { column, goals } = chartData(project, it) ? goalOf(chartData(project, it), it) : { goals: [] };
      const full = field('The road ends at', Object.assign(element('input', 'action'), { type: 'number', min: 0, step: 'any', value: it.full ?? '', placeholder: String(goals[0] ?? ''), oninput: event => bind('full', Number(event.target.value) > 0 ? Number(event.target.value) : undefined) }));
      return [element('h3', '', 'What moves'), select('Thing', [...Object.entries(THINGS), ...(it.media ? [['own', 'Your picture']] : [])], it.media ? 'own' : it.thing ?? 'walker', value => { if (value !== 'own') { setItem(it.id, { thing: value, media: undefined }); refresh(); } }),
        pickFile('Use your own picture', 'image/png,image/jpeg,image/gif,image/webp', async file => { const media = await readImage(file), id = newId(); roomFor(media); if (item()?.id !== it.id) return; edit({ media: { ...project.media, [id]: media } }); setItem(it.id, { media: id }); refresh(); }),
        select('Road', [...Object.entries(ROADS), ...(it.road && !ROADS[it.road] ? [['own', 'The road you drew']] : [])], it.road && !ROADS[it.road] ? 'own' : it.road ?? 'lanes', value => { if (value !== 'own') { bind('road', value); keepPlace(inspect); } }),
        button('Draw the road with your finger', drawRoad),
        select('Goal', [['', 'The same for all'], ...source.columns.filter((c, i) => !it.values.includes(c) && source.rows.some(row => typeof row[i] === 'number')).map(c => [c, 'Column: ' + c])], column ?? '', value => { bind('goal', value); keepPlace(inspect); }), ...(column ? [] : [full]),
        text('Show each one with its own goal. It is about walking together, not about who wins.', 'hint')];
    }
    let sketch = null; // Set while someone draws a road on the slide.
    function drawRoad() {
      const it = item(), node = stage.querySelector('[aria-pressed=true]');
      if (it?.kind !== 'road' || !node) return;
      if (small()) showSheet(false);
      quick.hidden = true;
      const pad = element('div', 'road-pad', element('span', '', 'Press at the start, draw to the goal and let go. Esc keeps the old road.')), line = svgNode('polyline', { fill: 'none', stroke: palette(project.theme).accent, 'stroke-width': 1.2 }), svg = svgNode('svg', { viewBox: '0 0 100 100', preserveAspectRatio: 'none' });
      svg.append(line); pad.append(svg); node.append(pad); node.scrollIntoView({ block: 'nearest' });
      const stop = () => { document.removeEventListener('keydown', keys, true); sketch = null; refresh(); stage.querySelector('[aria-pressed=true]')?.focus({ preventScroll: true }); };
      const keys = event => { if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); stop(); } };
      document.addEventListener('keydown', keys, true);
      sketch = event => {
        event.preventDefault(); stage.setPointerCapture(event.pointerId);
        const box = pad.getBoundingClientRect(), room = roadFrame(it.w, it.h).box, points = [], seen = [], put = e => { const x = (e.clientX - box.left) / box.width, y = (e.clientY - box.top) / box.height; points.push([(x * it.w - room.x) / room.w * 100, (y * it.h - room.y) / room.h * 100].map(v => limit(v, 0, 100))); seen.push([x * 100, y * 100]); line.setAttribute('points', seen.join(' ')); };
        put(event); stage.onpointermove = put;
        stage.onpointerup = stage.onpointercancel = end => {
          stage.onpointermove = stage.onpointerup = stage.onpointercancel = null;
          const road = end.type === 'pointerup' && drawnRoad(points);
          if (road && item()?.id === it.id) setItem(it.id, { road }); else status('That line was too short for a road. The old one stays.', true);
          stop();
          if (road) preview(project, stage.querySelector('[aria-pressed=true]'), '');
        };
      };
    }

    const closing = () => { const b = iconButton('x', 'Close', () => { showSheet(false); (stage.querySelector('[aria-pressed=true]') ?? stage).focus({ preventScroll: true }); follow(); }); b.classList.add('close'); return b; };
    const markable = data => data && !data.bridge && data.series.length === 1 && item().kind !== 'line' && data.labels.length > 1;
    const marks = data => [...new Set(data.labels)].filter(Boolean).map(x => [x, x]);
    const SIZES = [8, 10, 12, 14, 16, 18, 20, 22, 24, 28, 32, 36, 40, 44, 50, 60, 72, 88, 100, 120, 150, 175, 200];
    // The few things people do most with what they chose. Everything else stays in the properties.
    function quickTools(it, bind, colorsFor) {
      const tool = (name, label, task) => iconed(button(label, task), name), edge = it.type === 'art' ? 0 : .7;
      const scaled = by => () => { const now = item(), next = sized(now, now.w * by, now.h * by); setItem(now.id, { ...next, ...placed({ ...now, ...next }, now.x + (now.w - next.w) / 2, now.y + (now.h - next.h) / 2) }, 'scale' + now.id); refresh(); };
      const spots = ['Top', 'Middle', 'Bottom'].flatMap((row, r) => ['left', 'center', 'right'].map((column, c) => {
        const at = (size, full, n) => [edge, (full - size) / 2, full - edge - size][n], label = row + ' ' + column;
        const b = named(action('', () => { const now = item(); setItem(now.id, { x: at(now.w, WIDTH, c), y: at(now.h, HEIGHT, r) }); refresh(); }), label);
        b.title = label; b.append(element('i'));
        return b;
      }));
      const place = menu('Place', 'move', element('div', 'spots', ...spots), ...(it.type === 'text' ? [] : [tool('scaling', 'Bigger', scaled(1.12)), tool('scaling', 'Smaller', scaled(1 / 1.12))]));
      const more = tool('sliders-horizontal', 'More', () => { showSheet(true); panel.querySelector('.close').focus(); }), gone = tool('trash-2', 'Delete', remove);
      more.classList.add('more');
      const tools = [];
      if (it.type === 'text') {
        const sizeTo = up => () => { const now = item(), next = up ? SIZES.find(n => n > now.size) : SIZES.findLast(n => n < now.size); if (next) { fitWords(now, { size: next }, 'size' + now.id); refresh(); } };
        tools.push(tool('pencil', 'Edit', write), tool('a-arrow-down', 'Smaller', sizeTo(false)), tool('a-arrow-up', 'Larger', sizeTo(true)), menu('Color', 'palette', colorsFor('color')));
      } else if (it.type === 'chart') {
        const data = chartData(project, it), fair = usualOfData(data), says = [...headlines(data), ...(fair ? [fair.line] : []), ...(fairOfData(data)?.slice(0, 1).map(x => x.line) ?? [])];
        const choice = (label, on, task) => { const b = button(label, task); b.setAttribute('aria-pressed', String(on)); return b; };
        if (markable(data)) tools.push(menu('Highlight', 'highlighter', choice('Nothing', data.mark < 0, () => { bind('mark', undefined); refresh(); }), ...marks(data).map(([label]) => choice(label, data.labels[data.mark] === label, () => { if (item().mark !== label) highlight(label); }))));
        // The sentence goes into the largest text of the slide. Only words that are already there can be replaced, and Undo brings them back.
        if (says.length) tools.push(menu('Headline', 'lightbulb', text((fair ? fair.words + ' ' : '') + 'Worked out from your figures. Choose one for the title.', 'hint'), ...says.map(line => button(line, () => {
          const title = slide().items.filter(x => x.type === 'text').sort((a, b) => b.size - a.size)[0];
          if (title) fitWords(title, { text: line }); else setSlide({ items: [...slide().items, textItem('Headline', { text: line })] });
          refresh();
        }))));
        tools.push(menu('Type', 'chart-column', ...Object.entries(CHARTS).map(([kind, label]) => choice(label, it.kind === kind, () => { setItem(it.id, asKind(it, kind)); refresh(); }))));
        if (it.kind === 'depth') tools.push(menu('View', 'move', choice('3D shape', (it.tilt ?? 1) !== flat(it.values.length).tilt, () => { setItem(it.id, SHAPE); refresh(); }), choice('2D figures', it.tilt === flat(it.values.length).tilt, () => { setItem(it.id, flat(it.values.length)); refresh(); })));
        if (it.kind === 'road') tools.push(menu('Thing', 'image', ...Object.entries(THINGS).map(([thing, label]) => choice(label, !it.media && (it.thing ?? 'walker') === thing, () => { setItem(it.id, { thing, media: undefined }); refresh(); }))),
          menu('Road', 'pencil', ...Object.entries(ROADS).map(([road, label]) => choice(label, (it.road ?? 'lanes') === road, () => { bind('road', road); refresh(); })), button('Draw it with your finger', drawRoad)));
      } else if (it.type === 'art') tools.push(menu('Drawing', 'shapes', ...Object.entries(ARTS).map(([kind, label]) => button(label, () => { bind('kind', kind); refresh(); }))), menu('Color', 'palette', colorsFor('color')));
      // When this comes on in the show. The slide plays it once, so the choice can be seen.
      const come = (label, on, next) => { const b = button(label, () => { setItem(it.id, next); refresh(); preview(project, stage.querySelector('[aria-pressed=true]'), next.build); }); b.setAttribute('aria-pressed', String(on)); return b; };
      const data = it.type === 'chart' && chartData(project, it), after = it.step ?? Math.max(0, ...slide().items.map(x => x.step ?? 0)) + 1;
      const steps = Object.keys(BUILDS).filter(build => !build || (data && !data.bridge && it.kind !== 'number' && (build === 'each' ? data.labels.length > 1 : data.mark >= 0)));
      const order = clicks(project, slide()).map(c => c.id).filter((id, i, all) => all.indexOf(id) === i), at = order.indexOf(it.id);
      const turn = by => () => { const next = move(order, at, at + by); setSlide({ items: slide().items.map(x => next.includes(x.id) ? { ...x, step: next.indexOf(x.id) + 1 } : x) }); refresh(); };
      tools.push(menu('Animate', 'mouse-pointer-click', come('With the slide', !it.step, { step: undefined, build: undefined }), ...steps.map(build => come(BUILDS[build], Boolean(it.step) && (it.build ?? '') === build, { step: Math.min(after, MAX_ITEMS), build: build || undefined })),
        ...(at > 0 ? [button('Come earlier', turn(-1))] : []), ...(at >= 0 && at < order.length - 1 ? [button('Come later', turn(1))] : [])));
      quick.replaceChildren(...tools, place, more, gone);
      showSheet(sheet);
      // One stop for the Tab key, then the arrow keys, as in other toolbars.
      const stops = () => [...quick.querySelectorAll(':scope > .action,:scope > .menu > summary')].filter(x => x.offsetWidth);
      quick.querySelectorAll(':scope > .action,:scope > .menu > summary').forEach((x, i) => { x.tabIndex = i ? -1 : 0; });
      quick.onkeydown = event => {
        if (event.key === 'Escape' && !event.target.closest('.menu[open]')) { stage.querySelector('[aria-pressed=true]')?.focus({ preventScroll: true }); return; }
        const list = stops(), at = list.indexOf(event.target), to = { ArrowRight: at + 1, ArrowLeft: at - 1, Home: 0, End: list.length - 1 }[event.key];
        if (at < 0 || to === undefined) return;
        event.preventDefault();
        const next = list[(to + list.length) % list.length];
        list.forEach(x => { x.tabIndex = x === next ? 0 : -1; }); next.focus();
      };
    }

    const undrawn = [], drawNext = () => { undrawn.shift()?.(); if (undrawn.length && film.isConnected) requestAnimationFrame(drawNext); };
    requestAnimationFrame(() => requestAnimationFrame(drawNext));
    project.slides.forEach((_, i) => {
      const b = named(action('', () => { slideAt = i; chosen = null; redraw('.slides-strip [aria-pressed=true]'); }), 'Slide ' + (i + 1) + titleOf(project.slides[i]) + (project.slides[i].check ? ', check the words' : ''));
      if (project.slides[i].check) b.classList.add('to-check');
      const wait = first && i !== slideAt;
      b.append(element('span', 'number', String(i + 1)), wait ? element('span', 'thumb') : thumb(i));
      if (wait) undrawn.push(() => b.querySelector('.thumb').replaceWith(thumb(i)));
      b.setAttribute('aria-pressed', String(i === slideAt));
      b.draggable = true;
      b.ondragstart = event => event.dataTransfer.setData('application/x-open-knots-slide', String(i));
      b.ondragover = event => event.preventDefault();
      b.ondrop = event => { event.preventDefault(); const moved = event.dataTransfer.getData('application/x-open-knots-slide'), from = Number(moved); if (moved && project.slides[from] && from !== i) { slideAt = from; reorder(i); } };
      film.append(b);
    });
    const focusSlide = () => redraw('.slides-strip [aria-pressed=true]');
    const reorder = to => { edit({ slides: move(project.slides, slideAt, to) }); slideAt = to; focusSlide(); };
    const insert = next => { if (project.slides.length >= 200) throw new Error('A presentation can have up to 200 slides.'); edit({ slides: project.slides.toSpliced(slideAt + 1, 0, next) }); slideAt++; chosen = null; focusSlide(); };
    const slideTwice = () => insert({ ...slide(), items: slide().items.map(x => ({ ...x, id: newId() })) });
    const earlier = iconButton('chevron-up', 'Move slide earlier', () => reorder(slideAt - 1)), later = iconButton('chevron-down', 'Move slide later', () => reorder(slideAt + 1)),
      gone = iconButton('trash-2', 'Delete slide', () => { edit({ slides: project.slides.filter((_, i) => i !== slideAt) }); slideAt = Math.max(0, slideAt - 1); chosen = null; focusSlide(); });
    earlier.disabled = slideAt === 0; later.disabled = slideAt === project.slides.length - 1; gone.disabled = project.slides.length === 1;
    const shot = (label, items, task, deck) => {
      const b = button(label, task), view = element('span', 'thumb', drawSlide({ items }, false, deck));
      view.inert = true; view.setAttribute('aria-hidden', 'true');
      b.prepend(view);
      return b;
    };
    const layouts = () => {
      const example = membership({ opening: 90, baptism: 14, in: 8, out: 5, dropped: 9 }), from = makeTable('Membership change', example.grid);
      return [...Object.entries(LAYOUTS).map(([name, make]) => [name, make(table(), project.look)]).filter(([, items]) => items).map(([name, items]) => shot(name, items, () => insert({ notes: '', items }))),
        shot('Membership change', membershipItems(from, example, ''), () => membershipForm(), { ...project, tables: [from] })];
    };
    const others = () => {
      const found = arrangements(project, slide());
      return [text(found.length ? 'The same words and figures in other places. Undo brings this one back.' : 'Add some words first. A slide can then hold up to three charts, tables or pictures.', 'hint'),
        ...found.map(({ name, items }) => shot(name, items, () => { setSlide({ items }); chosen = null; redraw('.stage'); }))];
    };
    const styles = Object.keys(TEXT_STYLES).map(name => {
      const b = button(name, () => add(settled(slide().items, textItem(name))));
      b.classList.add('style-' + name.toLowerCase().replace(' ', '-'));
      return b;
    });
    const newSlide = lateMenu('New slide', 'plus', layouts), arrange = lateMenu('Try a layout', 'layout-template', others), addPicture = pickFile('Picture', 'image/png,image/jpeg,image/gif,image/webp', async file => addMedia(await readImage(file), 'image')),
      addVideo = pickFile('Video', 'video/mp4', async file => {
        status('Reading video…');
        const { media, playable } = await readVideo(file);
        addMedia(media, 'video');
        status(playable ? '' : 'Video added, but this browser cannot show a preview. For the widest support, save it as MP4 with H.264 video.');
      });
    newSlide.classList.add('layouts'); arrange.classList.add('layouts'); iconed(addPicture.lastChild, 'image'); iconed(addVideo.lastChild, 'video');
    const notes = element('textarea', 'speaker');
    notes.rows = 2; notes.maxLength = 5000; notes.value = slide().notes; notes.placeholder = 'What you want to say. Only you see this; it goes into PowerPoint notes.';
    notes.oninput = () => { setSlide({ notes: notes.value }, 'notes' + slideAt); changed(); };
    const review = slide().check ? [element('div', 'callout review', element('span', '', 'The figures changed. Are the words and notes on this slide still true?'),
      button('Yes, they are right', () => {
        setSlide({ check: undefined });
        const next = project.slides.findIndex(s => s.check);
        if (next >= 0) { slideAt = next; chosen = null; }
        focusSlide();
      }))] : [];
    const design = iconed(button('Design', () => { chosen = null; inspect(); paint(); showSheet(true); panel.querySelector('.close').focus(); }), 'palette');
    design.classList.add('more');
    const drawings = menu('Drawing', 'shapes', ...Object.entries(ARTS).map(([kind, label]) => button(label, () => {
      const deep = { plain: 1.5, tiles: 1.6, gathering: 2.3, cord: 1.4, block: 2.5 }[kind], strips = [deep, .6].map(h => ({ x: 0, y: HEIGHT - h, w: WIDTH, h })), sides = [{ x: 9, y: 0, w: WIDTH - 9, h: HEIGHT }, { x: 0, y: 0, w: WIDTH - 9, h: HEIGHT }];
      const place = clearest(slide().items, [strips[0], ...sides, strips[1]]);
      if (slide().items.length >= MAX_ITEMS) throw new Error('A slide can hold up to ' + MAX_ITEMS + ' things. Use another slide.');
      const next = artItem(kind, place);
      // A new drawing goes behind the words.
      setSlide({ items: [next, ...slide().items] }); chosen = next.id; redraw('.stage [aria-pressed=true]');
    })));
    panel.onkeydown = event => { if (event.key === 'Escape' && sheet && !event.target.closest('.menu[open]')) panel.querySelector('.close').click(); };
    // The keys other presentation programs use.
    keysHere = {
      m: () => insert({ notes: '', items: [] }),
      d: () => item() ? twice() : slideTwice(),
      ...Object.fromEntries([['b', 'bold'], ['i', 'italic']].map(([key, name]) => [key, () => { const it = item(); if (it?.type === 'text') { setItem(it.id, { [name]: !it[name] }); refresh(); } }])),
      copy(event) {
        const it = item();
        if (!it) return;
        held = { it, text: it.type === 'text' ? it.text : describe(project, it) || it.type };
        event.clipboardData.setData('text/plain', held.text); event.preventDefault();
        if (event.type === 'cut') remove();
      },
      async paste(event) {
        const file = [...event.clipboardData.files].find(f => /^image\/(png|jpeg|gif|webp)$/.test(f.type)), words = event.clipboardData.getData('text/plain').replaceAll('\r\n', '\n');
        if (!file && !words.trim()) return;
        event.preventDefault();
        if (file) return addMedia(await readImage(file), 'image');
        const it = held?.text === words && held.it;
        // What was copied from another presentation may need a table or picture that is not here.
        if (it && (!it.table || project.tables.some(t => t.name === it.table)) && (!it.media || project.media[it.media])) return again(it);
        const next = textItem('Body', { text: words.slice(0, 5000) });
        next.h = Math.max(next.h, tall(next.text, next.size, next.w, next.bold));
        add(settled(slide().items, next));
      },
    };
    said.hidden = true; inspect(); paint();
    // The tools find their place once the page is laid out, and again when its size changes.
    new ResizeObserver(follow).observe(stage);
    requestAnimationFrame(() => { if (typeNow) { typeNow = false; write(); } });
    // Keep the open slide in view in a long deck without moving the page.
    requestAnimationFrame(() => { const now = film.children[slideAt]; if (now) film.scrollTo({ top: now.offsetTop - film.clientHeight / 2 + now.offsetHeight / 2, left: now.offsetLeft - film.clientWidth / 2 + now.offsetWidth / 2 }); });
    return [element('div', 'builder', element('section', 'strip-side', newSlide, film,
      element('div', 'icons', earlier, later, iconButton('copy', 'Duplicate slide', slideTwice), gone)),
    element('section', 'canvas-side', element('div', 'insert-bar', menu('Text', 'type', ...styles), addPicture, addVideo,
      iconed(button('Chart', () => needTable('chart')), 'chart-column'), iconed(button('Table', () => needTable('table')), 'table'), drawings, arrange, design), ...review, element('div', 'stage-wrap', stage, quick), said, field('Presenter notes', notes)), panel)];
  }

  // What a finding says and what can be done about it. Every change can be undone.
  function findingRow(x, after, there) {
    const at = x.slide, change = next => { slideAt = at; edit({ slides: project.slides.map((s, i) => i === at ? next(s) : s) }); after(); };
    return element('li', 'finding ' + x.level, element('span', '', element('strong', '', LEVELS[x.level] + (there ? '' : ', slide ' + (at + 1))), element('span', '', x.say)), toolbar(
      ...(x.fix ? [button(x.fix.say, () => change(s => mended(s, x.fix)))] : []),
      ...(there ? [] : [button('Go to slide', () => { step = 'slides'; slideAt = at; chosen = x.item ?? null; redraw(); })]),
      button('It is right', () => change(s => ({ ...s, fine: [...s.fine ?? [], x.key].slice(-60) })))));
  }
  let showAll = false;
  function exportStep() {
    const way = (name, works, limits, ...controls) => card(element('h2', '', name), text(works), text(limits, 'hint'), toolbar(...controls));
    const connect = kind => !cloudSupported() || out[kind] ? [] : [button('Keep a connected ' + APP[kind] + ' file', () => connectOutput(kind))];
    const print = busy('PDF', async () => {
      const pages = element('div', 'print-deck', ...finished(project).slides.map(s => { const page = drawSlide(s); page.append(madeWith()); return page; }));
      document.body.append(pages);
      await Promise.all([...pages.querySelectorAll('img')].map(image => image.decode().catch(() => {})));
      addEventListener('afterprint', () => pages.remove(), { once: true });
      window.print();
    });
    const toCheck = project.slides.flatMap((s, i) => s.check ? [i + 1] : []), samples = project.slides.flatMap((s, i) => s.items.some(isSample) ? [i + 1] : []);
    const all = checked(), wrong = all.filter(x => x.level === 'wrong').length, list = element('ul', 'findings', ...all.slice(0, showAll ? all.length : 5).map(x => findingRow(x, redraw)));
    const look = card(element('h2', '', 'Check slides'), text(!all.length ? 'Nothing to change. The words on ' + (project.slides.length > 1 ? 'all ' + project.slides.length + ' slides agree' : 'the slide agree') + ' with your tables as far as the rules can see.' : (wrong ? wrong + (wrong > 1 ? ' things look' : ' thing looks') + ' wrong. ' : 'Nothing looks wrong. ') + (all.length - wrong ? all.length - wrong + ' more to look at.' : '')),
      ...(all.length ? [list] : []), ...(all.length > 5 && !showAll ? [button('Show all ' + all.length, () => { showAll = true; redraw(); })] : []), text('The words are compared with your tables on this device, by rules that anyone can read. It does not use AI. It misses mistakes too, so please read your slides once more.', 'hint'));
    look.classList.add('check-slides');
    const ways = card(element('h2', '', 'Present'), element('div', 'two-ways',
      element('div', '', element('h3', '', 'Once'), text('The figures stay as they are now, also when the file behind them changes. Good for a report or a sermon.'), toolbar(button('Present these figures', () => present(0)))),
      element('div', '', element('h3', '', 'Live'), text('The slides follow a file while you speak. Good for a meeting where reports still come in.'), toolbar(button('Present live', () => presentLive())))));
    return [ways, look, ...(toCheck.length ? [element('div', 'callout review', element('span', '', 'The figures changed. Check the words on slide ' + toCheck.join(', ') + ' before you share.'),
      button('Check now', () => { step = 'slides'; slideAt = toCheck[0] - 1; chosen = null; redraw(); }))] : []),
      ...(samples.length ? [element('div', 'callout review', element('span', '', (samples.length > 1 ? 'Slides ' + samples.join(', ') + ' still have' : 'Slide ' + samples[0] + ' still has') + ' sample words. They are left out when you present or share.'),
        button('Write them', () => { step = 'slides'; slideAt = samples[0] - 1; chosen = null; redraw(); }))] : []),
      ...(cloudSupported() ? [card(element('h2', '', 'Connected files'), text('A connected file is rewritten a few seconds after each change here. Put it in your OneDrive, Google Drive or Dropbox folder and Excel, Google Sheets, PowerPoint, Google Slides and Power BI can use the newest version. Keep your own formulas and notes in another file.'), connections)] : []), element('div', 'builder ways',
      way('PowerPoint (.pptx)', 'For PowerPoint, Keynote, LibreOffice Impress and Google Slides. Words, charts and tables stay editable, and videos are inside the file.',
        'Google Slides may drop embedded videos or turn charts into pictures. Add videos there from Google Drive.',
        busy('PowerPoint', async () => download(fileName('.pptx'), await MAKE.pptx(project)), true), ...connect('pptx')),
      way('Excel (.xlsx)', 'For Excel, Google Sheets, Numbers, LibreOffice Calc and Power BI. Each whole table is a sheet with a named table, also the columns that no slide shows, and each slide is a sheet with its words, pictures and live charts.',
        'Spreadsheets cannot play video, so its first picture is used. Google Sheets may leave out words and pictures placed over cells.',
        busy('Excel', async () => download(fileName('.xlsx'), await MAKE.xlsx(project)), true), ...connect('xlsx')),
      way('Power BI', 'In Power BI choose Get data, then Excel workbook, open the Excel file and tick the tables named Table_1, Table_2 and so on.',
        'Power BI takes the data and builds its own visuals. Words, pictures and video do not carry over. Power BI Desktop runs on Windows only, so on Mac and Linux upload the file to Power BI in a browser.',
        busy('Excel for Power BI', async () => { if (!project.tables.length) throw new Error('Add a table in Data first.'); download(fileName('.xlsx'), await makeWorkbook({ ...project, slides: [] })); })),
      way('CSV', 'One plain table that almost any data app can open.', 'Saves the table selected in Data. Words, charts and media are left out.',
        button('CSV', () => { if (!project.tables.length) throw new Error('Add a table in Data first.'); download(fileName('-' + table().name.replace(/[^\p{L}\p{N}]+/gu, '-') + '.csv'), new Blob([toCsv(table())], { type: 'text/csv;charset=utf-8' })); })),
      way('PDF', 'Looks the same on every computer and prints well.', 'Choose Save as PDF, landscape, no margins, and turn on background graphics. Videos appear as pictures.', print),
      way('Project file', 'Keep this to edit later in Open Knots on Windows, Mac or Linux.', 'Holds your tables, slides, pictures and videos. Store it as privately as the data inside it.',
        button('Project file', saveFile)))];
  }
  [...top.querySelectorAll('button')].find(b => b.textContent === 'Present live')?.setAttribute('data-live-start', '');
  announce();
  return [top, saving, ...{ data: dataStep, slides: slidesStep, export: exportStep }[step]()];
}
