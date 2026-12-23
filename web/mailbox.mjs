// The office's side of a mailbox: make one, keep its key on this device behind its password, and open it once for all the files that came in.
import { ask, newPassword, passwordBox, showBox } from './ask.mjs';
import { lockedParts, mailboxWords, makeMailbox, openMailbox, readMailbox } from './lock.mjs';
import { readKey, writeKey } from './store.mjs';

// "mailbox" is this office's own, with its locked key. "sendto" is the one this device sends to.
export const savedMailbox = name => globalThis.indexedDB ? readKey(name).then(x => x ?? null, () => null) : Promise.resolve(null);
export const keepMailbox = (name, box) => globalThis.indexedDB ? writeKey(name, box).catch(() => {}) : Promise.resolve();
const opened = []; // Until the page closes. The keys cannot be read out of the browser.
export const openedMailboxes = () => opened;
export async function tryMailbox(password, text) {
  text ??= (await savedMailbox('mailbox'))?.locked;
  if (!text) return false;
  try { const box = await openMailbox(text, password); if (!opened.some(x => x.key === box.key)) opened.push(box); return box; } catch { return false; }
}

export function mailboxTool(ui, done = () => {}) {
  const { element, action, text, toolbar, download, status } = ui, inside = element('div', 'mailbox'), field = (label, box) => element('label', 'field', label, box);
  const file = (box, end) => box.name.replace(/[^\p{L}\p{N} -]/gu, '').trim().replace(/\s+/g, '-') + end, give = box => download(file(box, '.mailbox.json'), new Blob([box.open], { type: 'application/json' }));
  const button = (label, task, primary) => action(label, async () => { status(''); try { await task(); } catch (error) { status(error.message, true); } }, primary);
  const picker = Object.assign(element('input'), { type: 'file', accept: '.json', hidden: true });
  picker.setAttribute('aria-label', 'Key of a mailbox');
  picker.onchange = async () => {
    const from = picker.files[0]; picker.value = '';
    if (!from) return;
    const locked = await from.text(), box = passwordBox(element, 'off');
    try { if (from.size > 20000 || !lockedParts(locked)) throw 0; } catch { return status('Choose the key of the mailbox, the file that starts with “KEEP”.', true); }
    ask(ui, 'Open the mailbox', 'Open', async () => { const got = await tryMailbox(box.value, locked); if (!got) throw new Error('The password is wrong, or this is not the key of a mailbox.'); const { name, key } = got; await keepMailbox('mailbox', { name, key, open: JSON.stringify({ format: 'open-knots-mailbox', schemaVersion: 1, name, key }) + '\n', locked }); await show(); await done(); }, field('Password of the mailbox', box), showBox(element, box));
  };
  async function show() {
    const box = await savedMailbox('mailbox');
    inside.replaceChildren(text('Churches lock files for your mailbox without any password. You open all of them with one.'), ...(box ? [
      text('Mailbox of ' + box.name + '. Its four words: ' + await mailboxWords(box), 'callout'), text('Give the mailbox file to every church, in a chat or by email. It is not secret. When a church calls, read the four words to it. Its app checks them. Do not send the words with the file.', 'hint'),
      toolbar(button('Download the mailbox file', () => give(box)), button('Download its key again', () => download('KEEP-' + file(box, '-mailbox-key.json'), new Blob([box.locked], { type: 'application/json' }))), button('Take it off this device', async () => { if (!confirm('Remove this mailbox from this device? You need its KEEP file and password to open files again.')) return; await keepMailbox('mailbox', null); opened.length = 0; await show(); })),
    ] : [toolbar(button('Make a mailbox', () => {
      const name = Object.assign(element('input', 'action'), { autocomplete: 'off', maxLength: 80 }), secret = newPassword(ui);
      ask(ui, 'Make a mailbox', 'Make it', async () => {
        if (!name.value.trim()) throw new Error('Type the name of your office.');
        const made = await makeMailbox(name.value.trim(), secret.password()), known = await readMailbox(made.open);
        const box = { ...known, open: made.open, locked: made.key };
        await keepMailbox('mailbox', box);
        await tryMailbox(secret.password(), made.key);
        download('KEEP-' + file(box, '-mailbox-key.json'), new Blob([made.key], { type: 'application/json' }));
        status('Mailbox made. Store the KEEP file somewhere safe. Without it and its password, nobody can open what is sent to you.');
        await show();
      }, field('Name of your office', name), secret.boxes);
    }), button('I have a mailbox key', () => picker.click()))]), picker);
  }
  show();
  return element('details', 'tool', element('summary', '', 'Mailbox for locked files'), inside);
}
