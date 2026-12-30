import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { HUES, HUES_DAY } from '../web/threads.mjs';

const css = readFileSync(new URL('../web/styles.css', import.meta.url), 'utf8');
const light = hex => { const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255).map(v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * r + .7152 * g + .0722 * b; };
const contrast = (a, b) => { const [low, high] = [light(a), light(b)].sort((x, y) => x - y); return (high + .05) / (low + .05); };
const read = selector => { const start = ('\n' + css).indexOf('\n' + selector + ' { '); assert.ok(start >= 0, selector); return Object.fromEntries([...css.slice(start, css.indexOf('}', start)).matchAll(/--([\w-]+):(#\w{6})/g)].map(x => [x[1], x[2]])); };
const families = ['ocean', 'river', 'garden', 'vineyard', 'sunrise', 'stone'];

test('words can be read in every theme and color', () => {
  const base = read(':root'), lines = HUES;
  for (const family of families) for (const theme of ['day', 'dark']) {
    const c = { ...base, ...(family === 'ocean' ? {} : read(`:root[data-family=${family}]`)), ...(theme === 'dark' ? { ...read(':root[data-theme=dark]'), ...(family === 'ocean' ? {} : read(`:root[data-theme=dark][data-family=${family}]`)) } : {}) };
    const enough = (front, back, least) => assert.ok(contrast(c[front] ?? front, c[back] ?? back) >= least, `${theme} ${family}: ${front} on ${back} is ${contrast(c[front] ?? front, c[back] ?? back).toFixed(2)}`);
    for (const back of ['paper', 'ground', 'faint', 'wash', 'well']) { enough('ink', back, 7); enough('muted', back, 4.5); }
    for (const back of ['paper', 'ground', 'wash']) enough('accent-dark', back, 4.5);
    enough('#ffffff', 'accent', 4.5); enough('on-button', 'button', 7); enough('on-button', 'button-over', 7); enough('gold', 'ground', 4.5);
    enough('accent', 'paper', 3); enough('count', 'paper', 3);
    for (const [front, back] of [['good-ink', 'good-wash'], ['warm-ink', 'warm'], ['bad-ink', 'bad-wash']]) enough(front, back, 4.5);
    for (const front of ['good', 'bad', 'care']) enough(front, 'paper', 3);
    for (const back of ['deep', 'deeper', 'glow']) enough('#ffffff', back, 7);
    for (const line of lines) enough(line, 'deep', 3);
  }
});

test('the threads in the drawings are the threads of the sign', () => {
  const threads = selector => { const c = read(selector); return [1, 2, 3, 4, 5, 6, 7].map(i => c['t' + i]); };
  assert.deepEqual(threads(':root'), HUES_DAY);
  assert.deepEqual(threads(':root[data-theme=dark]'), HUES);
});
