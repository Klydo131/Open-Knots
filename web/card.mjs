// Who an account is, and how one office confirms another. Everything here runs on this device; there is no server that knows the accounts.
// An account signs with ECDSA (P-256, SHA-256). Its two keys, one for signing and one for what is kept on the device, are locked with its password.
import { paperWords } from './recover.mjs';
import { fromText, isTime, lock, lockedParts, mailboxName, toText, unlock } from './lock.mjs';

export const LEVELS = { church: 'Church', mission: 'Mission or conference', union: 'Union' }, ORDER = Object.keys(LEVELS);
// A kind of work, never the name of a person.
export const ROLES = ['Church clerk', 'Treasurer', 'Pastor or elder', 'Secretary', 'President or director', 'Department leader', 'Other worker'];
export const ACCOUNT = 'open-knots-account', ASK = 'open-knots-request', CARD = 'open-knots-card';
export const MAX_CARD = 20_000;
const KIND = { name: 'ECDSA', namedCurve: 'P-256' }, HOW = { name: 'ECDSA', hash: 'SHA-256' };
// A list in JSON can be read in one way only, so nobody can move a letter from one part to the next. The first word keeps a signature for one use from serving another.
const bytes = (use, parts) => new TextEncoder().encode(JSON.stringify([use + ' 1', ...parts]));
const sign = async (key, use, parts) => toText(new Uint8Array(await crypto.subtle.sign(HOW, key, bytes(use, parts))));
const right = async (key, sig, use, parts) => { try { return await crypto.subtle.verify(HOW, await crypto.subtle.importKey('raw', fromText(key), KIND, false, ['verify']), fromText(sig), bytes(use, parts)); } catch { return false; } };
const DATE = /^\d{4}-\d\d-\d\d$/, KEY = /^[A-Za-z0-9+/]{87}=$/;
export const today = (when = Date.now()) => new Date(when).toISOString().slice(0, 10);
export const nameOf = who => who.role + ', ' + who.org;
export const sameOffice = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();
const plain = who => ({ role: who.role, org: who.org, level: who.level, key: who.key }), list = who => [who.role, who.org, who.level, who.key];
function mustBe(who) {
  if (!ROLES.includes(who?.role) || !ORDER.includes(who.level) || typeof who.org !== 'string' || !mailboxName(who.org) || !KEY.test(who.key)) throw new Error('This is not an account from Open Knots, or the file is damaged.');
  return plain(who);
}

// "me" is empty until somebody signs in, and again when the page closes. Its keys cannot be read out of the browser.
export const session = { me: null };

export async function makeAccount({ role, org, level }, password, spare) {
  org = org.trim();
  if (!mailboxName(org)) throw new Error('Write the name of the office with letters, numbers and simple signs only, at most 80.');
  const pair = await crypto.subtle.generateKey(KIND, true, ['sign', 'verify']), key = toText(new Uint8Array(await crypto.subtle.exportKey('raw', pair.publicKey)));
  const who = mustBe({ role, org, level, key }), secrets = JSON.stringify({ format: ACCOUNT, ...who, sign: toText(new Uint8Array(await crypto.subtle.exportKey('pkcs8', pair.privateKey))), data: toText(crypto.getRandomValues(new Uint8Array(32))) });
  const [locked, again] = await Promise.all([lock(secrets, password), lock(secrets, spare)]);
  return { id: Array.from(crypto.getRandomValues(new Uint8Array(8)), n => n.toString(16).padStart(2, '0')).join(''), ...who, locked, spare: again };
}
// What a password, the recovery paper or two helper cards open. "way" says which of them it was.
export async function secretsOf(record, secret) {
  const cards = /^helpers [0-9a-f]{18}$/.test(secret), paper = paperWords(secret), tries = cards ? [['helpers', record.helpers?.locked, secret]] : [['password', record.locked, secret], ['paper', paper && record.spare, paper]];
  for (const [way, file, words] of tries) {
    const text = file && await unlock(lockedParts(file), words).catch(() => null);
    if (text) return { text, way };
  }
  throw new Error(cards ? 'These cards do not open this account. They may be from another account, or older than the newest cards.' : 'The password is wrong. Check capital letters, or press “I forgot my password”.');
}
export const openAccount = async (record, password) => openWith(record, (await secretsOf(record, password)).text);
export async function openWith(record, text) {
  const secrets = JSON.parse(text);
  if (secrets.format !== ACCOUNT || secrets.key !== record.key) throw new Error('This account file is damaged.');
  const [mine, vault] = await Promise.all([crypto.subtle.importKey('pkcs8', fromText(secrets.sign), KIND, false, ['sign']), crypto.subtle.importKey('raw', fromText(secrets.data), 'AES-GCM', false, ['encrypt', 'decrypt'])]);
  return { id: record.id, ...mustBe(secrets), sign: mine, vault, card: record.card ?? null };
}
// An account that comes from a file meets the same one on this device. The newest locks count, or an old file would bring back a paper that was replaced because it was lost.
export function meet(here, account) {
  if (!here) return account;
  if (here.key !== account.key) throw new Error('This file is not from the account that is on this device, although it says so. Nothing was changed.');
  return (here.changed ?? 0) > (account.changed ?? 0) ? here : { ...account, ...(here.touch && { touch: here.touch }) };
}
const helpersOf = ({ locked, made }) => { if (!lockedParts(String(locked)) || !DATE.test(made)) throw new Error('This account file is damaged.'); return { locked, made }; };
export function readAccount(text) {
  let file; try { file = JSON.parse(text); } catch { /* Said below. */ }
  if (file?.format !== ACCOUNT || !file.account) throw new Error('This is not an account file from Open Knots. It has “KEEP” in its name.');
  if (file.schemaVersion !== 1) throw new Error('This account file is from a newer Open Knots. Update the app first.');
  const { account } = file, who = mustBe(account);
  if (!/^[0-9a-f]{16}$/.test(account.id) || !lockedParts(String(account.locked)) || !lockedParts(String(account.spare))) throw new Error('This account file is damaged.');
  const kept = (Array.isArray(file.kept) ? file.kept : []).map(x => {
    if (typeof x?.key !== 'string' || x.key.length > 200) throw new Error('This account file is damaged.');
    return { key: x.key, iv: fromText(x.iv), sealed: fromText(x.sealed) };
  });
  return { account: { id: account.id, ...who, locked: account.locked, spare: account.spare, ...(account.helpers && { helpers: helpersOf(account.helpers) }), ...(account.card && { card: cleanCard(account.card) }), ...(Number.isFinite(account.changed) && { changed: account.changed }) }, kept, when: Number.isFinite(file.when) ? file.when : 0 };
}

