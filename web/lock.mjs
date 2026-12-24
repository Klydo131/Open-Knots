// Locks a file with a password, using only the encryption built into the browser. The password is never stored and cannot be recovered.
// The key comes from the password by PBKDF2 (SHA-256, 600,000 rounds, a new salt each time). AES-256-GCM hides the text and notices any change to it.
export const LOCKED = 'open-knots-locked', MIN_PASSWORD = 15, SAMPLE_PASSWORD = 'mangga ulan bato bangka', MAX_LOCKED_BYTES = 6_000_000;
const ROUNDS = 600_000, HEAD = new TextEncoder().encode(LOCKED + ' 1');

// Newer browsers do this by themselves, much faster. Otherwise groups of three bytes become whole letters, so the pieces can simply be joined.
const write = bytes => { if (bytes.toBase64) return bytes.toBase64(); const parts = []; for (let i = 0; i < bytes.length; i += 24576) parts.push(btoa(String.fromCharCode(...bytes.subarray(i, i + 24576)))); return parts.join(''); };
const read = text => { if (Uint8Array.fromBase64) return Uint8Array.fromBase64(text); const raw = atob(text), bytes = new Uint8Array(raw.length); for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i); return bytes; };

// Whoever has the file can guess for as long as they like, so a password that is easy to guess is refused.
// Verses, songs and sayings that many of us know by heart are among the first things that somebody would try. So are the name of the app and of the office.
const KNOWN = ['thelordismyshepherd', 'ishallnotwant', 'forgodsolovedtheworld', 'inthebeginningwastheword', 'inthebeginninggodcreated', 'jesuslovesme', 'thisiknow', 'amazinggrace', 'howsweetthesound', 'icandoallthings', 'throughchrist', 'bestillandknowthatiamgod', 'godislove', 'godisgood', 'allthetime', 'jesusiscoming', 'jesussaves', 'comingsoon', 'hallelujah', 'lifteduptrumpets', 'wehavethishope', 'praisethelord', 'praisegod', 'godbless', 'ourfather', 'whoartinheaven', 'amanamin', 'sumasalangitka', 'angpanginoonayakingpastol', 'angpanginoonangakingpastol', 'diyosaypagibig', 'salamatsadiyos', 'salamatpanginoon', 'purihinangpanginoon', 'mahalkita', 'iloveyou', 'correcthorsebatterystaple',
  'seventhdayadventist', 'seventhday', 'openknots', 'password', 'adventist', 'qwertyuiop', 'qwerty', 'asdfghjkl', 'zxcvbnm', 'letmein', 'welcome', 'sabbath', 'church', 'mission', 'union', 'conference', 'district', 'treasurer', 'clerk', 'pastor', 'secretary', 'philippines', 'pilipinas', 'jesus', 'christ', 'abcdefgh', 'admin'];
export function tooEasy(password, around = '') {
  const letters = value => value.normalize('NFC').toLowerCase().replace(/[^\p{L}\p{N}]/gu, ''), plain = letters(password);
  if ([...password].length < MIN_PASSWORD) return 'Use at least ' + MIN_PASSWORD + ' characters. Four or more unrelated words are easy to remember.';
  if (plain === letters(SAMPLE_PASSWORD)) return 'This is the password of the sample, so everyone knows it. Choose another one.';
  // What is left when everything that can be guessed is taken out, digits too.
  let rest = plain;
  for (const known of [...around.split(/\s+/).map(letters).filter(x => x.length > 3), ...KNOWN]) rest = rest.replaceAll(known, '');
  if (rest !== plain && rest.replace(/\d/g, '').length < 8) return 'This password is easy to guess, because it is built from words that many people would try first. Four or more unrelated words are better.';
  if (new Set(plain).size < 6 || /^(.{1,8})\1+$/u.test(plain) || /^\d+$/.test(plain)) return 'This password is easy to guess. Four or more unrelated words are better.';
  return '';
}
// Each syllable is as likely as any other: a random byte that is not a place in the list is thrown away.
export const SYLLABLES = [...'aeiou'].flatMap(v => [...'bdfghklmnprstv'].map(c => c + v));
const anySyllable = () => { for (;;) { const [n] = crypto.getRandomValues(new Uint8Array(1)); if (n < SYLLABLES.length) return SYLLABLES[n]; } };
// Four made-up words that can be read out over the phone, such as “bakodu simela rotuni genavo”. 70 syllables to the power of 12 is about 2 to the power of 73.
// Some made-up words are rude ones in Filipino or English.
export const isRude = words => /puta|puki|pepe|titi|tite|suso|bobo|gago|tanga|kiki|tae|shit|fuk|dik|kok|negro|rape/.test(words.replaceAll(' ', ''));
export function madePassword() {
  for (;;) {
    const words = Array.from({ length: 4 }, () => Array.from({ length: 3 }, anySyllable).join('')).join(' ');
    if (!isRude(words)) return words;
  }
}

