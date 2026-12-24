// The map of towns. Every level uses the same page: a church ticks its barangays, a mission puts the churches' files together, the union puts the missions' files together.
import { COUNTS, STATES, fieldsOf, markSample, merge, openTowns, placeOf, provincesOf, readTowns, reachedIn, sampleTowns, sorted, stateOf, summary, townTable, within } from './reach.mjs';
import { philippines } from './philippines.mjs';
import { territoryDeck } from './layouts.mjs';
import { keepPlace, lookNow, takeDeck } from './builder.mjs';
import { confirmed } from './account.mjs';
import { STANDING, checkReport, nameOf, session, standing } from './card.mjs';
import { ask, handOver, passwordBox, showBox } from './ask.mjs';
import { LOCKED_REPORT, openReport } from './lock.mjs';
import { MAX_FILE } from './history.mjs';
import { readWorkbook } from './office.mjs';
import { makeTable, parseDelimited } from './table.mjs';
import { mailboxTool, openedMailboxes, tryMailbox } from './mailbox.mjs';
import { keeper } from './store.mjs';
import { grown } from './days.mjs';

const UNION = 'Southern Luzon Philippine Union Mission', keep = keeper('territory', 'Territory');
let towns = {}, field = '', province = '', chosen = '', sample = false, opened = null, notes = [], undo = null;
export function showTown(p) { field = p.field; province = p.province; chosen = p.code; }

// A map that is saved into slides is always the light one.
const DAY = { church: '#2b45e0', group: '#0b7f6b', none: '#c8451b', unsaid: '#7d8799', sea: '#dcebf5', land: '#fbfcfa', coast: '#a9bccb', words: '#33425c', mark: '#14142b' };
const DARK = { church: '#7f97ff', group: '#35b48f', none: '#ff8a5c', unsaid: '#98a3bb', sea: '#10192c', land: '#2a3450', coast: '#4d5a7c', words: '#c3cce0', mark: '#ffffff' };
// One drawing for the page and for the slide. Shape and color both tell the answer, so it can be read without color.
function draw(canvas, list, width, scale, mark, COLOR = DAY) {
  // One town far out at sea would shrink all the others, so it stands at the edge with its name.
  const lone = p => list.length > 9 && list.every(q => q === p || Math.hypot(q.lat - p.lat, q.lon - p.lon) > 2), near = list.filter(p => !lone(p));
  const lats = near.map(p => p.lat), lons = near.map(p => p.lon), pad = Math.max(.12, (Math.max(...lats) - Math.min(...lats)) * .06), [south, north, west, east] = [Math.min(...lats) - pad, Math.max(...lats) + pad, Math.min(...lons) - pad, Math.max(...lons) + pad];
  const shrink = Math.cos((south + north) / 2 * Math.PI / 180), unit = Math.min(width / ((east - west) * shrink), width * 1.05 / (north - south)), height = Math.round((north - south) * unit), side = (width - (east - west) * shrink * unit) / 2;
  const xy = (lon, lat) => [side + (lon - west) * shrink * unit, (north - lat) * unit], pen = canvas.getContext('2d');
  canvas.width = width * scale; canvas.height = height * scale;
  pen.scale(scale, scale); pen.fillStyle = COLOR.sea; pen.fillRect(0, 0, width, height);
  pen.fillStyle = COLOR.land; pen.strokeStyle = COLOR.coast; pen.lineWidth = 1;
  for (const polygon of philippines) { pen.beginPath(); for (const ring of polygon) { ring.forEach((c, i) => pen[i ? 'lineTo' : 'moveTo'](...xy(...c))); pen.closePath(); } pen.fill('evenodd'); pen.stroke(); }
  const base = Math.min(9, Math.max(3.2, width / 26 / Math.sqrt(list.length) * 2.6)), spots = [...list].sort((a, b) => b.people - a.people).map(p => { const [x, y] = xy(p.lon, p.lat), far = lone(p); return { p, far, x: far ? 14 : x, y, r: base * Math.min(2, Math.max(.75, Math.sqrt(p.people / 70000))) }; });
  for (const { p, far, x, y, r } of spots) {
    if (far) { pen.fillStyle = COLOR.words; pen.font = '600 12px "Instrument Sans", sans-serif'; for (const [i, words] of (width < 480 ? [p.name + ',', 'farther out'] : [p.name + ', farther out']).entries()) pen.fillText(words, x + 14, y + 4 + i * 15); }
    const state = stateOf(towns[p.code]), dot = (radius, from = 0, to = Math.PI * 2) => { pen.beginPath(); pen.arc(x, y, radius, from, to); };
    pen.strokeStyle = pen.fillStyle = COLOR[state]; pen.lineWidth = 2;
    if (state === 'unsaid') { dot(2); pen.fill(); }
    else { pen.fillStyle = COLOR.land; dot(r); pen.fill(); pen.fillStyle = COLOR[state]; if (state === 'church') { dot(r); pen.fill(); } else { dot(r - 1); pen.stroke(); if (state === 'group') { dot(r - 1, Math.PI / 2, Math.PI * 1.5); pen.fill(); } } }
    if (p.code === mark) { pen.strokeStyle = COLOR.mark; pen.lineWidth = 2.5; dot(r + 5); pen.stroke(); }
  }
  return { spots, height };
}

