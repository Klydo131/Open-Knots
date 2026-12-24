// A small form over the page, and the two boxes for a new password. Used wherever a file is locked.
import { MIN_PASSWORD, keyFor, lockReport, lockedName, madePassword, mailboxWords, readMailbox, sealReport, tooEasy } from './lock.mjs';
import { nameOf, session, signReport } from './card.mjs';
import { keepMailbox, savedMailbox } from './mailbox.mjs';
import { toCsv } from './table.mjs';

export const passwordBox = (element, complete) => Object.assign(element('input', 'action'), { type: 'password', autocomplete: complete, spellcheck: false });

// Shows what was typed, so a wrong letter can be found.
export function showBox(element, ...boxes) {
  const tick = Object.assign(element('input'), { type: 'checkbox' });
  tick.onchange = () => { for (const box of boxes) box.type = tick.checked ? 'text' : 'password'; };
  return element('label', 'check', tick, 'Show password');
}

// Errors appear inside the form, because the page behind cannot be read.
export function ask({ element, action, toolbar }, title, label, submit, ...content) {
  const dialog = element('dialog', 'ask'), form = element('form', 'panel-body builder'), alert = element('p', 'callout error');
  alert.setAttribute('role', 'alert'); alert.hidden = true;
  const say = message => { alert.textContent = message; alert.hidden = !message; };
  const send = element('button', 'action primary', label);
  form.noValidate = true;
  const cancel = action('Cancel', () => dialog.close());
  form.append(element('h2', '', title), ...content, alert, toolbar(send, cancel));
  form.onsubmit = async event => {
    event.preventDefault();
    if (send.disabled) return;
    // What is being done cannot be taken back halfway, so Cancel waits too.
    send.disabled = cancel.disabled = true;
    try { say(''); if (await submit() !== false) dialog.close(); } catch (error) { say(error.message || 'That did not work. Try again.'); } finally { send.disabled = cancel.disabled = false; }
  };
  dialog.setAttribute('aria-label', title);
  dialog.append(form);
  dialog.oncancel = event => { if (cancel.disabled) event.preventDefault(); };
  dialog.onclose = () => dialog.remove();
  document.body.append(dialog);
  dialog.showModal();
  return { form, send, say };
}

// "password" checks the two boxes against each other. "key" also makes the key, so saving later does not ask again.
export function newPassword({ element, text }, lost = 'If you forget the password, the file cannot be opened by anyone.', around = () => '') {
  const [first, again] = [0, 1].map(() => passwordBox(element, 'new-password')), field = (label, control) => element('label', 'field', label, control);
  const seen = showBox(element, first, again), make = element('button', 'action', 'Make one for me');
  make.type = 'button';
  make.onclick = () => { first.value = again.value = madePassword(); seen.firstChild.checked = true; seen.firstChild.onchange(); first.focus(); first.select(); };
  const boxes = element('div', 'locks', element('div', 'pair', field('Password', first), field('The same password again', again)), element('div', 'toolbar', make, seen),
    text('At least ' + MIN_PASSWORD + ' characters. Four or more unrelated words are easy to remember. ' + lost, 'hint'));
  const password = () => { if (first.value !== again.value) throw new Error('The two passwords are not the same.'); const easy = tooEasy(first.value, around()); if (easy) throw new Error(easy); return first.value; };
  const clear = () => { first.value = again.value = ''; seen.firstChild.checked = false; seen.firstChild.onchange(); };
  return { boxes, password, clear, key: async () => keyFor(password()) };
}