// A key that this browser can use and keep, but that nobody can read out of it. Without a salt it is a new one, and the password must be long enough.
export async function keyFor(password, salt) {
  if (!globalThis.crypto?.subtle) throw new Error('This browser cannot lock or unlock files. Open the app in an up-to-date Chrome, Edge, Firefox or Safari.');
  if (!salt && [...password].length < MIN_PASSWORD) throw new Error('Use at least ' + MIN_PASSWORD + ' characters.');
  salt ??= crypto.getRandomValues(new Uint8Array(16));
  // The same letters can be typed in two ways, such as ñ on a phone and on a computer.
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(password.normalize('NFC')), 'PBKDF2', false, ['deriveKey']);
  return { salt, key: await crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: ROUNDS }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']) };
}
export async function lockWith({ key, salt }, text) {
  const iv = crypto.getRandomValues(new Uint8Array(12)), data = await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: HEAD }, key, new TextEncoder().encode(text));
  return JSON.stringify({ format: LOCKED, schemaVersion: 1, salt: write(salt), iv: write(iv), data: write(new Uint8Array(data)) }) + '\n';
}
export async function unlockWith({ key }, { iv, data }) {
  try { return new TextDecoder('utf-8', { fatal: true }).decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv, additionalData: HEAD }, key, data)); }
  catch { throw new Error('The password is wrong, or the file is damaged.'); }
}
export const lock = async (text, password) => lockWith(await keyFor(password), text);
export const unlock = async (parts, password) => unlockWith(await keyFor(password, parts.salt), parts);
export { write as toText, read as fromText };
export const sameSalt = (a, b) => a.length === b.length && a.every((n, i) => n === b[i]);

// The locked parts of a file, or null when it is not a locked file. The format comes first, so a large project is not read twice to find out.
export function lockedParts(text) {
  if (!text.slice(0, 200).includes(LOCKED)) return null;
  let file;
  try { file = JSON.parse(text); } catch { throw new Error('This locked file is damaged.'); }
  if (file?.format !== LOCKED) return null;
  if (file.schemaVersion !== 1) throw new Error('This file was locked by a newer Open Knots. Update the app first.');
  try {
    const [salt, iv, data] = [file.salt, file.iv, file.data].map(read);
    if (salt.length === 16 && iv.length === 12 && data.length >= 16) return { salt, iv, data };
  } catch { /* Said below. */ }
  throw new Error('This locked file is damaged.');
}

// A report for the Union board travels as one locked file, with its own name, contents and the time it was saved inside.
// Without that time, locking an old report today would make it look newer than a later correction.
// Browsers and synced folders add words to a second copy, such as “North.locked (1).json”.
export const LOCKED_REPORT = /\.locked\b[^/]*\.json$/i;
export const lockedName = name => name.replace(/\.(csv|xlsx)$/i, '') + '.locked.json';
// "sign" is there when somebody is signed in. The signature is inside, so only who opens the report learns who sent it.
const packed = async (name, bytes, when, sign, to) => {
  const data = new Uint8Array(bytes);
  if (sign) when ??= Date.now();
  return JSON.stringify({ name, when, data: write(data), ...(sign && { signed: await sign({ name, when, to, data }) }) });
};
export const lockReport = async (name, bytes, password, when, sign) => lock(await packed(name, bytes, when, sign, ''), password);
// Tries the passwords in turn, or the opened mailboxes. Null means that none of them opens it.
// A moment that a calendar can show. The number comes from a file, so it may be anything.
export const isTime = when => Number.isInteger(when) && when >= 0 && when <= 8.64e15;
export async function openReport(text, secrets) {
  const sealed = text.slice(0, 200).includes(SEALED), parts = sealed ? null : lockedParts(text);
  if (!parts && !sealed) throw new Error('This is not a locked report from Open Knots.');
  for (const password of sealed ? [0] : secrets.filter(x => typeof x === 'string')) {
    const [plain, to] = sealed ? await openSealed(text, secrets.filter(x => x.secret)) : [await unlock(parts, password).catch(() => null), ''];
    if (plain === null) continue;
    try {
      const { name, when, data, signed } = JSON.parse(plain);
      if (typeof name === 'string' && name.length <= 255 && /\.(csv|xlsx)$/i.test(name)) return { name, bytes: read(data), ...(isTime(when) && { when }), ...(signed && { signed, to }) };
    } catch { /* Said below. */ }
    throw new Error('This locked file does not hold an Excel or CSV report.');
  }
  return null;
}

