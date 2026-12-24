import test from 'node:test';
import assert from 'node:assert/strict';
import { mailboxWords, makeMailbox, openMailbox, readMailbox, sealReport, LOCKED_REPORT, SAMPLE_PASSWORD, madePassword, tooEasy, MAX_LOCKED_BYTES, keyFor, lock, lockWith, lockReport, lockedName, lockedParts, openReport, unlock, unlockWith } from '../web/lock.mjs';
import { MAX_SESSION_BYTES } from '../web/model.mjs';

const WORDS = 'mangga ulan Niño bangka', open = async (file, password) => unlock(lockedParts(file), password);

test('a locked backup opens with its password only, and shows nothing without it', async () => {
  const text = JSON.stringify({ format: 'open-knots-session', church: 'hope-church', ñ: 'ulan' }), file = await lock(text, WORDS);
  assert.equal(await open(file, WORDS), text);
  assert.equal(await open(file, WORDS.normalize('NFD')), text, 'ñ typed in two parts is the same password');
  for (const secret of ['hope-church', 'open-knots-session', WORDS]) assert.ok(!file.includes(secret) && !file.includes(btoa(secret.normalize('NFKD').replace(/[^\x00-\x7f]/g, '')).slice(0, 12)));
  await assert.rejects(open(file, WORDS + ' '), /password is wrong/);
  await assert.rejects(open(file, ''), /password is wrong/);
});
test('the same backup is never locked the same way twice', async () => {
  const [a, b] = (await Promise.all([lock('same', WORDS), lock('same', WORDS)])).map(file => JSON.parse(file));
  for (const part of ['salt', 'iv', 'data']) assert.notEqual(a[part], b[part]);
});
test('a changed or cut file is refused', async () => {
  const file = JSON.parse(await lock('figures', WORDS)), turned = text => (text[0] === 'A' ? 'B' : 'A') + text.slice(1);
  for (const part of ['salt', 'iv', 'data']) await assert.rejects(open(JSON.stringify({ ...file, [part]: turned(file[part]) }), WORDS), /password is wrong, or the file is damaged/);
  for (const broken of [{ iv: 'AAAA' }, { data: '' }, { salt: '%' }, { data: undefined }]) assert.throws(() => lockedParts(JSON.stringify({ ...file, ...broken })), /damaged/);
  assert.throws(() => lockedParts(JSON.stringify({ ...file, schemaVersion: 2 })), /newer Open Knots/);
});
test('the method in the file is the one that is promised', async () => {
  // Opened here step by step, without the app's own code, so a weaker setting cannot slip in unnoticed.
  const file = JSON.parse(await lock('figures', WORDS)), bytes = text => Buffer.from(text, 'base64');
  const { pbkdf2Sync, createDecipheriv } = await import('node:crypto'), data = bytes(file.data);
  const plain = createDecipheriv('aes-256-gcm', pbkdf2Sync(WORDS, bytes(file.salt), 600000, 32, 'sha256'), bytes(file.iv)).setAAD(Buffer.from('open-knots-locked 1')).setAuthTag(data.subarray(-16));
  assert.equal(plain.update(data.subarray(0, -16), null, 'utf8') + plain.final('utf8'), 'figures');
});
test('short passwords are refused, and other files are not taken for locked ones', async () => {
  await assert.rejects(lock('x', 'elevenchars'), /at least 15/);
  for (const text of ['', 'no', 'null', '{"format":"open-knots-session"}']) assert.equal(lockedParts(text), null);
});
test('the largest backup still fits when locked', async () => {
  const text = 'x'.repeat(MAX_SESSION_BYTES), file = await lock(text, WORDS);
  assert.ok(file.length <= MAX_LOCKED_BYTES);
  assert.equal(await open(file, WORDS), text);
});
test('one key saves many times, opens on another computer with the password, and cannot be read out', async () => {
  const here = await keyFor(WORDS), [one, two] = [await lockWith(here, 'first'), await lockWith(here, 'first')];
  assert.notEqual(JSON.parse(one).iv, JSON.parse(two).iv, 'the same start value twice would weaken both files');
  assert.equal(await open(two, WORDS), 'first');
  assert.equal(await unlockWith(here, lockedParts(one)), 'first');
  await assert.rejects(crypto.subtle.exportKey('raw', here.key));
  await assert.rejects(unlockWith(await keyFor('another long password'), lockedParts(one)), /password is wrong/);
  assert.throws(() => lockedParts(one.slice(0, -20)), /damaged/, 'a file that was cut off');
});
test('a locked report for the Union board opens with one of several passwords', async () => {
  const bytes = new Uint8Array([80, 75, 0, 255, 10]), file = await lockReport('East.xlsx', bytes, WORDS);
  assert.ok(!file.includes('East'));
  assert.deepEqual(await openReport(file, ['a wrong password', WORDS]), { name: 'East.xlsx', bytes });
  assert.equal(await openReport(file, []), null);
  assert.equal((await openReport(await lockReport('East.csv', bytes, WORDS, 1234), [WORDS])).when, 1234, 'the time the report was saved, not the time it was locked');
  for (const name of ['East.locked.json', 'East.locked (1).json', 'East.locked-OFFICE-PC.json', 'East.locked (conflicted copy 2026-10-05).json']) assert.ok(LOCKED_REPORT.test(name), name);
  for (const name of ['East.json', 'unlocked.json', 'East.locked.csv', 'East.lockedup.json']) assert.ok(!LOCKED_REPORT.test(name), name);
  assert.equal(await openReport(file, ['a wrong password']), null);
  await assert.rejects(openReport('{}', [WORDS]), /not a locked report/);
  await assert.rejects(openReport(await lock('{"name":"East.exe","data":""}', WORDS), [WORDS]), /does not hold/);
  await assert.rejects(openReport(await lock('null', WORDS), [WORDS]), /does not hold/);
  assert.equal(lockedName('East Q3.xlsx'), 'East Q3.locked.json');
});
test('passwords that are easy to guess are refused, and made ones are long and different', async () => {
  for (const easy of [SAMPLE_PASSWORD, 'Mangga Ulan Bato Bangka!', 'aaaaaaaaaaaaaaaaaaaa', 'abcabcabcabcabcabc', '123456789012345678', 'openknots openknots', 'Password12345678', 'Adventist-Church-2026', 'The Lord is my shepherd', 'Ang Panginoon ay aking pastol 23', 'Jesus loves me this I know!', 'iloveyou-iloveyou', 'Mission Treasurer 2026']) assert.ok(tooEasy(easy), easy);
  assert.ok(tooEasy('Hope Church Davao 2026', 'Hope Church Davao'));
  assert.equal(tooEasy('Hope mangga tinapay dagat', 'Hope Church Davao'), '');
  for (const fine of [WORDS, 'tatlong pusang tulog sa bubong', '七つの海と青い空を渡る白い鳥の歌声']) assert.equal(tooEasy(fine), '', fine);
  const made = Array.from({ length: 200 }, madePassword);
  assert.equal(new Set(made).size, 200);
  for (const words of made) { assert.match(words, /^([a-z]{6} ){3}[a-z]{6}$/); assert.equal(tooEasy(words), ''); }
  // A file locked with a shorter password, before the rule changed, still opens.
  const salt = crypto.getRandomValues(new Uint8Array(16)), old = await lockWith(await keyFor('twelve chars', salt), 'old');
  assert.equal(await open(old, 'twelve chars'), 'old');
});