async function readFile(file, passwords) {
  if (file.size > MAX_FILE * 2) throw new Error('This file is too large.');
  if (LOCKED_REPORT.test(file.name)) { const inside = await openReport(await file.text(), [...passwords, ...openedMailboxes()]); if (!inside) throw Object.assign(new Error('That password does not open this file.'), { locked: true }); const signed = inside.signed && await checkReport(inside.signed, { name: inside.name, when: inside.when, to: inside.to, data: inside.bytes });
    return Object.assign(await readFile(new File([inside.bytes], inside.name), passwords), { signed }); }
  if (/\.xlsx$/i.test(file.name)) { if (!globalThis.JSZip) await new Promise(done => addEventListener('load', done, { once: true })); return readWorkbook(await file.arrayBuffer()); }
  if (/\.csv$/i.test(file.name)) return [makeTable('Territory', parseDelimited(await file.text()))];
  throw new Error('Choose an Excel (.xlsx) or CSV file.');
}

export function territory(ui) {
  const { element, action, text, toolbar, select, check, card, status, download, navigate, active } = ui, render = () => keepPlace(ui.render);
  if (!opened) opened = keep.open(value => openTowns(JSON.parse(value))).then(found => { if (found) towns = found; }).finally(() => { opened = 'yes'; if (active()) render(); });
  if (opened !== 'yes') return [element('h1', '', 'Opening your territory…')];
  const attempt = task => async () => { status(''); try { await task(); } catch (error) { status(error.message, true); } }, button = (title, task, primary) => action(title, attempt(task), primary), say = n => n.toLocaleString('en');
  const list = within(field, province), name = province || field || UNION, changed = () => { if (!sample) keep.later(() => JSON.stringify(towns)); };
  if (!list.some(p => p.code === chosen)) chosen = '';
  const canvas = element('canvas', 'towns-map'), facts = element('div', 'church-live'), town = element('div', 'town-card'), saving = element('span', 'church-kept');
  let spots = [], drawn = 1;
  canvas.setAttribute('role', 'img');
  const pick = code => { chosen = code; keepPlace(() => { showOne(); paint(); }); };
  canvas.onclick = event => {
    const box = canvas.getBoundingClientRect(), fit = drawn / box.width, x = (event.clientX - box.left) * fit, y = (event.clientY - box.top) * fit, near = spots.map(s => ({ s, d: Math.hypot(s.x - x, s.y - y) })).sort((a, b) => a.d - b.d)[0];
    if (near && near.d < 26) { pick(near.s.p.code); if (innerWidth < 900) town.scrollIntoView({ block: 'nearest' }); }
  };
  keep.tell = () => { if (saving.isConnected) saving.textContent = sample ? 'Sample. Every answer is made up.' : keep.note; };
  const towns_ = n => say(n) + (n === 1 ? ' town' : ' towns');

  function paint() {
    const width = Math.max(260, Math.min(760, canvas.parentElement?.clientWidth || 640)), sum = summary(towns, list);
    drawn = width;
    spots = draw(canvas, list, width, Math.min(3, devicePixelRatio || 1), chosen, document.documentElement.dataset.theme === 'dark' ? DARK : DAY).spots;
    canvas.setAttribute('aria-label', 'Map of ' + name + '. ' + Object.entries(STATES).map(([key, label]) => label + ': ' + sum.count[key]).join('. '));
    slides.disabled = send.disabled = sum.count.unsaid === sum.total;
    if (active()) grown(1 - sum.count.unsaid / (sum.total || 1));
    keep.tell();
    facts.replaceChildren(card(element('h2', '', name), element('dl', 'church-sums', ...Object.entries(STATES).flatMap(([key, label]) => [element('dt', 'state ' + key, label), element('dd', '', towns_(sum.count[key]))])),
      ...(sum.count.none ? [text(say(sum.people.none) + ' people live where we know of no group.', 'callout')] : []),
      ...(sum.reached ? [text(say(sum.reached) + ' of ' + say(sum.barangays) + ' barangays reached, in the towns that answered.', 'hint')] : []),
      ...(sum.count.unsaid ? [text('A town that has not answered is not counted as empty.', 'hint')] : [])),
      ...(sum.largest.length ? [card(element('h2', '', 'Where no group is known'), element('ol', 'town-list', ...sum.largest.slice(0, 10).map(p => element('li', '', button(p.name, () => pick(p.code)), element('span', '', (province ? '' : p.province + ' · ') + say(p.people) + ' people')))), text('Largest first, which is one way to choose. Roads, language and who is willing to go matter too.', 'hint'))] : []),
      ...(notes.length ? [card(element('h2', '', 'From the files you opened'), ...(undo ? [toolbar(button('Take these files out again', () => { towns = undo; undo = null; notes = []; changed(); render(); }))] : []), element('ul', 'found-list', ...notes.slice(0, 12).map(n => element('li', 'check', n))), ...(notes.length > 12 ? [text('And ' + (notes.length - 12) + ' more.', 'hint')] : []))] : []));
  }
  function showOne() {
    const p = placeOf(chosen), ordered = sorted(list), now = towns[chosen] ?? {}, put = next => { if (!Object.keys(next).length) delete towns[chosen]; else towns[chosen] = next; undo = null; changed(); paint(); };
    const at = ordered.findIndex(x => x.code === chosen), chooser = select('City or town', [['', 'Choose one'], ...ordered.map(x => [x.code, x.name + (province ? '' : ', ' + x.province)])], chosen, pick);
    if (!p) return town.replaceChildren(card(element('h2', '', 'One town at a time'), chooser, text('Choose a town here or press it on the map.', 'hint')));
    const number = ([key, label, most = 9999]) => { const box = Object.assign(element('input'), { inputMode: 'numeric', autocomplete: 'off', value: now[key] ?? '' }); box.oninput = () => { const good = /^\d{0,4}$/.test(box.value.trim()) && Number(box.value) <= most; box.setAttribute('aria-invalid', String(!good)); const next = { ...towns[chosen] }; if (good && box.value.trim()) { next[key] = Number(box.value); delete next.none; } else delete next[key]; none.firstChild.checked = false; count.textContent = reachedIn(next) + ' of ' + p.barangays.length; put(next); }; return element('label', 'field', label, box); };
    const none = check('We asked, and know of no group here', on => { towns[chosen] = {}; put(on ? { none: true } : {}); keepPlace(showOne); }), count = element('span', '', reachedIn(now) + ' of ' + p.barangays.length);
    none.firstChild.checked = Boolean(now.none);
    const ticks = p.barangays.map(b => { const one = check(b, on => { const next = { ...towns[chosen] }, set = new Set(next.places); if (on) set.add(b); else set.delete(b); next.places = p.barangays.filter(x => set.has(x)); if (!next.places.length) delete next.places; delete next.none; none.firstChild.checked = false; count.textContent = reachedIn(next) + ' of ' + p.barangays.length; put(next); }); one.firstChild.checked = Boolean(now.places?.includes(b)); return one; });
    const find = Object.assign(element('input'), { type: 'search', placeholder: 'Find a barangay', autocomplete: 'off' });
    find.setAttribute('aria-label', 'Find a barangay');
    find.oninput = () => { const s = find.value.trim().toLowerCase(); ticks.forEach((t, i) => { t.hidden = !p.barangays[i].toLowerCase().includes(s); }); };
    const isOpen = town.querySelector('details')?.open, more = element('details', 'tool', element('summary', '', 'Barangays with a care group or church: ', count), text('Tick a barangay only when the people there are glad to be counted. Names of members never belong here.', 'hint'), number(['reached', 'Or only how many, without names', p.barangays.length]), ...(p.barangays.length > 20 ? [find] : []), element('div', 'ticks', ...ticks));
    more.open = Boolean(isOpen);
    const next = action('Next town', () => pick(ordered[(at + 1) % ordered.length].code));
    town.replaceChildren(card(element('div', 'card-head', element('div', '', element('h2', '', p.name), text(p.province + ' · ' + say(p.people) + ' people in 2024', 'hint')), next), chooser, text('Count every one you know of in this town, not only your own.', 'hint'), element('div', 'church-fields', ...Object.entries(COUNTS).map(number)), none, more));
  }

  const names = check('Add the names of the barangays. Do this only for your own church or mission office', () => {});
  const send = button('Send this territory', () => { names.firstChild.checked = false; handOver(ui, 'Send ' + name, (sample ? 'SAMPLE ' : '') + name.replace(/\s+/g, '-') + '-territory.csv', () => { const t = townTable(towns, list, names.firstChild.checked); return sample ? markSample(t) : t; }, 'One line for each town that answered: churches, companies, care groups and how many barangays are reached.', () => {}, names); });
  const slides = button('Make slides', async () => {
    const map = element('canvas'), { height } = draw(map, list, 420, 4, ''), blob = await new Promise(done => map.toBlob(done, 'image/png'));
    await takeDeck({ ...territoryDeck(name + (sample ? ' (sample, made up)' : ''), summary(towns, list), lookNow(), { w: 420, h: height }), pictures: { map: new File([blob], 'Map.png', { type: 'image/png' }) } });
    navigate('builder'); status('Your slides are here. Undo takes them back.');
  }, true);
  const picker = Object.assign(element('input'), { type: 'file', accept: '.csv,.xlsx,.json', multiple: true, hidden: true });
  picker.setAttribute('aria-label', 'Territory files');
  picker.onchange = attempt(async () => {
    const files = [...picker.files], found = [], read = [], old = towns, real = !sample; picker.value = '';
    const take = async (list, passwords) => {
      const wait = [];
      for (const file of list) try {
        let more = {};
        const sheets = await readFile(file, passwords); const signer = sheets.signed ? ', signed by ' + nameOf(sheets.signed.chain[0]) + ' (' + STANDING[standing(sheets.signed, session.me, await confirmed())].toLowerCase() + ')' : '';
        for (const sheet of sheets) { const { towns: some, faults } = readTowns(sheet); more = merge(more, some).towns; found.push(...faults.map(f => file.name + ', ' + f)); }
        if (sample) { sample = false; towns = await keep.again(value => openTowns(JSON.parse(value))) ?? {}; }
        const fresh = Object.keys(more).filter(code => !(code in towns)).length, both = merge(towns, more); towns = both.towns;
        if (Object.keys(more).length) read.push(file.name + ': ' + towns_(Object.keys(more).length) + ', ' + say(fresh) + ' new' + signer);
        if (both.differ.length) found.push(file.name + ' has other figures for ' + both.differ.slice(0, 6).join(', ') + (both.differ.length > 6 ? ' and ' + (both.differ.length - 6) + ' more' : '') + '. The higher count is shown. Ask which one is right.');
      } catch (error) { if (error.locked) wait.push(file); else found.push(file.name + ': ' + error.message); }
      return wait;
    };
    const done = () => { notes = [...read, ...found]; undo = real && read.length ? old : null; changed(); render(); }, wait = await take(files, []);
    done();
    if (!wait.length) return;
    const box = passwordBox(element, 'off');
    ask({ element, action, toolbar }, wait.length === 1 ? 'Open ' + wait[0].name : 'Open ' + wait.length + ' locked files', 'Open', async () => { await tryMailbox(box.value); const left = await take(wait.splice(0), [box.value]); done(); if (left.length) { wait.push(...left); box.value = ''; throw new Error('Type the password of ' + left[0].name + '.'); } }, element('label', 'field', 'Password of the files, or of your mailbox', box), showBox(element, box));
  });
  const empty = !Object.keys(towns).length;
  showOne(); requestAnimationFrame(paint);
  return [
    element('div', 'page-title', element('div', '', element('h1', '', 'Territory'), text('Every town from one church to the whole union, and who still waits to hear.')), toolbar(slides, send, button('Open files', () => picker.click()), picker,
      ...(empty ? [button('See a sample', () => { keep.now(); towns = sampleTowns(); sample = true; notes = []; render(); })] : []), ...(sample ? [button('Close the sample', async () => { towns = await keep.again(value => openTowns(JSON.parse(value))) ?? {}; sample = false; notes = []; render(); })] : []))),
    element('div', 'scopebar', select('Mission or conference', [['', 'The whole union'], ...fieldsOf().map(f => [f, f])], field, v => { field = v; province = ''; render(); }), select('Province', [['', 'Every province'], ...provincesOf(field).map(p => [p, p])], province, v => { province = v; render(); }), saving),
    element('div', 'church territory', element('div', 'church-form', element('section', 'card map-card', canvas), town, card(mailboxTool(ui), element('details', 'tool', element('summary', '', 'How this is shared, and what it leaves out'),
      element('ol', 'board-news', element('li', '', 'A church ticks its barangays and sends a locked file to its mission.'), element('li', '', 'The mission opens all the files at once. Barangays are put together, and different counts are listed for someone to settle.'), element('li', '', 'The mission sends one line for each town to the union. Barangay names stay at the mission.')),
      text('Write towns, never homes or people. Leave a place out where being known could put believers in danger. In the ancestral lands of Indigenous peoples, ask their leaders first.', 'callout'),
      text('Names of places: Philippine Standard Geographic Code. Population: census of 1 July 2024, from Wikidata. Provinces of each mission: Adventist Yearbook.', 'hint'),
      toolbar(button('Clear everything', async () => { if (!confirm('Remove every answer from this page and this device? This cannot be undone.')) return; await keep.forget(); towns = {}; notes = []; undo = null; sample = false; render(); }))))), facts)];
}