// A mailbox. Everyone may have its open half, which can only lock. Only the office has the other half, which opens, and that one is kept behind a password.
// So many churches can send to one mission without a password for each. This uses P-256 key agreement with a new key for every file, HKDF (SHA-256) and AES-256-GCM.
// It proves who can read a file. Who sent it is only known when the sender was signed in: see card.mjs.
export const MAILBOX = 'open-knots-mailbox', SEALED = 'open-knots-sealed';
const CURVE = { name: 'ECDH', namedCurve: 'P-256' }, SEALED_HEAD = new TextEncoder().encode(SEALED + ' 1');
const join = (...parts) => { const all = new Uint8Array(parts.reduce((n, p) => n + p.length, 0)); let at = 0; for (const p of parts) { all.set(p, at); at += p.length; } return all; };
async function sharedKey(mine, theirs, from, to, use) {
  const secret = await crypto.subtle.importKey('raw', await crypto.subtle.deriveBits({ name: 'ECDH', public: theirs }, mine, 256), 'HKDF', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'HKDF', hash: 'SHA-256', salt: join(from, to), info: SEALED_HEAD }, secret, { name: 'AES-GCM', length: 256 }, false, [use]);
}
// The name stands inside sentences that people trust, so it can hold no quotes, line breaks or invisible signs.
export const mailboxName = name => name.length <= 80 && /^[\p{L}\p{M}\p{N}][\p{L}\p{M}\p{N} .,'&()\/-]*$/u.test(name);
export async function makeMailbox(name, password) {
  if (!mailboxName(name)) throw new Error('Write the name with letters, numbers and simple signs only, at most 80.');
  const pair = await crypto.subtle.generateKey(CURVE, true, ['deriveBits']), key = write(new Uint8Array(await crypto.subtle.exportKey('raw', pair.publicKey)));
  return { open: JSON.stringify({ format: MAILBOX, schemaVersion: 1, name, key }) + '\n', key: await lock(JSON.stringify({ format: MAILBOX, name, key, secret: write(new Uint8Array(await crypto.subtle.exportKey('pkcs8', pair.privateKey))) }), password) };
}
export async function readMailbox(text) {
  let box; try { box = JSON.parse(text); } catch { /* Said below. */ }
  if (box?.format === LOCKED) throw new Error('This is the key of a mailbox or another locked file. Ask the office for the file that ends in “.mailbox.json”.');
  try {
    if (box.format !== MAILBOX || box.schemaVersion !== 1 || typeof box.name !== 'string' || !box.name.trim()) throw 0;
    await crypto.subtle.importKey('raw', read(box.key), CURVE, false, []);
    if (!mailboxName(box.name.trim())) throw 0;
    return { name: box.name.trim(), key: box.key };
  } catch { throw new Error('This is not a mailbox from Open Knots.'); }
}
// The same four words on both ends of the phone mean that nobody swapped the mailbox on the way.
export async function mailboxWords({ name, key }) {
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', join(new TextEncoder().encode(MAILBOX + '\n' + name + '\n'), read(key))));
  return Array.from({ length: 4 }, (_, w) => Array.from({ length: 3 }, (_, s) => { const n = (hash[(w * 3 + s) * 2] * 256 + hash[(w * 3 + s) * 2 + 1]) % 70; return 'bdfghklmnprstv'[n % 14] + 'aeiou'[Math.floor(n / 14)]; }).join('')).join(' ');
}
export async function openMailbox(text, password) {
  const parts = lockedParts(text), box = parts && JSON.parse(await unlock(parts, password));
  if (box?.format !== MAILBOX || !box.secret) throw new Error('This is not the key of a mailbox.');
  return { name: box.name, key: box.key, secret: await crypto.subtle.importKey('pkcs8', read(box.secret), CURVE, false, ['deriveBits']) };
}
export async function sealReport(name, bytes, box, when, sign) {
  const to = read(box.key), pair = await crypto.subtle.generateKey(CURVE, false, ['deriveBits']), from = new Uint8Array(await crypto.subtle.exportKey('raw', pair.publicKey)), iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await sharedKey(pair.privateKey, await crypto.subtle.importKey('raw', to, CURVE, false, []), from, to, 'encrypt');
  const data = await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: SEALED_HEAD }, key, new TextEncoder().encode(await packed(name, bytes, when, sign, box.key)));
  return JSON.stringify({ format: SEALED, schemaVersion: 1, from: write(from), iv: write(iv), data: write(new Uint8Array(data)) }) + '\n';
}
async function openSealed(text, boxes) {
  let from, iv, data, theirs;
  try { const file = JSON.parse(text); if (file.schemaVersion !== 1) throw 0; [from, iv, data] = [file.from, file.iv, file.data].map(read); theirs = await crypto.subtle.importKey('raw', from, CURVE, false, []); if (iv.length !== 12) throw 0; } catch { throw new Error('This locked file is damaged, or was made by a newer Open Knots.'); }
  for (const box of boxes) try {
    return [new TextDecoder('utf-8', { fatal: true }).decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv, additionalData: SEALED_HEAD }, await sharedKey(box.secret, theirs, from, read(box.key), 'decrypt'), data)), box.key];
  } catch { /* Another mailbox may open it. */ }
  return [null, ''];
}
