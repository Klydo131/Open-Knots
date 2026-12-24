// Signing in on this device, and the page where an account is made, confirmed, carried to another device or removed. Nothing here is sent anywhere.
import { ask, newPassword, passwordBox, showBox } from './ask.mjs';
import { ACCOUNT, LEVELS, MAX_CARD, ORDER, ROLES, askForCard, giveCard, makeAccount, mayConfirm, meet, nameOf, openAccount, openWith, readAccount, readCard, readRequest, secretsOf, session, today } from './card.mjs';
import { madePassword, lock, mailboxWords, toText } from './lock.mjs';
import { addTouch, joinCards, makeCards, openTouch, paperWords, touchWorks } from './recover.mjs';
import { madeWith } from './comfort.mjs';
import { abandon, accounts, bringWork, emptyAccount, holdsWork, keepAccounts, moveIn, readKey, sealedWork, settle, useVault, writeKey, outsideView } from './store.mjs';

const REST = 30 * 60_000, MAX_FILE = 400_000_000, others = globalThis.BroadcastChannel ? new BroadcastChannel('open-knots-account') : null;
const wordsOf = who => mailboxWords({ name: nameOf(who), key: who.key }), sayDate = day => new Date(day + 'T12:00:00Z').toLocaleDateString(undefined, { dateStyle: 'medium' });
const fileOf = (who, end) => nameOf(who).replace(/[^\p{L}\p{N} -]/gu, '').trim().replace(/\s+/g, '-') + end;
const json = value => new Blob([value], { type: 'application/json' });
const accountFile = (record, kept = []) => json(JSON.stringify({ format: ACCOUNT, schemaVersion: 1, when: Date.now(), account: { ...record, touch: undefined }, kept: kept.map(x => ({ key: x.key, iv: toText(x.iv), sealed: toText(x.sealed) })) }) + '\n');
export const confirmed = () => readKey('people').then(x => Array.isArray(x) ? x : [], () => []);

