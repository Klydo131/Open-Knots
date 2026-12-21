import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read = file => readFileSync(new URL('../' + file, import.meta.url), 'utf8');
test('the installed app keeps every file it needs, and no reports', () => {
  const kept = [...read('web/sw.js').match(/const files = \[([^\]]*)\]/)[1].matchAll(/'([^']+)'/g)].map(m => m[1]);
  const server = read('server.mjs');
  for (const file of kept.filter(f => f !== './')) assert.ok(server.includes("'" + file + "'") || server.includes("'/" + file + "'"), file + ' is served');
  for (const file of kept.filter(f => f.endsWith('.mjs'))) {
    for (const [, used] of read('web/' + file).matchAll(/from\s*'\.\/([\w-]+\.mjs)'/g)) assert.ok(kept.includes(used), used + ' is kept for ' + file);
  }
  assert.ok(!kept.some(f => /csv|json$|review\//.test(f)));
});
test('the app installs from a website subfolder as well as from this computer', () => {
  const manifest = JSON.parse(read('web/app.webmanifest'));
  for (const path of [manifest.start_url, ...manifest.icons.map(icon => icon.src)]) assert.ok(!path.startsWith('/'), path);
  assert.doesNotMatch(read('web/sw.js'), /'\/[\w.-]*'/);
});
