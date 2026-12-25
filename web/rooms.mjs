// Two rooms. The Private room holds tables that can point to people: locked, covered, and with a reason and an end date. The Public room holds only totals that passed the rules in private.mjs.
import { ask, passwordBox, showBox } from './ask.mjs';
import { readTables, takeTables } from './builder.mjs';
import { secretsOf, session, today } from './card.mjs';
import { COVER, REST, MIXED, SMALL, clashes, cleanPrivate, cleanPublic, personColumns, publicCopy, sampleRegister } from './private.mjs';
import { accounts, place, readKey, writeKey } from './store.mjs';
import { toCsv } from './table.mjs';

const ROWS = 25, MOST = 30, id = () => crypto.randomUUID(), later = days => today(Date.now() + days * 864e5), sayDate = day => new Date(day + 'T12:00').toLocaleDateString(undefined, { dateStyle: 'medium' });
let sample = null, open = null; // "open" is the one table whose figures can be read now: { id, columns, until, page }.
let cover = () => { open = null; };
globalThis.document?.addEventListener('visibilitychange', () => { if (document.hidden && open) cover(); });

// Read, changed and written in one go, so that two tabs cannot lose each other's tables.
const change = (key, clean, next) => navigator.locks.request('open-knots-' + place(key), async () => { const list = next(clean(await readKey(key))); await writeKey(key, list); return list; });

