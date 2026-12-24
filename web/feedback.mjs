// A person can say what went wrong. The note stays on this device until that person copies, saves or shares it.
import { EASE, KINDS, PAGES, VERSION, cleanNote, deviceName, faultName, joinNotes, noteText, notesTable, readNotes, stepName, sumNotes } from './notes.mjs';
import { ask } from './ask.mjs';
import { MAX_FILE } from './history.mjs';
import { readKey, writeKey } from './store.mjs';
import { makeTable, parseDelimited, toCsv } from './table.mjs';

const ISSUES = 'https://github.com/Klydo131/Open-Knots/issues/new', steps = [];
let came = [];
const saved = () => globalThis.indexedDB ? readKey('feedback').then(x => Array.isArray(x) ? x.map(cleanNote).filter(Boolean) : [], () => []) : Promise.resolve([]);
const did = step => { if (steps.at(-1) === step) return; steps.push(step); steps.splice(0, steps.length - 12); };
export const sawPage = view => did('Opened ' + (PAGES[view] ?? 'a page'));
export function watchSteps() {
  addEventListener('click', event => { const button = event.target.closest?.('button'); if (button && !button.closest('nav, .feedback') && button.id !== 'feedback') did('Pressed ' + stepName(button.textContent)); }, true);
  addEventListener('error', event => did('Fault: ' + faultName(event.error)));
  addEventListener('unhandledrejection', event => did('Fault: ' + faultName(event.reason)));
}

export function tellUs(ui, view) {
  const { element, text, select, check, status, navigate, download, action } = ui, area = (label, hint) => { const box = Object.assign(element('textarea', 'action'), { rows: 2, maxLength: 1500, placeholder: hint }); return [box, element('label', 'field', label, box)]; };
  let kind = KINDS[0], ease = '';
  const [wanted, wantedField] = area('What did you want to do?', 'Send the report of our church'), [happened, happenedField] = area('What happened?', 'I could not find the button');
  const rate = element('fieldset', 'ease', element('legend', '', 'How easy was it?'), ...EASE.map(name => { const box = Object.assign(element('input'), { type: 'radio', name: 'ease', value: name }); box.onchange = () => { ease = name; show(); }; return element('label', '', box, element('span', '', name)); }));
  const with_ = check('Add the page, the last steps and the kind of device', () => show()), shown = element('pre', 'note-shown'), record = steps.join('; ');
  with_.firstChild.checked = true;
  const note = () => cleanNote({ date: new Date().toISOString().slice(0, 10), version: VERSION, page: PAGES[view] ?? '', kind, ease, wanted: wanted.value, happened: happened.value, ...(with_.firstChild.checked && { steps: record, device: deviceName(navigator.userAgent, innerWidth, innerHeight) }) });
  const show = () => { const n = note(); shown.textContent = n ? noteText(n) : 'Write something first.'; };
  wanted.oninput = happened.oninput = show;
  const { form } = ask(ui, 'Tell us how it went', 'Keep this note', async () => {
    const n = note();
    if (!n) throw new Error('Choose how easy it was, or write what happened.');
    try { await writeKey('feedback', joinNotes(await saved(), [n]).slice(-300)); status('Note kept on this device. Nothing was sent. Open Feedback under More to send it.'); if (view === 'feedback') navigate('feedback'); }
    catch { download('open-knots-feedback.csv', new Blob([toCsv(notesTable([n]))], { type: 'text/csv;charset=utf-8' })); status('This browser cannot keep notes, so it was downloaded.'); }
  }, rate, select('What is it about?', KINDS.map(k => [k, k]), kind, value => { kind = value; show(); }), wantedField, happenedField, with_, element('details', 'tool', element('summary', '', 'See exactly what the note holds'), shown), text('Never write names of people or real figures. Nothing is sent by the app.', 'hint'));
  form.classList.add('feedback'); show();
}