function picker(element, label, take, say) {
  const box = Object.assign(element('input'), { type: 'file', accept: '.json', hidden: true });
  box.setAttribute('aria-label', label);
  box.onchange = async () => { const file = box.files[0]; box.value = ''; if (file) try { await take(file); } catch (error) { say(error.message); } };
  return box;
}
const wordBox = element => Object.assign(element('input', 'action'), { autocomplete: 'off', spellcheck: false, autocapitalize: 'none' }), NTH = ['first', 'second', 'third', 'fourth'];
// Printed from here, so the words never have to be a file.
function print(element, ...pages) {
  const paper = element('div', 'keep-paper', ...pages), gone = () => paper.remove();
  document.querySelector('.keep-paper')?.remove();
  document.body.append(paper);
  addEventListener('afterprint', gone, { once: true });
  // Not every browser says when printing is over, and the words must never come out with the next slides.
  document.querySelector('dialog.ask[open]')?.addEventListener('close', gone, { once: true });
  globalThis.print();
}
const wordsLine = (element, words) => element('ol', 'paper-words', ...words.split(' ').map(word => element('li', '', word)));
// Shows a new recovery paper, then hides it and asks for one word, so nobody goes on without a copy.
function showPaper(ui, who, words, submit, finish, note) {
  const { element, text, toolbar, action } = ui, list = words.split(' '), [byte] = crypto.getRandomValues(new Uint8Array(1)), nth = byte % 4, answer = wordBox(element);
  const sheet = () => print(element, madeWith(), element('h1', '', 'Recovery paper'), element('p', '', nameOf(who) + ' · ' + sayDate(today())), wordsLine(element, words),
    element('p', '', 'If you forget your password: open Open Knots, choose your account, press “I forgot my password” and type these four words.'), element('p', '', 'Keep this paper away from your device, such as with your other important papers. Whoever has this paper and your device or your account file can open your work. After you use it, the app gives you a new one.'));
  const seen = element('div', 'locks', element('p', 'recovery', words), toolbar(action('Print the paper', sheet)), text('Print it at home or write it by hand. A shared printer can keep a copy. Do not take a photo of it, and do not save it on this device.', 'hint'));
  const asked = element('div', 'locks', element('label', 'field', 'Type the ' + NTH[nth] + ' word from your paper', answer), toolbar(action('Show the words again', () => turn(false))));
  const turn = hidden => { seen.hidden = hidden; asked.hidden = !hidden; form.send.textContent = hidden ? submit : 'I have it on paper'; form.say(''); if (hidden) answer.focus(); };
  const form = ask(ui, 'Your recovery paper', 'I have it on paper', async () => {
    if (asked.hidden) { turn(true); return false; }
    if (answer.value.trim().toLowerCase() !== list[nth]) throw new Error('That is not the ' + NTH[nth] + ' word. Look at your paper, or show the words again.');
    return finish();
  }, text(note), seen, asked);
  asked.hidden = true;
}
// Two boxes for the words of two helpers.
const cardBoxes = ({ element }) => { const boxes = [wordBox(element), wordBox(element)]; return { fields: boxes.map((box, i) => element('label', 'field', (i ? 'The five words of another helper' : 'The five words of one helper'), box)), secret: () => joinCards(boxes[0].value, boxes[1].value) }; };
const wayFields = (ui, record, change = () => {}) => {
  const { element, select } = ui, paper = wordBox(element), cards = cardBoxes(ui), one = element('div', 'locks', element('label', 'field', 'The four words of your recovery paper', paper)), two = element('div', 'locks', ...cards.fields);
  let way = 'paper';
  const show = () => { one.hidden = way !== 'paper'; two.hidden = way !== 'helpers'; change(way); };
  show();
  return { boxes: [...(record.helpers ? [select('What do you have?', [['paper', 'My recovery paper'], ['helpers', 'Two of my three helpers']], way, value => { way = value; show(); })] : []), one, two],
    secret: async () => { if (way === 'helpers') return cards.secret(); const words = paperWords(paper.value); if (!words) throw new Error('The paper has four words of six letters. Look at each letter again.'); return words; } };
};
// The way back in. What was used is replaced at once, so it opens nothing afterwards. Until the last step nothing changes.
const now = async id => { const record = (await accounts()).find(x => x.id === id); if (!record) throw new Error('This account is no longer on this device. Load the page again.'); return record; };
function forgot(ui, record, done) {
  const { element, text } = ui, fields = wayFields(ui, record);
  ask(ui, 'Get back in', 'Next', async () => {
    // Another tab may have replaced a paper since this page was opened.
    record = await now(record.id);
    const found = await secretsOf(record, await fields.secret()).catch(error => { throw error.message.startsWith('The password') ? new Error('These words do not open this account. Look at each letter, and use the newest paper.') : error; });
    const secret = newPassword(ui, 'After this you get a new recovery paper.', () => record.org);
    ask(ui, 'Choose a new password', 'Next', async () => {
      const password = secret.password(), spare = madePassword(), [locked, again] = await Promise.all([lock(found.text, password), lock(found.text, spare)]);
      showPaper(ui, record, spare, 'Open my work', async () => {
        const { touch, helpers, ...rest } = record, next = { ...rest, locked, spare: again, paper: today(), paperTried: undefined, recovered: today(), changed: Date.now(), ...(found.way !== 'helpers' && helpers && { helpers }) };
        await keepAccounts(all => all.map(x => x.id === record.id ? next : x));
        done(await openWith(next, found.text));
      }, found.way !== 'helpers' ? 'The old paper no longer works on this device. This is your new one.' : 'Your old paper and the helper cards no longer work on this device. This is your new paper. You can make new cards on the Account page.');
    }, text(nameOf(record)), secret.boxes);
  }, text(nameOf(record)), ...fields.boxes, text(record.helpers ? 'Call two of your helpers. Each one reads five words to you. They do not need this app.' : 'The words are on the paper that you made with this account.', 'hint'));
}

