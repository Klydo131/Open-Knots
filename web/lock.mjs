// Locks a backup with a password, using only the encryption built into the browser. The password is never stored and cannot be recovered.
// The key comes from the password by PBKDF2 (SHA-256, 600,000 rounds, a new salt each time). AES-256-GCM hides the text and notices any change to it.
export const LOCKED = 'open-knots-locked', MIN_PASSWORD = 12, MAX_LOCKED_BYTES = 6_000_000;
const ROUNDS = 600_000, HEAD = new TextEncoder().encode(LOCKED + ' 1');

const write = bytes => { let text = ''; for (let i = 0; i < bytes.length; i += 8192) text += String.fromCharCode(...bytes.subarray(i, i + 8192)); return btoa(text); };
const read = text => Uint8Array.from(atob(text), letter => letter.charCodeAt(0));
async function keyFrom(password, salt) {
  if (!globalThis.crypto?.subtle) throw new Error('This browser cannot lock or unlock files. Open the app in an up-to-date Chrome, Edge, Firefox or Safari.');
  // The same letters can be typed in two ways, such as ñ on a phone and on a computer.
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(password.normalize('NFC')), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: ROUNDS }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}

export async function lock(text, password) {
  if ([...password].length < MIN_PASSWORD) throw new Error('Use at least ' + MIN_PASSWORD + ' characters. Four or more unrelated words are easy to remember.');
  const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
  const data = await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: HEAD }, await keyFrom(password, salt), new TextEncoder().encode(text));
  return JSON.stringify({ format: LOCKED, schemaVersion: 1, salt: write(salt), iv: write(iv), data: write(new Uint8Array(data)) }) + '\n';
}

// The locked parts of a file, or null when it is not a locked file.
export function lockedParts(text) {
  let file;
  try { file = JSON.parse(text); } catch { return null; }
  if (file?.format !== LOCKED) return null;
  if (file.schemaVersion !== 1) throw new Error('This backup was locked by a newer Open Knots. Update the app first.');
  try {
    const [salt, iv, data] = [file.salt, file.iv, file.data].map(read);
    if (salt.length === 16 && iv.length === 12 && data.length >= 16) return { salt, iv, data };
  } catch { /* Said below. */ }
  throw new Error('This locked backup is damaged.');
}

export async function unlock({ salt, iv, data }, password) {
  const key = await keyFrom(password, salt);
  try { return new TextDecoder('utf-8', { fatal: true }).decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv, additionalData: HEAD }, key, data)); }
  catch { throw new Error('The password is wrong, or the file is damaged.'); }
}
