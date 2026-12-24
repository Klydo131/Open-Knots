// Signing in on this device, and the page where an account is made, confirmed, carried to another device or removed. Nothing here is sent anywhere.
import { ask, newPassword, passwordBox, showBox } from './ask.mjs';
import { ACCOUNT, LEVELS, MAX_CARD, ORDER, ROLES, askForCard, giveCard, makeAccount, mayConfirm, nameOf, newLock, openAccount, readAccount, readCard, readRequest, session, today } from './card.mjs';
import { madePassword, mailboxWords, toText } from './lock.mjs';
import { accounts, bringWork, emptyAccount, holdsWork, keepAccounts, moveIn, readKey, sealedWork, settle, useVault, writeKey } from './store.mjs';

const REST = 30 * 60_000, MAX_FILE = 400_000_000, others = globalThis.BroadcastChannel ? new BroadcastChannel('open-knots-account') : null;
const wordsOf = who => mailboxWords({ name: nameOf(who), key: who.key }), sayDate = day => new Date(day + 'T12:00:00Z').toLocaleDateString(undefined, { dateStyle: 'medium' });
const fileOf = (who, end) => nameOf(who).replace(/[^\p{L}\p{N} -]/gu, '').trim().replace(/\s+/g, '-') + end;
const json = value => new Blob([value], { type: 'application/json' });
const accountFile = (record, kept = []) => json(JSON.stringify({ format: ACCOUNT, schemaVersion: 1, when: Date.now(), account: record, kept: kept.map(x => ({ key: x.key, iv: toText(x.iv), sealed: toText(x.sealed) })) }) + '\n');
export const confirmed = () => readKey('people').then(x => Array.isArray(x) ? x : [], () => []);

function picker(element, label, take, say) {
  const box = Object.assign(element('input'), { type: 'file', accept: '.json', hidden: true });
  box.setAttribute('aria-label', label);
  box.onchange = async () => { const file = box.files[0]; box.value = ''; if (file) try { await take(file); } catch (error) { say(error.message); } };
  return box;
}
// Signing out closes the page and opens it again, so nothing of the last person stays in memory.
export async function signOut(tell = true) { await settle(); if (tell) others?.postMessage('out'); location.reload(); }
function begin(me) {
  session.me = me; useVault(me);
  let last = Date.now();
  for (const kind of ['pointerdown', 'pointermove', 'keydown', 'wheel']) addEventListener(kind, () => { last = Date.now(); }, { passive: true });
  // A presentation or a live screen can stand for hours without a touch, so it is never interrupted.
  const rest = () => { if (document.querySelector('dialog[open]:not(.ask)')) last = Date.now(); else if (Date.now() - last > REST) { last = Date.now(); signOut(); } };
  setInterval(rest, 20_000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) rest(); });
  if (others) others.onmessage = event => { if (event.data === 'out') signOut(false); };
}