// Signing out closes the page and opens it again, so nothing of the last person stays in memory.
const LOST = 'Your last changes could not be kept on this device.';
// Nobody may be there to answer when the page signs out by itself, so then unsaved work keeps it open and it says why.
export async function signOut(tell = true, there = true, say = () => {}) {
  if (!await settle()) {
    if (!there) return say(LOST + ' You are still signed in, so that they are not lost. Download a file, then sign out.');
    if (!confirm(LOST + ' Sign out and lose them?')) return;
    abandon();
  }
  if (tell) others?.postMessage('out');
  location.reload();
}
// Every page holds a shared lock for the account that it shows, or for the work kept without one.
const OPEN = 'open-knots-in-';
let leave = () => {}, shown = null;
function stay(id) {
  shown = id;
  navigator.locks?.request(OPEN + id, { mode: 'shared' }, () => new Promise(done => { leave = done; }));
}
// Replaces, moves or removes work only when no other page can still write its older copy over it. Those pages let go of it and open again.
async function alone(id, task) {
  const mine = shown === id, late = new AbortController();
  if (mine) await settle();
  if (!navigator.locks) return task();
  if (mine) leave();
  others?.postMessage('drop ' + id);
  const timer = setTimeout(() => late.abort(), 5000);
  try { return await navigator.locks.request(OPEN + id, { signal: late.signal }, () => { clearTimeout(timer); return task(); }); }
  catch (error) { throw late.signal.aborted ? new Error('This work is open in another tab or window. Close it there, then try again. Nothing was changed.') : error; }
  finally { clearTimeout(timer); if (mine) stay(id); }
}
function begin(me, status) {
  session.me = me; useVault(me);
  let last = Date.now();
  for (const kind of ['pointerdown', 'pointermove', 'keydown', 'wheel']) addEventListener(kind, () => { last = Date.now(); }, { passive: true });
  // A presentation or a live screen can stand for hours without a touch, so it is never interrupted.
  const rest = () => { if (document.querySelector('dialog[open]:not(.ask)')) last = Date.now(); else if (Date.now() - last > REST) { last = Date.now(); signOut(true, false, status); } };
  setInterval(rest, 20_000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) rest(); });
  if (others) others.onmessage = event => { if (event.data === 'out') signOut(false, false, status); else dropped(event); };
}

const dropped = ({ data }) => { if (data === 'drop ' + shown) { abandon(); location.reload(); } };

