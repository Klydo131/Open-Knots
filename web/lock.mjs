// Locks a file with a password, using only the encryption built into the browser. The password is never stored and cannot be recovered.
// The key comes from the password by PBKDF2 (SHA-256, 600,000 rounds, a new salt each time). AES-256-GCM hides the text and notices any change to it.
export const LOCKED = 'open-knots-locked', MIN_PASSWORD = 12, MAX_LOCKED_BYTES = 6_000_000;
const ROUNDS = 600_000, HEAD = new TextEncoder().encode(LOCKED + ' 1');

// Newer browsers do this by themselves, much faster. Otherwise groups of three bytes become whole letters, so the pieces can simply be joined.
const write = bytes => { if (bytes.toBase64) return bytes.toBase64(); const parts = []; for (let i = 0; i < bytes.length; i += 24576) parts.push(btoa(String.fromCharCode(...bytes.subarray(i, i + 24576)))); return parts.join(''); };
const read = text => { if (Uint8Array.fromBase64) return Uint8Array.fromBase64(text); const raw = atob(text), bytes = new Uint8Array(raw.length); for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i); return bytes; };

// A key that this browser can use and keep, but that nobody can read out of it. Without a salt it is a new one, and the password must be long enough.
export async function keyFor(password, salt) {
  if (!globalThis.crypto?.subtle) throw new Error('This browser cannot lock or unlock files. Open the app in an up-to-date Chrome, Edge, Firefox or Safari.');
  if (!salt && [...password].length < MIN_PASSWORD) throw new Error('Use at least ' + MIN_PASSWORD + ' characters. Four or more unrelated words are easy to remember.');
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

// A report for the Union board travels as one locked file, with its own name and contents inside.
export const LOCKED_REPORT = /\.locked\.json$/i;
export const lockedName = name => name.replace(/\.(csv|xlsx)$/i, '') + '.locked.json';
export const lockReport = async (name, bytes, password) => lock(JSON.stringify({ name, data: write(new Uint8Array(bytes)) }), password);
// Tries the passwords in turn. Null means that none of them opens it.
export async function openReport(text, passwords) {
  const parts = lockedParts(text);
  if (!parts) throw new Error('This is not a locked report from Open Knots.');
  for (const password of passwords) {
    const plain = await unlock(parts, password).catch(() => null);
    if (plain === null) continue;
    try {
      const { name, data } = JSON.parse(plain);
      if (/\.(csv|xlsx)$/i.test(name)) return { name, bytes: read(data) };
    } catch { /* Said below. */ }
    throw new Error('This locked file does not hold an Excel or CSV report.');
  }
  return null;
}
