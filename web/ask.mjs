// A small form over the page, and the two boxes for a new password. Used wherever a file is locked.
import { MIN_PASSWORD, keyFor, madePassword, tooEasy } from './lock.mjs';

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
export function newPassword({ element, text }) {
  const [first, again] = [0, 1].map(() => passwordBox(element, 'new-password')), field = (label, control) => element('label', 'field', label, control);
  const seen = showBox(element, first, again), make = element('button', 'action', 'Make one for me');
  make.type = 'button';
  make.onclick = () => { first.value = again.value = madePassword(); seen.firstChild.checked = true; seen.firstChild.onchange(); first.focus(); first.select(); };
  const boxes = element('div', 'locks', element('div', 'pair', field('Password', first), field('The same password again', again)), element('div', 'toolbar', make, seen),
    text('At least ' + MIN_PASSWORD + ' characters. Four or more unrelated words are easy to remember. If you forget the password, the file cannot be opened by anyone.', 'hint'));
  const password = () => { if (first.value !== again.value) throw new Error('The two passwords are not the same.'); if (tooEasy(first.value)) throw new Error(tooEasy(first.value)); return first.value; };
  const clear = () => { first.value = again.value = ''; seen.firstChild.checked = false; seen.firstChild.onchange(); };
  return { boxes, password, clear, key: async () => keyFor(password()) };
}