// Another device's account. Its password is asked before anything here changes.
function bring(ui, file, done) {
  const { element, text, check } = ui, password = passwordBox(element, 'current-password');
  if (file.size > MAX_FILE) throw new Error('This file is too large to be an account.');
  return file.text().then(async words => {
    const { account, kept, when } = readAccount(words), here = (await accounts()).some(x => x.id === account.id), old = here && kept.length && await holdsWork({ id: account.id });
    const agree = check('Replace what this account has kept on this device', () => {});
    ask(ui, 'Bring this account here', 'Bring it here', async () => {
      if (old && !agree.firstChild.checked) throw new Error('This account already has work on this device. Tick the box to replace it, or press Cancel.');
      const me = await openAccount(account, password.value), next = meet((await accounts()).find(x => x.id === account.id), account);
      if (kept.length) await alone(account.id, () => bringWork(me, kept));
      await keepAccounts(all => [...all.filter(x => x.id !== account.id), next]);
      // What this page still holds is older than what was just brought.
      if (kept.length && shown === account.id) abandon();
      await done(account);
    }, text(nameOf(account) + '. ' + (kept.length ? 'With the work that was saved on ' + new Date(when).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' }) + '.' : 'Without any work.') + (here ? ' The newest password, paper and cards of this account stay in use.' : '')), element('label', 'field', 'Password or recovery words of this account', password), showBox(element, password), ...(old ? [agree] : []));
  });
}

// Shown before anything else when somebody has an account here. Work kept without an account stays open to everyone who uses this device, so it says so.
export async function enter(ui, stage) {
  // Nothing on the page may open somebody's work before it is known who is there.
  const shut = [...document.querySelectorAll('.brand, .app-header nav, #account, #feedback')];
  for (const x of shut) x.inert = true;
  try { await gate(ui, stage); } finally { for (const x of shut) x.inert = false; }
  stay(session.me?.id ?? 'none');
  if (others && !session.me) others.onmessage = dropped;
  // People find out too late that a paper is lost or was copied wrong, so twice a year the app asks for a try.
  const record = session.me && (await accounts()).find(x => x.id === session.me.id), last = record && (record.paperTried ?? record.paper);
  if (record && (!last || last < today(Date.now() - 182 * 864e5))) ui.status('Can you still find your recovery paper? Open Account and press “Try it”. It takes a minute.');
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
      const password = passwordBox(element, 'current-password'), form = element('form', 'gate-form'), go = element('button', 'action primary', 'Sign in'), of = () => list.find(x => x.id === chosen), enterAs = me => { begin(me, ui.status); done(); };
      const touch = action('Use fingerprint, face or device PIN', async () => { say(''); try { const record = await now(chosen); if (!record.touch) throw new Error('This was turned off. Use your password.'); enterAs(await openWith(record, await openTouch(record.id, record.touch))); } catch (error) { say(error.message); } });
      const lost = element('div', 'gate-ways', touch, action('I forgot my password', () => forgot(ui, of(), enterAs)));
      const fit = () => { touch.hidden = true; const record = of(); if (record.touch) touchWorks().then(yes => { touch.hidden = !yes || of() !== record; }); };
      const rows = list.map(record => {
        const pick = Object.assign(element('input'), { type: 'radio', name: 'account', value: record.id, checked: record.id === chosen });
        pick.onchange = () => { chosen = record.id; say(''); fit(); password.focus(); };
        return element('label', 'who', pick, element('span', 'who-mark', record.org.trim()[0].toUpperCase()), element('span', '', element('strong', '', record.org), element('small', '', record.role)));
      });
      const people = element('fieldset', 'who-list', element('legend', '', 'Who is working?'), ...rows);
      form.noValidate = true;
      form.append(element('h1', '', 'Sign in'), people, element('label', 'field', 'Password', password), showBox(element, password), alert, go, lost);
      form.onsubmit = async event => {
        event.preventDefault();
        if (go.disabled) return;
        go.disabled = true; go.textContent = 'Opening…'; say('');
        try { enterAs(await openAccount(await now(chosen), password.value)); } catch (error) { say(error.message); go.disabled = false; go.textContent = 'Sign in'; password.select(); }
      };
      stage.replaceChildren(element('div', 'gate', form, element('div', 'gate-else', toolbar(action('Continue without signing in', () => done()), action('Bring an account here', () => box.click())),
        text('Without signing in you see only work that was kept without an account. Everyone who uses this device can see that work.', 'hint'),
        element('details', 'tool', element('summary', '', 'I lost every way in'), text('Without the password, the recovery paper and the helper cards, nobody can open this work. We cannot either. An older account file still opens with the password or the paper of that day.'),
          toolbar(action('Remove the chosen account from this device', async () => {
            const record = list.find(x => x.id === chosen);
            if (!confirm('Remove ' + nameOf(record) + ' and all the work it kept on this device? This cannot be undone.')) return;
            await alone(record.id, () => emptyAccount(record)); await keepAccounts(all => all.filter(x => x.id !== record.id));
            list = await accounts(); if (!list.length) return done(); chosen = list.at(-1).id; show();
          }))), box)));
      fit(); password.focus();
    };
    show();
  });
  delete document.body.dataset.gate;
  stage.replaceChildren();
}

