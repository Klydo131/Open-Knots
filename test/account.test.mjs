import test from 'node:test';
import assert from 'node:assert/strict';
import { ACCOUNT, askForCard, checkReport, giveCard, makeAccount, mayConfirm, meet, openAccount, openWith, readAccount, readCard, readRequest, sameOffice, secretsOf, signReport, standing, today } from '../web/card.mjs';
import { SYLLABLES, isRude, lock, lockReport, makeMailbox, openMailbox, openReport, readMailbox, sealReport } from '../web/lock.mjs';
import { joinCards, makeCards, paperWords } from '../web/recover.mjs';

const PASS = 'ulan mangga tinapay dagat', SPARE = 'bakodu simela rotuni genavo', soon = today(Date.now() + 90 * 864e5), far = Date.now() + 200 * 864e5;
const make = async (role, org, level) => { const record = await makeAccount({ role, org, level }, PASS, SPARE); return { record, me: await openAccount(record, PASS) }; };
const [church, other, mission, fellow, union] = await Promise.all([make('Church clerk', 'Hope Church', 'church'), make('Treasurer', 'Faith Church', 'church'), make('Secretary', 'West Mission', 'mission'), make('Treasurer', 'west mission ', 'mission'), make('Secretary', 'North Union', 'union')]);
const confirm = async (by, who, until = soon) => readCard(JSON.stringify(await giveCard(by.me, await readRequest(await askForCard(who.me)), until)), who.me);
const data = new TextEncoder().encode('Church,Baptisms\nHope Church,3\n'), report = { name: 'hope.csv', when: Date.now(), to: '', data };
const sent = async (me, x = report) => checkReport(JSON.parse(JSON.stringify(await signReport(me, x))), x);