test('the sample report still locks and opens with its public password', async () => {
  const locked = await lockReport('North.csv', new TextEncoder().encode('a,b'), SAMPLE_PASSWORD);
  assert.equal((await openReport(locked, [SAMPLE_PASSWORD])).name, 'North.csv');
});

test('a mailbox lets anyone lock, and only its owner open', async () => {
  const [mine, other] = await Promise.all([makeMailbox('North Mission', WORDS), makeMailbox('North Mission', WORDS)]), to = await readMailbox(mine.open), bytes = new TextEncoder().encode('Hope Church,41');
  const file = await sealReport('Hope.csv', bytes, to, 99), again = await sealReport('Hope.csv', bytes, to, 99);
  assert.doesNotMatch(file + mine.open + mine.key, /Hope|"secret"/); assert.notEqual(file, again);
  const [key, wrong] = await Promise.all([openMailbox(mine.key, WORDS), openMailbox(other.key, WORDS)]);
  assert.deepEqual(await openReport(file, ['a password', wrong, key]), { name: 'Hope.csv', bytes, when: 99 });
  assert.equal(await openReport(file, [WORDS, wrong]), null);
  assert.equal(key.secret.extractable, false);
  await assert.rejects(openMailbox(mine.key, 'a wrong password here'), /password is wrong/);
  const parts = JSON.parse(file), flip = parts.data[9] === 'A' ? 'B' : 'A';
  assert.equal(await openReport(JSON.stringify({ ...parts, data: parts.data.slice(0, 9) + flip + parts.data.slice(10) }), [key]), null, 'a changed file does not open');
  await assert.rejects(openReport(JSON.stringify({ ...parts, from: 'AAAA' }), [key]), /damaged/);
});
test('a swapped mailbox has other words, and a key or a stranger is refused', async () => {
  const [mine, other] = await Promise.all([makeMailbox('North', WORDS), makeMailbox('North', WORDS)]), [a, b] = await Promise.all([readMailbox(mine.open), readMailbox(other.open)]);
  assert.match(await mailboxWords(a), /^([a-z]{6} ){3}[a-z]{6}$/); assert.equal(await mailboxWords(a), await mailboxWords(await readMailbox(mine.open)));
  assert.notEqual(await mailboxWords(a), await mailboxWords(b)); assert.notEqual(await mailboxWords(a), await mailboxWords({ ...a, name: 'South' }));
  await assert.rejects(readMailbox(mine.key), /mailbox.json/); await assert.rejects(readMailbox('{"format":"open-knots-mailbox","schemaVersion":1,"name":"x","key":"AAAA"}'), /not a mailbox/); await assert.rejects(readMailbox('hello'), /not a mailbox/);
  await assert.rejects(openMailbox(await lock('{"format":"other"}', WORDS), WORDS), /not the key/);
});

test('a mailbox name cannot imitate the app, and a long name inside a file is refused at once', async () => {
  const { readMailbox, makeMailbox, mailboxName, lockReport, openReport } = await import('../web/lock.mjs');
  const real = JSON.parse((await makeMailbox('Cavite Mission (Office)', 'a long enough password')).open);
  for (const name of ['Cavite” can open it. Its four words are “bado', 'A\nB', 'A\u202eB', 'x'.repeat(81), '“']) { assert.equal(mailboxName(name), false); await assert.rejects(readMailbox(JSON.stringify({ ...real, name })), /not a mailbox/); }
  assert.equal((await readMailbox(JSON.stringify(real))).name, 'Cavite Mission (Office)');
  await assert.rejects(openReport(await lockReport('.locked'.repeat(50000) + '.csv', new Uint8Array(1), 'a long enough password'), ['a long enough password']), /does not hold/);
});
