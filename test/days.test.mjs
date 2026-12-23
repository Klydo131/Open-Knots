import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { DAYS, dayOf, isSabbath } from '../web/days.mjs';
import { HUES } from '../web/threads.mjs';

const at = (day, hour, minute = 0) => new Date(2026, 11, day, hour, minute); // 25 December 2026 is a Friday.
const read = file => readFile(new URL('../web/' + file, import.meta.url), 'utf8');

test('the Sabbath greeting runs from Friday evening to Saturday evening', () => {
  assert.deepEqual([at(25, 17, 59), at(25, 18), at(26, 9), at(26, 17, 59), at(26, 18), at(27, 9)].map(isSabbath), [false, true, true, true, false, false]);
});

test('every tool in the menu wears one of six days, and only Home has the seventh', async () => {
  const views = [...(await read('index.html')).matchAll(/data-view="([a-z]+)"/g)].map(x => x[1]);
  assert.ok(views.length > 10);
  for (const view of views) { assert.ok(DAYS[dayOf(view)], view); assert.equal(dayOf(view) === 7, view === 'home', view); }
  for (const file of ['sw.js', '../server.mjs']) assert.match(await read(file), /'days\.mjs'/);
});

const luminance = hex => { const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255).map(c => c <= .03928 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4); return .2126 * r + .7152 * g + .0722 * b; };
const contrast = (a, b) => { const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p); return (x + .05) / (y + .05); };

test('words stay readable on the one palette of the app and beside every thread', async () => {
  const css = await read('styles.css'), rule = css.match(/^:root \{ color-scheme[^}]+/m)[0] + css.match(/--gold:#[0-9a-f]{6}/)[0], color = name => rule.match(new RegExp('--' + name + ':\\s*(#[0-9a-f]{6})'))[1];
  for (const ground of ['deep', 'glow']) { assert.ok(contrast('#ffffff', color(ground)) >= 4.5, ground); assert.ok(contrast(color('gold'), color(ground)) >= 4.5, 'gold on ' + ground); }
  assert.ok(contrast('#50566a', color('ground')) >= 4.5, 'small words');
  // The seven threads are drawn, not read, so 3 to 1 is enough.
  assert.equal(HUES.length, 7);
  for (const hue of HUES) assert.ok(contrast(hue, color('deep')) >= 3, hue);
});
