// The ways back into an account when the password is forgotten: a paper, two of three helper cards, or the lock of the device itself.
import { SYLLABLES, isRude } from './lock.mjs';

// Capitals, spaces and signs do not matter when words are read out and typed again.
const letters = value => value.normalize('NFC').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
const inWords = plain => plain.match(/.{1,6}/g)?.join(' ') ?? '';
export const paperWords = value => { const plain = letters(value); return /^(?:[bdfghklmnprstv][aeiou]){12}$/.test(plain) ? inWords(plain) : ''; };

// Three cards, and any two of them give the secret back (Shamir, 1979). One card alone says nothing about it: every secret fits it equally well.
// Counting is done byte by byte in the field of 256 numbers that AES uses.
function times(a, b) { let sum = 0; for (; b; b >>= 1) { if (b & 1) sum ^= a; a = a << 1 ^ (a & 128 ? 0x11b : 0); } return sum; }
const over = a => { for (let b = 1; ; b++) if (times(a, b) === 1) return b; };
const SIZE = 9, random = n => crypto.getRandomValues(new Uint8Array(n));
const secretOf = bytes => 'helpers ' + Array.from(bytes, n => n.toString(16).padStart(2, '0')).join('');
// A card is one number of 91 bits: which card (2), which set (6), its share (72) and a check (11) that finds a wrong letter. Fifteen syllables hold it.
const check = async (head, share) => { const [a, b] = new Uint8Array(await crypto.subtle.digest('SHA-256', new Uint8Array([1, head, ...share]))); return a << 3 | b >> 5; };
async function write(place, set, share) {
  const head = place << 6 | set;
  let n = BigInt(head), out = '';
  for (const byte of share) n = n << 8n | BigInt(byte);
  n = n << 11n | BigInt(await check(head, share));
  for (let i = 0; i < 15; i++) { out = SYLLABLES[Number(n % 70n)] + out; n /= 70n; }
  return inWords(out);
}
async function readCard(value, which) {
  const plain = letters(value), parts = plain.match(/../g) ?? [];
  if (plain.length !== 30) throw new Error(which + ' needs its five words of six letters. ' + (plain ? 'There are ' + plain.length + ' letters now, not 30.' : 'Type them first.'));
  let n = 0n;
  for (const [i, part] of parts.entries()) { const at = SYLLABLES.indexOf(part); if (at < 0) throw new Error(which + ': look at word ' + (Math.floor(i / 3) + 1) + ' again. “' + part + '” is never on a card.'); n = n * 70n + BigInt(at); }
  const sum = Number(n & 2047n), share = new Uint8Array(SIZE); n >>= 11n;
  for (let i = SIZE - 1; i >= 0; i--) { share[i] = Number(n & 255n); n >>= 8n; }
  const head = Number(n), place = head >> 6;
  if (n > 255n || !place || await check(head, share) !== sum) throw new Error(which + ' has a wrong letter somewhere. Ask for the words again.');
  return { place, set: head & 63, share };
}
export async function makeCards() {
  for (;;) {
    const secret = random(SIZE), slope = random(SIZE), [set] = random(1);
    const cards = await Promise.all([1, 2, 3].map(place => write(place, set & 63, secret.map((n, i) => n ^ times(slope[i], place)))));
    if (!cards.some(isRude)) return { cards, secret: secretOf(secret) };
  }
}
export async function joinCards(first, second) {
  const [a, b] = [await readCard(first, 'The first card'), await readCard(second, 'The second card')];
  if (a.place === b.place) throw new Error('This is the same card twice. Ask another helper.');
  if (a.set !== b.set) throw new Error('These cards were not made together. One of them is old.');
  const down = over(a.place ^ b.place);
  return secretOf(a.share.map((n, i) => times(times(n, b.place) ^ times(b.share[i], a.place), down)));
}

// The fingerprint, the face or the PIN of the device (WebAuthn with the PRF extension). The device gives the same secret each time, only after it knows the person.
// Browsers allow this only at a secure address with a name, not in a file and not at 127.0.0.1.
export const touchWorks = async () => {
  const { protocol, hostname } = globalThis.location ?? {};
  if (protocol !== 'https:' && hostname !== 'localhost' || !globalThis.PublicKeyCredential) return false;
  return PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable().catch(() => false);
};
const refused = error => { throw error.name === 'NotAllowedError' ? new Error('The device did not confirm that it is you. Try again, or use your password.') : error; };
async function touchKey({ id, salt }, use) {
  const got = await navigator.credentials.get({ publicKey: { challenge: random(32), allowCredentials: [{ type: 'public-key', id, transports: ['internal'] }], userVerification: 'required', extensions: { prf: { eval: { first: salt } } } } }).catch(refused);
  const secret = got.getClientExtensionResults().prf?.results?.first;
  if (!secret) throw new Error('This device cannot open an account in this way. Use your password.');
  return crypto.subtle.deriveKey({ name: 'HKDF', hash: 'SHA-256', salt: new Uint8Array(), info: new TextEncoder().encode('open-knots-touch 1') }, await crypto.subtle.importKey('raw', secret, 'HKDF', false, ['deriveKey']), { name: 'AES-GCM', length: 256 }, false, [use]);
}
const bound = id => new TextEncoder().encode('open-knots-touch ' + id);
export async function addTouch(account, name, secrets) {
  const made = await navigator.credentials.create({ publicKey: { rp: { name: 'Open Knots' }, user: { id: random(16), name, displayName: name }, challenge: random(32), pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }],
    authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required' }, extensions: { prf: {} } } }).catch(refused);
  if (!made.getClientExtensionResults().prf?.enabled) throw new Error('This device can check who you are, but it cannot keep a secret for the app. Your account is as it was.');
  const touch = { id: new Uint8Array(made.rawId), salt: random(32) }, iv = random(12);
  return { ...touch, iv, data: new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: bound(account) }, await touchKey(touch, 'encrypt'), new TextEncoder().encode(secrets))) };
}
export async function openTouch(account, touch) {
  const key = await touchKey(touch, 'decrypt');
  try { return new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: touch.iv, additionalData: bound(account) }, key, touch.data)); } catch { throw new Error('This does not open the account any more. Use your password.'); }
}