const signer = () => session.me && (report => signReport(session.me, report));
// How a file is locked: for a mailbox that this device knows, with a password, or not at all.
export async function lockChoice({ element, action, text, select, toolbar }) {
  const secret = newPassword({ element, text }), line = element('div', 'lock-way'), note = text('', 'hint'), sealing = element('div', 'locks'), picker = Object.assign(element('input'), { type: 'file', accept: '.json', hidden: true });
  picker.setAttribute('aria-label', 'Mailbox file');
  let box = await savedMailbox('sendto'), way = box ? 'mailbox' : 'password';
  const show = async () => {
    line.replaceChildren(select('How to lock it', [['mailbox', box ? 'For the mailbox of ' + box.name : 'For the mailbox of an office'], ['password', 'With a password'], ['open', 'Do not lock it']], way, value => { way = value; show(); }));
    signs.hidden = way === 'open'; secret.boxes.hidden = way !== 'password'; sealing.hidden = way !== 'mailbox';
    note.textContent = box ? 'Only the owner of this mailbox, named “' + box.name + '”, can open it. No password is needed.' + (box.checked ? ' You checked its four words.' : '') : 'Ask your mission or union for its mailbox file, then choose it here.';
    proof.hidden = !box || Boolean(box.checked);
  };
  // The app compares, because people often do not. It never shows the words, so they cannot be copied from here.
  const heard = Object.assign(element('input', 'action'), { autocomplete: 'off', spellcheck: false, autocapitalize: 'none' }), proof = element('div', 'locks', element('label', 'field', 'Call the office on a number you already know. Type the four words they read to you', heard), toolbar(action('Check the words', async () => {
    const plain = value => value.toLowerCase().replace(/[^a-z]/g, '');
    if (plain(heard.value) !== plain(await mailboxWords(box))) { wrong.textContent = 'These are not the words of this mailbox. Ask them to read the words again. If they still differ, do not use this mailbox file.'; wrong.hidden = false; return; }
    box = { ...box, checked: true }; wrong.hidden = true; await keepMailbox('sendto', box); await show();
  })));
  const pick = action('Choose a mailbox file', () => picker.click()), wrong = element('p', 'callout error');
  wrong.setAttribute('role', 'alert'); wrong.hidden = true;
  picker.onchange = async () => {
    try { const file = picker.files[0]; if (!file) return; if (file.size > 5000) throw new Error('This is not a mailbox from Open Knots.'); const next = await readMailbox(await file.text()); box = next.key === box?.key && next.name === box.name ? box : next; heard.value = ''; await keepMailbox('sendto', box); wrong.hidden = true; await show(); }
    catch (error) { wrong.textContent = error.message; wrong.hidden = false; } finally { picker.value = ''; }
  };
  const signs = text(session.me ? 'It is signed as ' + nameOf(session.me) + '.' : 'It is not signed. Make or open an account to sign your reports.', 'hint');
  sealing.append(note, proof, wrong, toolbar(pick), picker);
  await show();
  return { boxes: element('div', 'locks', line, sealing, secret.boxes, signs), told: () => way === 'mailbox' ? 'Locked file downloaded. Only ' + box.name + ' can open it.' + (box.checked ? '' : ' You have not checked the four words of this mailbox yet.') : 'Locked file downloaded. Tell its password another way, such as by phone.',
    async seal(name, bytes, when) {
      if (way === 'open') return null;
      if (way === 'password') return lockReport(name, bytes, secret.password(), when, signer());
      if (!box) throw new Error('Choose a mailbox file first, or lock it with a password.');
      return sealReport(name, bytes, box, when, signer());
    } };
}

// One way out for a table of figures. "table" may be a function that is asked when the form is sent.
export async function handOver(ui, title, file, table, note, ready = () => {}, ...more) {
  const way = await lockChoice(ui);
  ask(ui, title, 'Download', async () => {
    ready();
    const csv = toCsv(typeof table === 'function' ? table() : table), locked = await way.seal(file, new TextEncoder().encode(csv));
    ui.download(locked ? lockedName(file) : file, new Blob([locked ?? csv], { type: locked ? 'application/json' : 'text/csv;charset=utf-8' }));
    ui.status(locked ? way.told() : 'File downloaded. It is not locked.');
  }, ui.text(note, 'hint'), ...more, way.boxes);
}