export function feedback(ui) {
  const { element, action, text, toolbar, card, table, status, download, render, active } = ui, mine = element('div', 'feedback'), inbox = element('div', 'feedback');
  const button = (label, task, primary) => action(label, async () => { status(''); try { await task(); } catch (error) { if (error.name !== 'AbortError') status(error.message, true); } }, primary);
  const file = notes => new File([toCsv(notesTable(notes))], 'open-knots-feedback.csv', { type: 'text/csv' });
  const list = (notes, drop) => element('ul', 'notes', ...notes.map(n => element('li', '', element('strong', '', [n.page, n.kind, n.ease].filter(Boolean).join(' · ')), ...[n.wanted, n.happened].filter(Boolean).map(t => element('p', '', t)), ...(drop ? [drop(n)] : n.steps ? [element('p', 'hint', n.steps + (n.device ? '. ' + n.device : ''))] : []))));
  const show = async () => {
    const notes = await saved();
    if (!active()) return;
    const sending = file(notes), share = navigator.canShare?.({ files: [sending] });
    mine.replaceChildren(card(element('h2', '', 'Your notes'), ...(notes.length ? [
      text('Read them once more. They are kept only on this device until you send them.'),
      list(notes, n => toolbar(button('Copy', async () => { await navigator.clipboard.writeText(noteText(n)); status('Copied. Paste it in a message.'); }), publicLink(n), button('Remove', async () => { await writeKey('feedback', (await saved()).filter(x => JSON.stringify(x) !== JSON.stringify(n))); await show(); }))),
      toolbar(...(share ? [button('Share all', () => navigator.share({ files: [sending], title: 'Open Knots feedback' }), true)] : []), button('Download all', () => download(sending.name, sending), !share)),
    ] : [text('No notes yet. Press “Tell us” here or at the top of a page when something is hard, wrong or good.')])));
  };
  function publicLink(n) {
    const words = noteText(n), at = ISSUES + '?' + new URLSearchParams({ title: '[' + (n.page || 'App') + '] ' + (n.happened || n.wanted || n.ease).split('\n')[0].slice(0, 70), body: words.slice(0, 3000) });
    return button('Post on GitHub', () => { if (confirm('This opens GitHub with your note filled in. Anyone in the world can read it once you post it there. Never post names, real figures or a security problem. Go on?')) open(at, '_blank', 'noopener,noreferrer'); });
  }
  const picker = Object.assign(element('input'), { type: 'file', accept: '.csv', multiple: true, hidden: true });
  picker.setAttribute('aria-label', 'Feedback files');
  picker.onchange = async () => {
    const files = [...picker.files], wrong = []; picker.value = '';
    for (const f of files) try { if (f.size > MAX_FILE) throw new Error('This file is too large.'); came = joinNotes(came, readNotes(makeTable('Notes', parseDelimited(await f.text())))); } catch (error) { wrong.push(f.name + ': ' + error.message); }
    status(wrong.join(' '), wrong.length > 0); read();
  };
  function read() {
    inbox.replaceChildren(card(element('h2', '', 'Notes from other people'), text('For the person who gathers feedback. Open the files that people sent you. They are read here and not kept.'), toolbar(button('Open notes', () => picker.click()), ...(came.length ? [button('Download together', () => download('open-knots-feedback.csv', file(came))), button('Close', () => { came = []; read(); })] : [])), picker,
      ...(came.length ? [element('h3', '', came.length + (came.length === 1 ? ' note' : ' notes') + ', hardest page first'), table(['Page', 'Notes', 'Something wrong', 'Found it hard'], sumNotes(came).map(p => [p.page, p.notes, p.wrong, p.rated ? p.hard + ' of ' + p.rated : 'Not said']), true), text('A few notes show where to look. They do not show how many people have the problem.', 'hint'), list(came)] : [])));
  }
  show(); read();
  return [element('div', 'page-title', element('div', '', element('h1', '', 'Feedback'), text('Your notes make the next version better. You decide what is sent, and to whom.')), toolbar(button('Tell us', () => tellUs(ui, 'feedback'), true))),
    mine, inbox, text('Found a security problem? Do not post it in public. Tell the person who gave you this app, in private.', 'callout')];
}