export function rooms(ui) {
  const { element, action, text, toolbar, select, check, card, table, status, download, render, navigate, active } = ui, field = (label, box) => element('label', 'field', label, box), input = (type, more) => Object.assign(element('input', 'action'), { type, ...more });
  const button = (label, task, primary) => action(label, async () => { status(''); try { await task(); } catch (error) { status(error.message, true); } }, primary), many = (n, one, more) => n + ' ' + (n === 1 ? one : more);
  open = null;
  const inside = element('div', 'room-list'), outside = element('div', 'room-list'), may = Boolean(session.me);
  let kept = [], shared = [], clock = 0;

  const savePrivate = async next => { kept = sample ? next(kept) : await change('private', cleanPrivate, next); if (sample) sample.kept = kept; drawPrivate(); };
  const savePublic = async next => { shared = sample ? next(shared) : await change('public', cleanPublic, next); if (sample) sample.shared = shared; drawPublic(); };
  cover = () => { open = null; clearInterval(clock); if (inside.isConnected) drawPrivate(); };

  // ---- the Private room
  const picker = Object.assign(element('input'), { type: 'file', accept: '.csv,.tsv,.txt,.xlsx', hidden: true });
  picker.setAttribute('aria-label', 'Private table');
  picker.onchange = async () => { const file = picker.files[0]; picker.value = ''; if (file) try { status(''); bring(await readTables(file)); } catch (error) { status(error.message, true); } };
  function bring(tables) {
    let at = 0, kind = 'people', person = new Set();
    const why = input('text', { maxLength: 200, placeholder: 'For example: the yearly report to the mission' }), until = input('date', { min: later(1), max: later(5 * 366), value: later(365) }), marks = element('div', 'room-marks'), agree = check('My organization allows this use and the people in the table agreed to it, or these are practice figures', () => {});
    const look = () => { person = new Set(personColumns(tables[at], kind === 'people').map(x => x.i)); marks.replaceChildren(...columnMarks(tables[at], kind, person)); };
    look();
    ask(ui, 'Keep a private table', 'Keep it locked', async () => {
      if (!why.value.trim()) throw new Error('Write why you keep this table. A table without a purpose should not be kept.');
      if (!until.value || until.value <= today() || until.value > until.max) throw new Error('Choose a day in the next five years.');
      if (!agree.firstChild.checked) throw new Error('Tick the last box first. If nobody has allowed this use yet, ask before you keep the table.');
      if (kind === 'totals' && person.size) throw new Error(MIXED);
      if (kept.length >= MOST) throw new Error('The Private room holds up to ' + MOST + ' tables. Delete one that you no longer need.');
      const { name, columns, rows } = tables[at];
      await savePrivate(list => [...list, { id: id(), table: { name, columns, rows }, kind, person: [...person], why: why.value.trim(), came: today(), until: until.value, gave: [] }]);
      status('Kept, locked and covered. The file that you opened is still where it was and is not locked. Delete it or lock it.');
    }, ...(tables.length > 1 ? [select('Sheet', tables.map((t, i) => [String(i), t.name]), '0', value => { at = Number(value); look(); })] : []),
      select('Each row is', [['people', 'One person or one gift'], ['totals', 'A total, such as one church']], kind, value => { kind = value; look(); }), marks,
      field('Why do you keep it?', why), field('Keep it until', until), agree);
  }
  const columnMarks = (t, kind, person) => {
    const found = new Map(personColumns(t, kind === 'people').map(x => [x.i, x]));
    return [element('strong', '', 'Which columns point to a person?'), text('These never leave the Private room. Tick every one, also when the app did not find it.', 'hint'), element('div', 'room-ticks', ...t.columns.map((name, i) => {
      const box = check(name, on => { if (on) person.add(i); else person.delete(i); });
      box.firstChild.checked = person.has(i);
      if (found.get(i)?.sure) { box.firstChild.disabled = true; box.append(element('small', '', 'holds ' + found.get(i).why)); }
      return box;
    }))];
  };
  function reveal(x) {
    const password = passwordBox(element, 'current-password'), chosen = new Set(x.table.columns.map((_, i) => i).filter(i => !x.person.includes(i)));
    const ticks = element('div', 'room-ticks', ...x.table.columns.map((name, i) => { const box = check(name, on => { if (on) chosen.add(i); else chosen.delete(i); }); box.firstChild.checked = chosen.has(i); return box; }));
    ask(ui, 'Show “' + x.table.name + '”', 'Show for two minutes', async () => {
      if (!chosen.size) throw new Error('Tick at least one column.');
      if (!sample) { const record = (await accounts()).find(a => a.id === session.me.id); if (!record) throw new Error('This account is no longer on this device.'); await secretsOf(record, password.value); }
      open = { id: x.id, columns: chosen, until: Date.now() + REST, page: 0 };
      clearInterval(clock); clock = setInterval(() => { if (!open || !inside.isConnected) return clearInterval(clock); if (Date.now() >= open.until) return cover(); const left = inside.querySelector('.room-left'); if (left) left.textContent = leftNow(); }, 1000);
      drawPrivate();
    }, text('Look around first. Everyone who can see this screen, or a screen that you share, will see it.', 'callout'), element('strong', '', 'Show these columns'), ticks, ...(sample ? [text('This is a sample, so no password is asked.', 'hint')] : [field('Your password', password), showBox(element, password)]));
  }
  const leftNow = () => { const s = Math.max(0, Math.ceil((open.until - Date.now()) / 1000)); return 'Covers itself in ' + Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
  function drawPrivate() {
    inside.replaceChildren(...(kept.length ? kept.map(x => {
      const shown = open?.id === x.id, over = x.until <= today(), t = x.table, page = shown ? open.page : 0, last = Math.ceil(t.rows.length / ROWS) - 1;
      const rows = t.rows.slice(page * ROWS, page * ROWS + (shown ? ROWS : 3)).map(row => row.map((value, i) => shown && open.columns.has(i) ? value === null ? '' : typeof value === 'number' ? value.toLocaleString('en') : value : COVER));
      const turn = by => () => { open.page += by; drawPrivate(); }, grid = element('div', 'room-grid' + (shown ? ' shown' : ''), table(t.columns, rows));
      grid.tabIndex = 0; grid.setAttribute('role', 'region'); grid.setAttribute('aria-label', t.name + (shown ? '' : ', covered'));
      return element('article', 'room-table', element('div', 'room-head', element('h3', '', t.name), element('span', 'room-state', shown ? 'Shown' : 'Covered')),
        text(many(t.rows.length, 'row', 'rows') + ' · ' + x.why + ' · ' + (sample ? 'made up' : 'until ' + sayDate(x.until)), 'hint'),
        ...(over ? [text('The time to keep this table has ended. Delete it, or change the date if you still need it.', 'callout')] : []), grid,
        ...(shown ? [element('div', 'toolbar', element('span', 'room-left', leftNow()), button('Cover now', cover, true), ...(last > 0 ? [Object.assign(button('Earlier rows', turn(-1)), { disabled: !page }), Object.assign(button('More rows', turn(1)), { disabled: page >= last })] : []))]
          : [toolbar(button('Show', () => reveal(x)), button('Make a public copy', () => pass(x), true), ...(sample ? [] : [button('Change the date', () => again(x)), button('Delete', async () => { if (confirm('Delete “' + t.name + '” from the Private room? This cannot be undone.')) await savePrivate(list => list.filter(y => y.id !== x.id)); })]))]));
    }) : [text('Nothing here yet. Keep a table here when it holds names, gifts or anything else about a person.')]));
  }
  function again(x) {
    const until = input('date', { min: later(1), max: later(5 * 366), value: x.until > today() ? x.until : later(90) });
    ask(ui, 'Keep it until', 'Change the date', async () => { if (!until.value || until.value <= today() || until.value > until.max) throw new Error('Choose a day in the next five years.'); await savePrivate(list => list.map(y => y.id === x.id ? { ...y, until: until.value } : y)); }, text('You keep “' + x.table.name + '” for this: ' + x.why + '. Is that still true?'), field('Keep it until', until));
  }

  // ---- the one door between the rooms
  function pass(x) {
    const free = x.table.columns.map((name, i) => [String(i), name]).filter(([i]) => !x.person.includes(Number(i))), sums = free.filter(([i]) => x.table.rows.some(row => typeof row[i] === 'number') && x.table.rows.every(row => row[i] === null || typeof row[i] === 'number')), groups = free.filter(([i]) => !sums.some(([s]) => s === i));
    const choices = groups.length ? groups : free, whats = [...(x.kind === 'people' ? [['-1', 'The number of people']] : []), ...sums.map(([i, name]) => [i, x.kind === 'people' ? 'The sum of ' + name : name])];
    if (!choices.length || !whats.length) throw new Error('This table has nothing that can be made public: no column to group by, or no figures.');
    const setup = { by: Number(choices[0][0]), what: Number(whats[0][0]), round: false }, name = input('text', { maxLength: 60 }), seen = element('div', 'room-preview'), read = check('I have read every word and figure above, and nothing points to a person', () => {}), apart = check('I know this, and the earlier copy is no longer used anywhere', () => {}), warn = element('div', 'locks', text('', 'callout'), apart);
    let made = null;
    const look = () => {
      read.firstChild.checked = apart.firstChild.checked = false;
      const met = clashes(x.gave, setup);
      warn.hidden = !met.length;
      if (met.length) warn.firstChild.textContent = 'You already made a public copy of this figure by ' + [...new Set(met.map(g => x.table.columns[g.by]))].join(' and by ') + '. Somebody who has both can subtract one from the other and find a small group.';
      try {
        made = publicCopy(x.table, { ...setup, kind: x.kind, person: x.person });
        name.placeholder = made.table.name;
        seen.replaceChildren(element('strong', '', 'This is all that leaves the room'), table(made.table.columns, made.table.rows.map(([a, b]) => [a, b.toLocaleString('en')])), ...(made.together ? [text('Groups that were too small stand together, so that no figure points to a person.', 'hint')] : []));
      } catch (error) { made = null; seen.replaceChildren(text(error.message, 'callout')); }
    };
    const rounds = check('Round to the nearest 5, for people outside the church', on => { setup.round = on; look(); });
    look();
    ask(ui, 'Make a public copy', 'Put it in the Public room', async () => {
      if (!made) throw new Error('This choice cannot be made public. Choose another column.');
      if (!warn.hidden && !apart.firstChild.checked) throw new Error('Read the warning about the earlier copy, then tick its box.');
      if (!read.firstChild.checked) throw new Error('Read the table once more, then tick the last box.');
      const title = name.value.trim(), next = { id: id(), table: { ...made.table, name: title || made.table.name }, from: x.id, made: today(), together: made.together, round: setup.round };
      // Written down first: if the copy cannot be kept, the warning still stands next time.
      await savePrivate(list => list.map(y => y.id === x.id ? { ...y, gave: [...y.gave, { by: setup.by, what: setup.what, when: today() }] } : y));
      await savePublic(list => [...list, next]);
      status('It is in the Public room. The private table did not move.');
    }, element('div', 'pair', select('Show', whats, String(setup.what), value => { setup.what = Number(value); look(); }), select('For each', choices, String(setup.by), value => { setup.by = Number(value); look(); })), rounds, seen, warn, field('Name of the public table', name), read);
  }

  // ---- the Public room
  function drawPublic() {
    outside.replaceChildren(...(shared.length ? shared.map(x => element('article', 'room-table', element('div', 'room-head', element('h3', '', x.table.name), element('span', 'room-state open', 'Totals only')),
      text('Made ' + sayDate(x.made) + (x.together ? ' · ' + x.together + ' groups stand together' : '') + (x.round ? ' · rounded to 5' : ''), 'hint'),
      element('div', 'room-grid shown', table(x.table.columns, x.table.rows.map(([a, b]) => [a, b.toLocaleString('en')]))),
      toolbar(button('Use in Builder', () => { takeTables([x.table]); navigate('builder'); status('The totals are in the Builder. Make a chart from them.'); }, true), button('Download', () => { download(x.table.name.replace(/[^\p{L}\p{N} -]/gu, '').trim().replace(/\s+/g, '-') + '.csv', new Blob([toCsv(x.table)], { type: 'text/csv;charset=utf-8' })); status('Downloaded. This file is not locked, because it holds totals only.'); }), button('Remove', () => savePublic(list => list.filter(y => y.id !== x.id)))))) : [text('Nothing here yet. Make a public copy of a private table, and its totals stand here.')]));
  }

  const startSample = () => { sample = { kept: [sampleRegister()], shared: [] }; render(); };
  const top = element('div', 'page-title', element('div', '', element('h1', '', 'Private and public'), text('Figures about people stay in one room. Only totals can go to the other.')), toolbar(
    ...(sample ? [button('Close the sample', () => { sample = null; render(); }, true)] : [button('See a sample', startSample, !may)])));
  const bringButton = button('Keep a private table', () => picker.click(), true);
  if (sample) { kept = sample.kept; shared = sample.shared; drawPrivate(); drawPublic(); }
  else if (may) Promise.all([readKey('private'), readKey('public')]).then(([a, b]) => { if (!active() || !inside.isConnected) return; kept = cleanPrivate(a); shared = cleanPublic(b); drawPrivate(); drawPublic(); }, () => { status('What is kept in the two rooms could not be opened. It was left alone.', true); bringButton.disabled = true; });
  else { inside.append(text('This room opens only with an account, because everything in it is encrypted with your password.'), toolbar(button('Go to Account', () => navigate('account'), true))); drawPublic(); }
  return [top, picker, element('div', 'rooms',
    card(element('div', 'room-title', element('h2', '', 'Private room'), text('Locked, covered, and only for you.')), ...(may && !sample ? [toolbar(bringButton)] : []), inside),
    card(element('div', 'room-title', element('h2', '', 'Public room'), text('Totals for slides, reports and screens.')), outside)),
  card(element('details', 'tool', element('summary', '', 'What the two rooms do, and what they cannot do'), element('ul', 'account-points', ...[
    'No total stands for fewer than ' + SMALL + ' people, and no sum shows what one person gave. Small groups are put together, not hidden, so that nobody can work them out from the total.',
    'Showing private figures asks for your password again. They cover themselves after two minutes, and when you leave the page or the tab.',
    'Covering protects from eyes, not from a harmful program on the device or from somebody who uses it while you are signed in.',
    'The app cannot know whether people agreed, or whether a group name says too much. A person must read each public copy.',
    'A public copy that was sent or put on a slide cannot be called back from here.',
    'An outside expert has not reviewed the app. Finish your own privacy impact assessment before you keep real records.'].map(x => element('li', '', x)))))];
}