test('an account opens with its password or its recovery words, and says nothing secret without them', async () => {
  const text = JSON.stringify(church.record);
  assert.ok(!text.includes(PASS) && !text.includes(SPARE) && !/"(sign|data|vault)":/.test(text));
  assert.equal((await openAccount(church.record, SPARE)).key, church.me.key);
  await assert.rejects(openAccount(church.record, 'ulan mangga'), /password is wrong/);
  for (const key of [church.me.sign, church.me.vault]) assert.equal(key.extractable, false);
  await assert.rejects(openAccount({ ...church.record, key: other.record.key }, PASS), /damaged/);
});
test('a new password replaces the old one, and the recovery words still work', async () => {
  const next = { ...church.record, locked: await lock((await secretsOf(church.record, SPARE)).text, 'bago at mahabang salita') };
  assert.equal((await openAccount(next, 'bago at mahabang salita')).key, church.me.key);
  assert.equal((await openAccount(next, SPARE)).key, church.me.key);
  await assert.rejects(openAccount(next, PASS), /password is wrong/);
});
test('the paper forgives capitals, spaces and signs, but not a wrong letter', async () => {
  assert.equal((await secretsOf(church.record, ' BAKODU-simela  rotunigenavo. ')).way, 'paper');
  assert.equal((await secretsOf(church.record, PASS)).way, 'password');
  for (const bad of ['', 'bakodu simela rotuni', 'bakodu simela rotuni genavx', PASS]) assert.equal(paperWords(bad), '');
  await assert.rejects(secretsOf(church.record, 'bakodu simela rotuni genava'), /password is wrong/);
});
test('a password that begins with the word helpers is still a password', async () => {
  const word = 'helpers mangga ulan bato', record = { ...church.record, locked: await lock((await secretsOf(church.record, PASS)).text, word) };
  assert.equal((await secretsOf(record, word)).way, 'password');
});
test('an older account file does not bring back a replaced paper, and a stranger cannot take the place of an account', () => {
  const here = { ...church.record, spare: 'new', changed: 20, touch: 1 };
  assert.equal(meet(here, { ...church.record, spare: 'old', changed: 10 }), here);
  assert.equal(meet(here, { ...church.record, spare: 'old' }), here);
  assert.deepEqual(meet(here, { ...church.record, spare: 'newest', changed: 30 }), { ...church.record, spare: 'newest', changed: 30, touch: 1 });
  assert.equal(meet(undefined, church.record), church.record);
  assert.throws(() => meet(here, { ...other.record, id: church.record.id, changed: 30 }), /Nothing was changed/);
});
test('any two of three helper cards open the account, and one alone or a wrong one does not', async () => {
  const { cards, secret } = await makeCards(), record = { ...church.record, helpers: { locked: await lock((await secretsOf(church.record, PASS)).text, secret), made: today() } };
  assert.equal(new Set(cards).size, 3);
  for (const [a, b] of [[0, 1], [1, 0], [0, 2], [2, 1]]) assert.equal(await joinCards(cards[a], cards[b]), secret);
  const found = await secretsOf(record, await joinCards(cards[2].toUpperCase(), cards[0].replaceAll(' ', '-')));
  assert.equal(found.way, 'helpers');
  assert.equal((await openWith(record, found.text)).key, church.me.key);
  await assert.rejects(joinCards(cards[0], cards[0]), /same card twice/);
  await assert.rejects(joinCards(cards[0], ''), /second card needs/);
  await assert.rejects(joinCards(cards[0].replace(/^../, 'xx'), cards[1]), /first card: look at word 1/);
  await assert.rejects(secretsOf(church.record, secret), /do not open this account/);
  await assert.rejects(secretsOf(record, cards[0]), /password is wrong/);
  // The account file carries the lock of the cards, never their words.
  const file = JSON.stringify({ format: ACCOUNT, schemaVersion: 1, when: 5, account: record, kept: [] });
  assert.ok(!cards.some(card => file.includes(card)) && !file.includes(secret));
  assert.deepEqual(readAccount(file).account.helpers, record.helpers);
  assert.throws(() => readAccount(file.replace(record.helpers.made, 'yesterday')), /damaged/);
});
test('a slip of one letter on a helper card is noticed, and cards of two sets do not mix', async () => {
  let missed = 0, tried = 0;
  const { cards: [first, second] } = await makeCards(), { cards: [, other] } = await makeCards(), parts = first.replaceAll(' ', '').match(/../g);
  for (let i = 0; i < parts.length; i++) for (const other of SYLLABLES) {
    if (other === parts[i]) continue;
    tried++; const slip = parts.with(i, other).join('');
    await joinCards(slip, second).then(() => { missed++; }, error => assert.match(error.message, /wrong letter|same card|not made together/));
  }
  // The check has 11 bits, so about one slip in two thousand can pass. It then opens nothing.
  assert.ok(missed <= 6, missed + ' of ' + tried);
  await joinCards(first, other).then(secret => assert.rejects(secretsOf({ ...church.record, helpers: church.record }, secret), /do not open/), error => assert.match(error.message, /not made together/));
});
test('every helper card is five words that can be read out, and none repeats', async () => {
  const seen = new Set(); for (let i = 0; i < 60; i++) { const { cards } = await makeCards(); assert.ok(!cards.some(isRude)); for (const card of cards) { assert.match(card, /^([a-z]{6} ){4}[a-z]{6}$/); seen.add(card); } }
  assert.equal(seen.size, 180);
});
test('an account file is read, and a broken one is refused', async () => {
  const file = { format: ACCOUNT, schemaVersion: 1, when: 5, account: church.record, kept: [{ key: 'church', iv: 'AAAA', sealed: 'AAAA' }] };
  assert.equal(readAccount(JSON.stringify(file)).account.org, 'Hope Church');
  for (const bad of ['', '{}', JSON.stringify({ ...file, account: { ...church.record, id: '../x' } }), JSON.stringify({ ...file, account: { ...church.record, locked: '{}' } }), JSON.stringify({ ...file, account: { ...church.record, role: 'Juan' } })]) assert.throws(() => readAccount(bad));
  assert.throws(() => readAccount(JSON.stringify({ ...file, schemaVersion: 2 })), /newer/);
});
test('a mission confirms a church, a church cannot confirm a mission', async () => {
  const card = await confirm(mission, church);
  church.me.card = card;
  assert.equal(standing(await sent(church.me), mission.me), 'confirmed');
  assert.equal(standing(await sent(church.me), other.me), 'unknown');
  assert.equal(standing(await sent(church.me), church.me), 'you');
  await assert.rejects(giveCard(church.me, mission.me, soon), /cannot confirm/);
  await assert.rejects(giveCard(church.me, other.me, soon), /cannot confirm/);
  assert.ok(mayConfirm(mission.me, fellow.me) && sameOffice('West Mission', 'west mission '));
  await assert.rejects(giveCard(mission.me, mission.me, soon), /cannot confirm/);
  await assert.rejects(giveCard(mission.me, church.me, today()), /after today/);
});
test('a union sees the church through its mission, and a term that ended is said', async () => {
  mission.me.card = await confirm(union, mission);
  church.me.card = await confirm(mission, church);
  const seen = await sent(church.me);
  assert.deepEqual(seen.chain.map(x => x.org), ['Hope Church', 'West Mission', 'North Union']);
  assert.equal(standing(seen, union.me), 'confirmed');
  assert.equal(standing(await sent(church.me, { ...report, when: far }), union.me), 'ended');
  assert.equal(standing(seen, union.me, [{ key: mission.me.key, from: today(), until: soon, stopped: today() }]), 'stopped');
  assert.equal(standing(seen, other.me, [{ key: church.me.key, from: today(), until: soon, stopped: '' }]), 'confirmed');
  assert.equal(standing({ ...seen, when: far }, other.me, [{ key: church.me.key, from: today(), until: soon, stopped: '' }]), 'ended');
});
test('a changed request, confirmation or report is refused', async () => {
  const asked = JSON.parse(await askForCard(church.me)), card = await giveCard(mission.me, church.me, soon);
  await assert.rejects(readRequest(JSON.stringify({ ...asked, org: 'Faith Church' })), /changed/);
  await assert.rejects(readRequest(JSON.stringify({ ...asked, key: other.me.key })), /changed/);
  for (const change of [{ org: 'Faith Church' }, { role: 'Treasurer' }, { until: '2099-01-01' }, { by: { ...card.by, org: 'East Mission', level: 'church' } }, { by: { role: other.me.role, org: 'West Mission', level: 'mission', key: other.me.key } }]) await assert.rejects(readCard(JSON.stringify({ ...card, ...change }), church.me), /changed|not given/);
  await assert.rejects(readCard(JSON.stringify(card), other.me), /another key/);
  const signed = await signReport(church.me, report);
  for (const change of [{ name: 'x.csv' }, { when: report.when + 1 }, { to: 'x' }, { data: new Uint8Array(3) }]) await assert.rejects(checkReport(signed, { ...report, ...change }), /changed after it was signed/);
  await assert.rejects(checkReport({ ...signed, card: { role: other.me.role, org: other.me.org, level: other.me.level, key: other.me.key } }, report), /changed after/);
});
test('a signature travels inside a locked report, for one mailbox only', async () => {
  const sign = x => signReport(church.me, x), bytes = data.slice().buffer, west = await makeMailbox('West Mission', PASS), north = await makeMailbox('North Union', PASS);
  const [box, second] = await Promise.all([readMailbox(west.open), readMailbox(north.open)]), [mine, theirs] = await Promise.all([openMailbox(west.key, PASS), openMailbox(north.key, PASS)]);
  const file = await sealReport('hope.csv', bytes, box, undefined, sign), got = await openReport(file, [mine]);
  assert.ok(!file.includes('Hope') && !file.includes(church.me.key));
  for (const when of [1e300, -1, 1.5, undefined]) await assert.rejects(sent(church.me, { ...report, when }), /no real date/);
  assert.equal((await checkReport(got.signed, { ...got, data: got.bytes })).chain[0].org, 'Hope Church');
  // The mission hands the same signed report on to another office, as if the church had sent it there.
  const passed = await openReport(await sealReport('hope.csv', bytes, second, got.when, async () => got.signed), [theirs]);
  await assert.rejects(checkReport(passed.signed, { ...passed, data: passed.bytes }), /changed after/);
  const plain = await openReport(await lockReport('hope.csv', bytes, PASS, undefined, sign), [PASS]);
  assert.equal((await checkReport(plain.signed, { ...plain, data: plain.bytes })).chain[0].org, 'Hope Church');
  assert.equal((await openReport(await lockReport('hope.csv', bytes, PASS), [PASS])).signed, undefined);
});