const PROMISE = ['Your figures and slides are encrypted on this device. Others who use it cannot read them.', 'Reports that you lock are signed, so your mission or union can see that they came from you.', 'No email, no phone number and no name of a person. Nothing is sent to us or to any company.'];
const LIMITS = ['It does not protect against someone who watches you type, or who uses the device while you are signed in.', 'It does not protect against a harmful program on the device.', 'If somebody else has already opened your account, a new password does not take back what they saw or copied. Make a new account and tell your office.', 'The office and kind of work of each account can be read before anybody signs in. So can the names of connected files and folders, and any unlocked copy inside them.', 'A browser may clear its storage. Safari can do so after seven days of use without a visit, unless the app is installed. Keep an account file somewhere safe.', 'Files that you download without a lock are not protected.', 'This use of encryption has not been reviewed by a security specialist.'];
const lines = (element, items) => element('ul', 'account-points', ...items.map(x => element('li', '', x)));

export function account(ui) {
  const { element, action, text, toolbar, select, check, card, table, status, download, render } = ui, { me } = session;
  const say = message => status(message, true), button = (label, task, primary) => action(label, async () => { status(''); try { await task(); } catch (error) { say(error.message); } }, primary), field = (label, box, ...more) => element('label', 'field', label, box, ...more);
  const top = (title, words, ...buttons) => element('div', 'page-title', element('div', '', element('h1', '', title), text(words)), toolbar(...buttons));
  const limits = card(element('details', 'tool', element('summary', '', 'What an account does not do'), lines(element, LIMITS)));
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
  // The secrets of the account are never kept open, so whoever changes a way in shows first that they may.
  const prove = record => { const box = passwordBox(element, 'current-password'); return { boxes: [field('Your password now', box), ...(record.touch ? [text('Or leave it empty to use your fingerprint, face or device PIN.', 'hint')] : [])], text: async () => record.touch && !box.value ? openTouch(me.id, record.touch) : (await secretsOf(record, box.value)).text }; };
  const ways = element('div', 'ways-in');
  async function showWays() {
    const record = await mine(), canTouch = await touchWorks(), count = 1 + Boolean(record.helpers) + Boolean(record.touch), row = (title, told, ...buttons) => element('li', '', element('div', '', element('strong', '', title), text(told, 'hint')), toolbar(...buttons));
    const tried = day => day ? ' Last tried on ' + sayDate(day) + '.' : ' Not tried yet.';
    ways.replaceChildren(
      ...(record.recovered ? [text('The password was replaced with a recovery paper or helper cards on ' + sayDate(record.recovered) + '. If that was not you, change the password and make new papers now.', 'callout')] : []),
      text(count > 1 ? 'You have ' + count + ' ways back in.' : 'You have one way back in. Make the helper cards too, so that one lost paper is not the end.'),
      element('ul', 'way-list', row('Password', 'Open Knots signs you out after 30 minutes without a touch. A presentation or live screen is never interrupted.', changeNow),
        row('Recovery paper', (record.paper ? 'Made on ' + sayDate(record.paper) + '.' : 'Made with this account.') + tried(record.paperTried), button('Try it', () => tryWay(record, 'paper')), button('New paper', () => newPaper(record))),
        row('Three helper cards', record.helpers ? 'Made on ' + sayDate(record.helpers.made) + '. Any two open your account.' + tried(record.helpers.tried) : 'Give a card to three people you trust. Any two of them can bring you back with a phone call. One alone cannot.', ...(record.helpers ? [button('Try them', () => tryWay(record, 'helpers'))] : []), button(record.helpers ? 'New cards' : 'Make the cards', () => newCards(record), !record.helpers)),
        row('Fingerprint, face or device PIN', record.touch ? 'On for this device. Everyone who can unlock this device in that way can open your account.' : canTouch ? 'Opens your account on this device without typing. Only for a device that nobody else can unlock.' : 'Not possible here. It needs the web edition and a device with a screen lock that supports it.',
          ...(record.touch ? [button('Turn it off', async () => { await change({ touch: undefined }); status('Turned off. You can also delete the passkey named Open Knots in the settings of your device.'); await showWays(); })] : canTouch ? [button('Turn it on', () => { const proof = prove(record); ask(ui, 'Use fingerprint, face or device PIN', 'Turn it on', async () => { await change({ touch: await addTouch(me.id, nameOf(me), await proof.text()) }); status('Turned on for this device. Keep your password and your paper, because a new device does not have this.'); await showWays(); }, ...proof.boxes, text('Do not turn this on when other people can unlock this device.', 'hint')); })] : []))));
  }
  const newer = ' Download a new account file too, and delete the older ones: they still open in the old way.';
  function newPaper(record) {
    const proof = prove(record);
    ask(ui, 'Make a new recovery paper', 'Next', async () => {
      const spare = madePassword(), again = await lock(await proof.text(), spare);
      showPaper(ui, me, spare, 'Finish', async () => { await change({ spare: again, paper: today(), paperTried: undefined, changed: Date.now() }); status('The new paper counts from now on. Destroy the old one.' + newer); await showWays(); }, 'These words open your account if you forget the password. The old paper stops working when you finish.');
    }, ...proof.boxes);
  }
  function newCards(record) {
    const proof = prove(record);
    ask(ui, 'Make three helper cards', 'Next', async () => {
      const { cards, secret } = await makeCards(), locked = await lock(await proof.text(), secret), given = check('I printed or wrote all three cards', () => {});
      const sheet = () => print(element, ...cards.map((words, i) => element('section', 'helper-card', madeWith(), element('h1', '', 'Helper card ' + (i + 1) + ' of 3'), element('p', '', 'For ' + nameOf(me) + ' · ' + sayDate(today())), wordsLine(element, words),
        element('p', '', 'Somebody trusts you with this card. Keep it safe and tell nobody the words. If that person forgets their password, they call you. Be sure that it is really them, by their voice and by a question that only they can answer. Then read the five words, letter by letter if needed.'), element('p', '', 'This card alone opens nothing. If you lose it, tell them, so that they can make new cards.'))));
      ask(ui, 'Your three helper cards', 'Finish', async () => {
        if (!given.firstChild.checked) throw new Error('Print or write the cards first, then tick the box. They are shown only once.');
        await change({ helpers: { locked, made: today() }, changed: Date.now() }); status('The cards count from now on. Give each one to a different person.' + newer); await showWays();
      }, element('div', 'cards-shown', ...cards.map((words, i) => element('p', '', element('strong', '', 'Card ' + (i + 1)), element('span', '', words)))), toolbar(action('Print the cards', sheet)),
      text('Choose three people who are not in one house, such as a family member, an elder and a friend. Two of them together, with your device or your account file, could open your work, so choose people you trust.', 'hint'), given);
    }, ...proof.boxes, text(record.helpers ? 'The old cards stop working when you finish.' : 'Your helpers need no app and no account. They only keep a card.', 'hint'));
  }
  function tryWay(record, way) {
    const box = wordBox(element), cards = cardBoxes(ui);
    ask(ui, way === 'paper' ? 'Try your recovery paper' : 'Try two helper cards', 'Try', async () => {
      record = await now(me.id);
      const found = await secretsOf(record, way === 'paper' ? paperWords(box.value) || ' ' : await cards.secret()).catch(error => { throw way === 'paper' ? new Error('These words do not open your account. Look at each letter. If the paper is wrong, make a new one now.') : error; });
      if (found.way !== way) throw new Error('This is your password, not your recovery paper.');
      await change(way === 'paper' ? { paperTried: today() } : { helpers: { ...record.helpers, tried: today() } }); status(way === 'paper' ? 'Your recovery paper works.' : 'These two cards work.'); await showWays();
    }, ...(way === 'paper' ? [field('The four words of your recovery paper', box)] : cards.fields), text('This only tests them. Nothing changes.', 'hint'));
  }
  showWays().catch(error => say(error.message));
  const safe = element('div', 'ways-in', text('See for yourself what is protected here and what is left for you to do. The check runs on this device and sends nothing.'));
  async function checkSafety() {
    const record = await mine(), view = await outsideView(me), kept = await navigator.storage?.persisted?.(), away = new Set(performance.getEntriesByType('resource').map(x => new URL(x.name)).filter(x => !/^(data|blob):/.test(x.protocol) && x.origin !== location.origin).map(x => x.origin)), ways = 1 + Boolean(record.helpers) + Boolean(record.touch), month = today(Date.now() - 31 * 864e5);
    const said = (good, title, told) => element('li', good ? 'good' : 'todo', element('strong', '', (good ? 'Good: ' : 'To do: ') + title), text(told, 'hint'));
    safe.replaceChildren(element('ul', 'way-list safety',
      view.count === view.sealed ? said(true, 'your work is locked on this device', view.count ? 'All ' + view.count + ' things that this account keeps are encrypted. This is how one of them begins for somebody without your password: ' + view.piece : 'Nothing is kept in this account yet. What you make will be encrypted.') : said(false, 'some work is not locked', (view.count - view.sealed) + ' of ' + view.count + ' things are not encrypted. Please send feedback about this.'),
      ...(view.open.length ? [said(true, 'only names of connected files can be read', 'The browser needs the link to a connected file or folder, so others who use this device can read its name: ' + view.open.join(', ') + '. Your files themselves are as open as the place where you keep them.')] : []),
      away.size ? said(false, 'this page loaded something from another address', [...away].join(', ') + '. Open Knots never does this by itself. A browser extension may have done it.') : said(true, 'this page loaded nothing from another address', 'Everything on this page came from the app. A browser extension can still read what you see, so use only extensions that you trust.'),
      record.paperTried ? said(true, 'your recovery paper works', 'You tried it on ' + sayDate(record.paperTried) + '.') : said(false, 'try your recovery paper', 'You have not tried it yet, so a wrong letter on it would not be noticed.'),
      ways > 1 ? said(true, 'you have ' + ways + ' ways back in', 'One lost paper is not the end.') : said(false, 'make a second way back in', 'With the paper alone, one fire or one lost bag can close your account for good.'),
      record.filed > month ? said(true, 'you have a recent copy', 'You downloaded your account file on ' + sayDate(record.filed) + '.') : said(false, 'download your account file', (record.filed ? 'The last one is from ' + sayDate(record.filed) + '.' : 'You have none with your work in it.') + (record.filed ? ' If this device breaks, only that file is left.' : ' If this device breaks, the work on it is gone.')),
      kept ? said(true, 'the browser keeps your work', 'It promised not to clear it by itself when space runs out.') : said(false, 'the browser may clear your work', 'It has not promised to keep it when space runs out. Installing the app often helps. Keep an account file too.')),
      text('This check cannot see a harmful program on the device or somebody who knows your password. No security specialist outside the project has reviewed Open Knots yet.', 'hint'), toolbar(button('Check again', checkSafety)));
  }
  const changeNow = button('Change password', async () => {
          const record = await mine(), proof = prove(record), secret = newPassword(ui, 'Your ways back in stay the same.', () => me.org);
          ask(ui, 'Change password', 'Change it', async () => { const password = secret.password(); await change({ locked: await lock(await proof.text(), password), changed: Date.now() }); status('Password changed. Older account files still open with the old password, so delete them and download a new one.'); }, ...proof.boxes, secret.boxes);
        }), removeNow = button('Remove from this device', async () => {
          if (!confirm('Remove this account and all the work it kept on this device? Without an account file it cannot be brought back.')) return;
          await alone(me.id, () => emptyAccount(me)); await keepAccounts(all => all.filter(x => x.id !== me.id)); abandon(); location.reload();
        });
  const checkNow = button('Check my protection', async () => { await checkSafety(); checkNow.hidden = true; });
  const above = ORDER.indexOf(me.level) > 0 ? 'Churches and offices below you, or workers in your office, send you a request file.' : 'Another worker in your church can send you a request file.';
  const withWork = check('Take my work with me', () => {}); withWork.firstChild.checked = true;
  return [top('Account', nameOf(me), button('Sign out', () => signOut())),
    element('div', 'account-grid',
      card(element('h2', '', 'Confirmed by your office'), ...(me.card ? [text((me.card.until < today() ? 'Your confirmation by ' + nameOf(me.card.by) + ' ended on ' : 'Confirmed by ' + nameOf(me.card.by) + ' until ') + sayDate(me.card.until) + '.', 'callout')] : [text('Your reports are signed already. A confirmation tells others whose signature it is.' + (me.level === 'union' ? ' A union is the highest level here, so only another worker in your office can confirm you. Your missions do not need it.' : ''))]),
        element('ol', 'account-steps', element('li', '', 'Download the request and send it to ' + (me.level === 'union' ? 'that worker.' : 'the office above you.')), element('li', '', 'They call you. Read them these four words: ', words), element('li', '', 'Open the file that they send back.')),
        toolbar(button('Download the request', async () => { download(fileOf(me, '.request.json'), json(await askForCard(me))); status('Request downloaded. Send it by chat or email, without the four words.'); }, !me.card), button('Open the confirmation', () => cardBox.click())), cardBox),
      card(element('h2', '', 'Password and ways back in'), ways),
      Object.assign(card(element('h2', '', 'Is my work safe?'), safe, toolbar(checkNow)), { id: 'my-safety' }),
      card(element('h2', '', 'Accounts that you confirmed'), text(above), held, toolbar(button('Confirm an account', () => askBox.click())), askBox),
      card(element('h2', '', 'Use it on another device'), text('Download your account file and put it in your own Google Drive, OneDrive or a USB stick. On the other device choose “Bring an account here”. Your cloud service cannot read what is inside.'), withWork,
        toolbar(button('Download my account file', async () => { if (!await settle()) throw new Error(LOST + ' An account file would not have them, so none was made. Try again.'); download('KEEP-' + fileOf(me, '-account.json'), accountFile(await mine(), withWork.firstChild.checked ? await sealedWork(me) : [])); if (withWork.firstChild.checked) await change({ filed: today() }); status('Account file downloaded. Work done after this is not in it.'); }), removeNow), text('The two devices do not follow each other by themselves. Bring the newest file when you change devices.', 'hint'))),
    limits];
}