// Another device's account. Its password is asked before anything here changes.
function bring(ui, file, done) {
  const { element, text, check } = ui, password = passwordBox(element, 'current-password');
  if (file.size > MAX_FILE) throw new Error('This file is too large to be an account.');
  return file.text().then(async words => {
    const { account, kept, when } = readAccount(words), here = (await accounts()).some(x => x.id === account.id), old = here && kept.length && await holdsWork({ id: account.id });
    const agree = check('Replace what this account has kept on this device', () => {});
    ask(ui, 'Bring this account here', 'Bring it here', async () => {
      if (old && !agree.firstChild.checked) throw new Error('This account already has work on this device. Tick the box to replace it, or press Cancel.');
      const me = await openAccount(account, password.value);
      if (kept.length) await bringWork(me, kept);
      await keepAccounts(all => [...all.filter(x => x.id !== account.id), account]);
      await done(account);
    }, text(nameOf(account) + '. ' + (kept.length ? 'With the work that was saved on ' + new Date(when).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' }) + '.' : 'Without any work.')), element('label', 'field', 'Password of this account', password), showBox(element, password), ...(old ? [agree] : []));
  });
}

// Shown before anything else when somebody has an account here. Work kept without an account stays open to everyone who uses this device, so it says so.
export async function enter(ui, stage) {
  // Nothing on the page may open somebody's work before it is known who is there.
  const shut = [...document.querySelectorAll('.brand, .app-header nav, #account, #feedback')];
  for (const x of shut) x.inert = true;
  try { await gate(ui, stage); } finally { for (const x of shut) x.inert = false; }
}
async function gate(ui, stage) {
  let list = await accounts();
  if (!list.length) return;
  const { element, action, text, toolbar } = ui;
  document.body.dataset.gate = '';
  await new Promise(done => {
    let chosen = list.at(-1).id;
    const alert = element('p', 'callout error'), say = message => { alert.textContent = message; alert.hidden = !message; };
    alert.setAttribute('role', 'alert'); alert.hidden = true;
    const box = picker(element, 'Account file', file => bring(ui, file, async record => { list = await accounts(); chosen = record.id; show(); }), say);
    const show = () => {
      const password = passwordBox(element, 'current-password'), form = element('form', 'gate-form'), go = element('button', 'action primary', 'Sign in');
      const rows = list.map(record => {
        const pick = Object.assign(element('input'), { type: 'radio', name: 'account', value: record.id, checked: record.id === chosen });
        pick.onchange = () => { chosen = record.id; say(''); password.focus(); };
        return element('label', 'who', pick, element('span', 'who-mark', record.org.trim()[0].toUpperCase()), element('span', '', element('strong', '', record.org), element('small', '', record.role)));
      });
      const people = element('fieldset', 'who-list', element('legend', '', 'Who is working?'), ...rows);
      form.noValidate = true;
      form.append(element('h1', '', 'Sign in'), people, element('label', 'field', 'Password or recovery words', password), showBox(element, password), alert, go);
      form.onsubmit = async event => {
        event.preventDefault();
        if (go.disabled) return;
        go.disabled = true; go.textContent = 'Opening…'; say('');
        try { begin(await openAccount(list.find(x => x.id === chosen), password.value)); done(); } catch (error) { say(error.message); go.disabled = false; go.textContent = 'Sign in'; password.select(); }
      };
      stage.replaceChildren(element('div', 'gate', form, element('div', 'gate-else', toolbar(action('Continue without signing in', () => done()), action('Bring an account here', () => box.click())),
        text('Without signing in you see only work that was kept without an account. Everyone who uses this device can see that work.', 'hint'),
        element('details', 'tool', element('summary', '', 'I forgot my password'), text('Type your recovery words in the password box, then change the password on the Account page. Without the password and without the words, nobody can open this work. We cannot either.'),
          toolbar(action('Remove the chosen account from this device', async () => {
            const record = list.find(x => x.id === chosen);
            if (!confirm('Remove ' + nameOf(record) + ' and all the work it kept on this device? This cannot be undone.')) return;
            await emptyAccount(record); await keepAccounts(all => all.filter(x => x.id !== record.id));
            list = await accounts(); if (!list.length) return done(); chosen = list.at(-1).id; show();
          }))), box)));
      password.focus();
    };
    show();
  });
  delete document.body.dataset.gate;
  stage.replaceChildren();
}

const PROMISE = ['Your figures and slides are encrypted on this device. Others who use it cannot read them.', 'Reports that you lock are signed, so your mission or union can see that they came from you.', 'No email, no phone number and no name of a person. Nothing is sent to us or to any company.'];
const LIMITS = ['It does not protect against someone who watches you type, or who uses the device while you are signed in.', 'It does not protect against a harmful program on the device.', 'The office and kind of work of each account can be read before anybody signs in. So can the names of connected files and folders, and any unlocked copy inside them.', 'A browser may clear its storage. Safari can do so after seven days of use without a visit, unless the app is installed. Keep an account file somewhere safe.', 'Files that you download without a lock are not protected.', 'This use of encryption has not been reviewed by a security specialist.'];
const lines = (element, items) => element('ul', 'account-points', ...items.map(x => element('li', '', x)));

export function account(ui) {
  const { element, action, text, toolbar, select, check, card, table, status, download, render } = ui, { me } = session;
  const say = message => status(message, true), button = (label, task, primary) => action(label, async () => { status(''); try { await task(); } catch (error) { say(error.message); } }, primary), field = (label, box, ...more) => element('label', 'field', label, box, ...more);
  const top = (title, words, ...buttons) => element('div', 'page-title', element('div', '', element('h1', '', title), text(words)), toolbar(...buttons));
  const limits = element('details', 'tool', element('summary', '', 'What an account does not do'), lines(element, LIMITS));
  const bringBox = picker(element, 'Account file', file => bring(ui, file, () => signOut(false)), say);
  if (!globalThis.indexedDB || !globalThis.crypto?.subtle) return [top('Account', 'This browser cannot keep an account. Open the app in an up-to-date Chrome, Edge, Firefox or Safari.')];
  if (!me) {
    const list = element('div', '');
    accounts().then(all => { if (all.length) list.append(card(element('h2', '', 'Accounts on this device'), lines(element, all.map(nameOf)), toolbar(button('Go to sign in', () => signOut(false))))); });
    return [top('Account', 'One password for your work on this device. You do not need an account to use Open Knots.', button('Make an account', () => create(ui), true), button('Bring an account here', () => bringBox.click())),
      list, card(element('h2', '', 'What it is for'), lines(element, PROMISE)), limits, bringBox];
  }

  const words = element('strong', 'four-words', '…'), held = element('div', 'account-people');
  wordsOf(me).then(x => { words.textContent = x; });
  const change = async next => { await keepAccounts(all => all.map(x => x.id === me.id ? { ...x, ...next } : x)); };
  const mine = async () => (await accounts()).find(x => x.id === me.id);
  const cardBox = picker(element, 'Confirmation file', async file => {
    if (file.size > MAX_CARD) throw new Error('This is not a confirmation from Open Knots.');
    me.card = await readCard(await file.text(), me); await change({ card: me.card }); status('Your account is confirmed by ' + nameOf(me.card.by) + '.'); render();
  }, say);
  const askBox = picker(element, 'Request file', async file => {
    const who = await readRequest(file.size <= MAX_CARD ? await file.text() : '');
    if (!mayConfirm(me, who)) throw new Error('You cannot confirm ' + nameOf(who) + '. An office confirms the offices below it, or a worker in the same office.');
    const heard = Object.assign(element('input', 'action'), { autocomplete: 'off', spellcheck: false, autocapitalize: 'none' }), until = Object.assign(element('input', 'action'), { type: 'date', min: today(Date.now() + 864e5), value: today(Date.now() + 365 * 864e5) }), letters = x => x.toLowerCase().replace(/[^a-z]/g, '');
    ask(ui, 'Confirm this account', 'Confirm', async () => {
      if (letters(heard.value) !== letters(await wordsOf(who))) throw new Error('These are not the words of this account. Ask for them again. If they still differ, do not confirm it.');
      const given = await giveCard(me, who, until.value), entry = { ...who, from: given.from, until: given.until, stopped: '' };
      await writeKey('people', [...(await confirmed()).filter(x => x.key !== who.key), entry]);
      download(fileOf(who, '.card.json'), json(JSON.stringify(given) + '\n')); status('Confirmed. Send the file to ' + nameOf(who) + '. It is not secret.'); await people();
    }, element('dl', 'account-facts', element('dt', '', 'Work'), element('dd', '', who.role), element('dt', '', 'Office'), element('dd', '', who.org), element('dt', '', 'Level'), element('dd', '', LEVELS[who.level])),
      text('Call them on a number that you already know. Ask them to read the four words on their Account page, and type what you hear.'), field('The four words', heard), field('Valid until', until), text('Choose the end of their term of service, or an earlier day.', 'hint'));
  }, say);
  async function people() {
    const all = await confirmed();
    held.replaceChildren(...(all.length ? [table(['Work', 'Office', 'Valid until', 'Change'], all.map(p => [p.role, p.org, p.stopped ? 'Stopped on ' + sayDate(p.stopped) : sayDate(p.until), p.stopped ? '' : button('Stop trusting', async () => {
      if (!confirm('Stop trusting ' + nameOf(p) + '? Reports signed by this account will be marked on this device. Tell the other offices yourself.')) return;
      await writeKey('people', (await confirmed()).map(x => x.key === p.key ? { ...x, stopped: today() } : x)); await people();
    })]), true)] : [text('Nobody yet.', 'hint')]));
  }
  people();
  const above = ORDER.indexOf(me.level) > 0 ? 'Churches and offices below you, or workers in your office, send you a request file.' : 'Another worker in your church can send you a request file.';
  const withWork = check('Take my work with me', () => {}); withWork.firstChild.checked = true;
  return [top('Account', nameOf(me), button('Sign out', () => signOut())),
    element('div', 'account-grid',
      card(element('h2', '', 'Confirmed by your office'), ...(me.card ? [text((me.card.until < today() ? 'Your confirmation by ' + nameOf(me.card.by) + ' ended on ' : 'Confirmed by ' + nameOf(me.card.by) + ' until ') + sayDate(me.card.until) + '.', 'callout')] : [text('Your reports are signed already. A confirmation tells others whose signature it is.' + (me.level === 'union' ? ' A union is the highest level here, so only another worker in your office can confirm you. Your missions do not need it.' : ''))]),
        element('ol', 'account-steps', element('li', '', 'Download the request and send it to ' + (me.level === 'union' ? 'that worker.' : 'the office above you.')), element('li', '', 'They call you. Read them these four words: ', words), element('li', '', 'Open the file that they send back.')),
        toolbar(button('Download the request', async () => { download(fileOf(me, '.request.json'), json(await askForCard(me))); status('Request downloaded. Send it by chat or email, without the four words.'); }, !me.card), button('Open the confirmation', () => cardBox.click())), cardBox),
      card(element('h2', '', 'Accounts that you confirmed'), text(above), held, toolbar(button('Confirm an account', () => askBox.click())), askBox),
      card(element('h2', '', 'Use it on another device'), text('Download your account file and put it in your own Google Drive, OneDrive or a USB stick. On the other device choose “Bring an account here”. Your cloud service cannot read what is inside.'), withWork,
        toolbar(button('Download my account file', async () => { await settle(); download('KEEP-' + fileOf(me, '-account.json'), accountFile(await mine(), withWork.firstChild.checked ? await sealedWork(me) : [])); status('Account file downloaded. Work done after this is not in it.'); })), text('The two devices do not follow each other by themselves. Bring the newest file when you change devices.', 'hint')),
      card(element('h2', '', 'Password'), text('Open Knots signs you out after 30 minutes without a touch. A presentation or live screen is never interrupted.'),
        toolbar(button('Change password', () => {
          const old = passwordBox(element, 'current-password'), secret = newPassword(ui, 'Your recovery words stay the same.');
          ask(ui, 'Change password', 'Change it', async () => { await change({ locked: (await newLock(await mine(), old.value, secret.password())).locked }); status('Password changed. Your recovery words are the same. Older account files still open with the old password, so delete them.'); }, field('Old password or recovery words', old), secret.boxes);
        }), button('Remove from this device', async () => {
          if (!confirm('Remove this account and all the work it kept on this device? Without an account file it cannot be brought back.')) return;
          await settle(); await emptyAccount(me); await keepAccounts(all => all.filter(x => x.id !== me.id)); useVault(null); others?.postMessage('out'); location.reload();
        })))),
    limits];
}

function create(ui) {
  const { element, text, select, check, download } = ui, org = Object.assign(element('input', 'action'), { autocomplete: 'organization', maxLength: 80 }), secret = newPassword(ui, 'Next you get recovery words, in case you forget it.');
  let role = ROLES[0], level = 'church';
  const move = check('Move the work on this device into this account', () => {}); move.firstChild.checked = true;
  holdsWork(null).then(has => { move.hidden = !has; });
  ask(ui, 'Make an account', 'Next', async () => {
    if (!org.value.trim()) throw new Error('Type the name of your church or office.');
    const spare = madePassword(), record = await makeAccount({ role, org: org.value, level }, secret.password(), spare);
    const wrote = check('I wrote these words on paper', () => {});
    ask(ui, 'Your recovery words', 'Finish', async () => {
      if (!wrote.firstChild.checked) throw new Error('Write the words down first, then tick the box.');
      await settle(); await keepAccounts(all => [...all.filter(x => x.id !== record.id), record]);
      if (!move.hidden && move.firstChild.checked) await moveIn(await openAccount(record, spare));
      download('KEEP-' + fileOf(record, '-account.json'), accountFile(record));
      // The download gets a moment to start before the page opens again.
      setTimeout(() => signOut(), 700);
      return false;
    }, element('p', 'recovery', spare), text('These words open your account if you forget the password. Keep them on paper, away from this device. They are shown only once.'), wrote, text('Next, an account file is downloaded. Keep it too. Then you sign in for the first time.', 'hint'));
  }, select('Your work', ROLES.map(x => [x, x]), role, value => { role = value; }), select('Level', Object.entries(LEVELS), level, value => { level = value; }), element('label', 'field', 'Name of your church or office', org), text('Do not write the name of a person.', 'hint'), secret.boxes, move);
}