// A church asks. The request proves that whoever made it holds the key, and nothing about who that is: a person has to call and hear the four words.
export const askForCard = async me => JSON.stringify({ format: ASK, schemaVersion: 1, ...plain(me), sig: await sign(me.sign, ASK, list(me)) }) + '\n';
export async function readRequest(text) {
  let file; try { file = text.length <= MAX_CARD && JSON.parse(text); } catch { /* Said below. */ }
  if (file?.format !== ASK || file.schemaVersion !== 1) throw new Error('This is not a request from Open Knots. Its name ends in “.request.json”.');
  const who = mustBe(file);
  if (!await right(who.key, file.sig, ASK, list(who))) throw new Error('This request was changed on the way. Ask for a new one.');
  return who;
}
// An office confirms the ones below it, or a fellow worker in the same office.
export const mayConfirm = (by, who) => by.key !== who.key && (ORDER.indexOf(by.level) > ORDER.indexOf(who.level) || by.level === who.level && sameOffice(by.org, who.org));
const cardParts = card => [...list(card), card.from, card.until, card.by.key];
export async function giveCard(me, who, until, from = today()) {
  if (!mayConfirm(me, who)) throw new Error('An office confirms the offices below it, or a worker in the same office. ' + nameOf(me) + ' cannot confirm ' + nameOf(who) + '.');
  if (!DATE.test(until) || until <= from) throw new Error('Choose a last day after today.');
  const card = { format: CARD, schemaVersion: 1, ...plain(who), from, until, by: me.card ?? plain(me) };
  return { ...card, sig: await sign(me.sign, CARD, cardParts(card)) };
}
const cleanCard = (card, depth = 0) => {
  const who = mustBe(card);
  if (!card.sig) return who;
  if (depth > 3 || !DATE.test(card.from) || !DATE.test(card.until) || typeof card.sig !== 'string') throw new Error('This confirmation is damaged.');
  return { format: CARD, schemaVersion: 1, ...who, from: card.from, until: card.until, by: cleanCard(card.by, depth + 1), sig: card.sig };
};
// Checks every signature once. What is returned can then be judged at any time: see "standing".
async function chainOf(card) {
  const chain = [];
  for (let c = cleanCard(card); c; c = c.sig ? c.by : null) {
    if (c.sig && (!mayConfirm(c.by, c) || !await right(c.by.key, c.sig, CARD, cardParts(c)))) throw new Error('This confirmation was changed on the way, or was not given by the office that it names.');
    chain.push({ ...plain(c), ...(c.sig && { from: c.from, until: c.until }) });
  }
  return chain;
}
export async function readCard(text, me) {
  let card; try { card = text.length <= MAX_CARD && JSON.parse(text); } catch { /* Said below. */ }
  if (card?.format !== CARD || card.schemaVersion !== 1 || !card.sig) throw new Error('This is not a confirmation from Open Knots. Its name ends in “.card.json”.');
  await chainOf(card);
  if (card.key !== me.key) throw new Error('This confirmation is for ' + nameOf(card) + ', with another key. Ask your office to confirm this account.');
  return cleanCard(card);
}

const digest = async data => toText(new Uint8Array(await crypto.subtle.digest('SHA-256', data)));
// "to" is the mailbox that the report is for, so nobody can hand it on to another office as if it was sent there.
export const signReport = async (me, { name, when, to, data }) => ({ card: me.card ?? plain(me), sig: await sign(me.sign, 'open-knots-signed', [name, when, to, await digest(data)]) });
export async function checkReport(signed, { name, when, to, data }) {
  if (!isTime(when)) throw new Error('This signed report has no real date. Ask for it again.');
  const chain = await chainOf(signed.card);
  if (!await right(chain[0].key, signed.sig, 'open-knots-signed', [name, when, to, await digest(data)])) throw new Error('The signature does not fit this report, so it was changed after it was signed. Ask for it again.');
  return { chain, when };
}
// How much a signature says to the person who is signed in here. "people" are the accounts confirmed on this device: { key, from, until, stopped }.
export function standing({ chain, when }, me, people = []) {
  const [who] = chain, day = today(when), stopped = new Set(people.filter(p => p.stopped).map(p => p.key)), roots = new Set([me?.key, ...people.filter(p => !p.stopped && day >= p.from && day <= p.until).map(p => p.key)]);
  if (chain.some(x => stopped.has(x.key))) return 'stopped';
  if (who.key === me?.key) return 'you';
  for (const x of chain) {
    if (roots.has(x.key)) return 'confirmed';
    if (x.until && (day < x.from || day > x.until)) return 'ended';
  }
  return 'unknown';
}
export const STANDING = { you: 'You', confirmed: 'Confirmed', ended: 'Its confirmation had ended', stopped: 'You stopped this account', unknown: 'Not confirmed to you' };
