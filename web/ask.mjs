// A small form over the page, and the two boxes for a new password. Used wherever a file is locked.
import { MIN_PASSWORD, keyFor } from './lock.mjs';

export const passwordBox = (element, complete) => Object.assign(element('input', 'action'), { type: 'password', autocomplete: complete, spellcheck: false });

// Errors appear inside the form, because the page behind cannot be read.
export function ask({ element, action, toolbar }, title, label, submit, ...content) {
  const dialog = element('dialog', 'ask'), form = element('form', 'panel-body builder'), alert = element('p', 'callout error');
  alert.setAttribute('role', 'alert'); alert.hidden = true;
  const say = message => { alert.textContent = message; alert.hidden = !message; };
  const send = element('button', 'action primary', label);
  form.noValidate = true;
  form.append(element('h2', '', title), ...content, alert, toolbar(send, action('Cancel', () => dialog.close())));
  form.onsubmit = async event => {
    event.preventDefault();
    send.disabled = true;
    try { say(''); if (await submit() !== false) dialog.close(); } catch (error) { say(error.message || 'That did not work. Try again.'); } finally { send.disabled = false; }
  };
  dialog.setAttribute('aria-label', title);
  dialog.append(form);
  dialog.onclose = () => dialog.remove();
  document.body.append(dialog);
  dialog.showModal();
  return { form, send, say };
}

// "password" checks the two boxes against each other. "key" also makes the key, so saving later does not ask again.
export function newPassword({ element, text }) {
  const [first, again] = [0, 1].map(() => passwordBox(element, 'new-password')), field = (label, control) => element('label', 'field', label, control);
  const boxes = element('div', 'locks', element('div', 'pair', field('Password', first), field('The same password again', again)),
    text('At least ' + MIN_PASSWORD + ' characters. Four or more unrelated words are easy to remember. If you forget the password, the file cannot be opened by anyone.', 'hint'));
  const password = () => { if (first.value !== again.value) throw new Error('The two passwords are not the same.'); return first.value; };
  return { boxes, password, key: async () => keyFor(password()) };
}
