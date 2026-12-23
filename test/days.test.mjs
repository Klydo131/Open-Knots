import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { DAYS, dayOf, isSabbath, skyAt } from '../web/days.mjs';

const at = (day, hour, minute = 0) => new Date(2026, 11, day, hour, minute); // 25 December 2026 is a Friday.
const read = file => readFile(new URL('../web/' + file, import.meta.url), 'utf8');

test('the Sabbath greeting runs from Friday evening to Saturday evening', () => {
  assert.deepEqual([at(25, 17, 59), at(25, 18), at(26, 9), at(26, 17, 59), at(26, 18), at(27, 9)].map(isSabbath), [false, true, true, true, false, false]);
});

test('the sky follows the clock of the device', () => {
  assert.deepEqual([3, 5, 7, 8, 12, 17, 19, 23].map(h => skyAt(at(23, h))), ['night', 'dawn', 'dawn', 'day', 'day', 'dusk', 'night', 'night']);
});

test('every tool in the menu wears one of six days, and only Home has the seventh', async () => {
  const views = [...(await read('index.html')).matchAll(/data-view="([a-z]+)"/g)].map(x => x[1]);
  assert.ok(views.length > 10);
  for (const view of views) { assert.ok(DAYS[dayOf(view)], view); assert.equal(dayOf(view) === 7, view === 'home', view); }
  for (const file of ['sw.js', '../server.mjs']) assert.match(await read(file), /'days\.mjs'/);
});

const luminance = hex => { const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255).map(c => c <= .03928 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4); return .2126 * r + .7152 * g + .0722 * b; };
const contrast = (a, b) => { const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p); return (x + .05) / (y + .05); };

test('words stay readable in the colors of every day', async () => {
  const css = await read('styles.css');
  for (const day of [2, 3, 4, 5, 6]) {
    const rule = css.match(new RegExp(`body\\[data-day="${day}"\\] \\{ ([^}]+)`))[1], color = name => rule.match(new RegExp('--' + name + ':(#[0-9a-f]{6})'))[1];
    assert.ok(contrast('#ffffff', color('deep')) >= 4.5, day + ' title');
    assert.ok(contrast('#ffffff', color('glow')) >= 4.5, day + ' verse');
    assert.ok(contrast('#ffffff', color('accent')) >= 4.5, day + ' button');
    assert.ok(contrast(color('accent-dark'), color('wash')) >= 4.5, day + ' chosen');
    assert.ok(contrast('#50566a', color('ground')) >= 4.5, day + ' small words');
  }
});
