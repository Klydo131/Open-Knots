// The promises that a fork must not lose without noticing. Each one reads the source of the app itself.
// When one of these fails, the change is probably wrong. If it is right, change the promise in docs/for-developers.md too.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
const at = path => new URL('../' + path, import.meta.url), read = path => readFileSync(at(path), 'utf8');
const web = readdirSync(at('web')).filter(x => /\.(mjs|js)$/.test(x) && x !== 'powerpoint.js').map(name => [name, read('web/' + name)]), used = pattern => web.flatMap(([name, text]) => [...text.matchAll(pattern)].map(x => name + ' ' + x[0]));

test('the app talks to nobody but its own local server', () => {
  assert.deepEqual(used(/\bfetch\([^)]{0,24}/g).sort(), ["app.mjs fetch('/demo.csv'", "app.mjs fetch('/directory.json', { cre", "app.mjs fetch('/institutions.json', { ", "review.mjs fetch('/review-mode'", "review.mjs fetch('/review/'+op,{method:'P", 'sw.js fetch(event.request', 'sw.js fetch(event.request'].sort());
  assert.deepEqual(used(/XMLHttpRequest|new WebSocket|sendBeacon|EventSource|RTCPeerConnection|WebTransport|importScripts/g), []);
  assert.match(read('server.mjs'), /127\.0\.0\.1/); assert.doesNotMatch(read('server.mjs'), /0\.0\.0\.0/);
});
test('nothing that somebody typed can become part of the program', () => {
  assert.deepEqual(used(/innerHTML|outerHTML|insertAdjacentHTML|document\.write|\beval\(|new Function|srcdoc/g), ['threads.mjs innerHTML']);
  assert.match(read('web/threads.mjs'), /innerHTML = markSvg/);
});
test('one page reads the Private room, and one door leads out of it', () => {
  assert.deepEqual([...new Set(used(/['"]private['"]/g).map(x => x.split(' ')[0]))].sort(), ['rooms.mjs', 'store.mjs']);
  assert.deepEqual([...new Set(used(/\bpublicCopy\(/g).map(x => x.split(' ')[0]))].sort(), ['private.mjs', 'rooms.mjs']);
  assert.match(read('web/store.mjs'), /FIGURES = [^\n]*\bprivate\|public\b/);
});
test('only choices about the look and finished lessons are kept outside the encrypted store', () => {
  assert.deepEqual([...new Set(used(/localStorage|sessionStorage|document\.cookie/g))].sort(), ['comfort.mjs localStorage', 'first.js localStorage', 'learn.mjs localStorage']);
});
test('no package is installed, and the one library inside the app is the one that was checked', () => {
  const { dependencies, devDependencies, scripts } = JSON.parse(read('package.json'));
  assert.deepEqual([dependencies, devDependencies, scripts?.postinstall, scripts?.preinstall], [undefined, undefined, undefined, undefined]);
  assert.equal(createHash('sha256').update(readFileSync(at('web/powerpoint.js'))).digest('hex'), '4fb9eac5cfefb213e2d8743c2b7151025f31bfb3f834c73c12062916daa0f3f8');
});
test('every action in the workflows is fixed to one exact version', () => {
  for (const file of readdirSync(at('.github/workflows'))) for (const [, name] of read('.github/workflows/' + file).matchAll(/uses:\s*(\S+)/g)) assert.match(name, /@[0-9a-f]{40}$/, file + ' ' + name);
});