function create(ui) {
  const { element, text, select, check, download } = ui, org = Object.assign(element('input', 'action'), { autocomplete: 'organization', maxLength: 80 }), secret = newPassword(ui, 'Next you get a recovery paper, in case you forget it.', () => org.value);
  let role = ROLES[0], level = 'church';
  const move = check('Move the work on this device into this account', () => {}); move.firstChild.checked = true;
  holdsWork(null).then(has => { move.hidden = !has; });
  ask(ui, 'Make an account', 'Next', async () => {
    if (!org.value.trim()) throw new Error('Type the name of your church or office.');
    const spare = madePassword(), record = await makeAccount({ role, org: org.value, level }, secret.password(), spare);
    Object.assign(record, { paper: today(), changed: Date.now() });
    showPaper(ui, record, spare, 'Finish', async () => {
      await settle(); await keepAccounts(all => [...all.filter(x => x.id !== record.id), record]);
      if (!move.hidden && move.firstChild.checked) { const me = await openAccount(record, spare); await alone('none', () => moveIn(me)); }
      download('KEEP-' + fileOf(record, '-account.json'), accountFile(record));
      // The download gets a moment to start before the page opens again.
      if (!move.hidden && move.firstChild.checked) abandon();
      setTimeout(() => signOut(), 700);
      return false;
    }, 'These words open your account if you forget the password. They are shown only once. After this an account file is downloaded. Keep it too, then sign in for the first time.');
  }, select('Your work', ROLES.map(x => [x, x]), role, value => { role = value; }), select('Level', Object.entries(LEVELS), level, value => { level = value; }), element('label', 'field', 'Name of your church or office', org), text('Do not write the name of a person.', 'hint'), secret.boxes, move);
}
