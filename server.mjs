import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { MAX_BYTES, parseImport } from './web/model.mjs';
import { getDirectory, getInstitutions } from './directory.mjs';

const [flag, fixture, ...extra] = process.argv.slice(2);
if (flag && (flag !== '--demo' || !fixture || extra.length)) {
  throw new Error('Usage: node server.mjs [--demo path-to-private-synthetic.csv]');
}
const host = '127.0.0.1';
const port = 4876;
const routes = new Map([
  ['/', ['index.html', 'text/html; charset=utf-8']],
  ['/styles.css', ['styles.css', 'text/css; charset=utf-8']],
  ['/app.mjs', ['app.mjs', 'text/javascript; charset=utf-8']],
  ['/model.mjs', ['model.mjs', 'text/javascript; charset=utf-8']],
  ['/slides.mjs', ['slides.mjs', 'text/javascript; charset=utf-8']],
  ['/chart.mjs', ['chart.mjs', 'text/javascript; charset=utf-8']],
  ['/directory-map.mjs', ['directory-map.mjs', 'text/javascript; charset=utf-8']],
  ['/philippines.mjs', ['philippines.mjs', 'text/javascript; charset=utf-8']],
  ['/reporting-shader.webp', ['reporting-shader.webp', 'image/webp']],
  ['/instrument-sans.woff2', ['instrument-sans.woff2', 'font/woff2']],
]);
const directoryLookups = new Map([
  ['/directory.json', getDirectory],
  ['/institutions.json', getInstitutions],
]);
const assets = new Map();
for (const [route, [file, type]] of routes) {
  assets.set(route, [await readFile(new URL('./web/' + file, import.meta.url)), type]);
}
if (fixture) {
  const info = await stat(fixture);
  if (!info.isFile() || info.size > MAX_BYTES) throw new Error('Invalid demo file.');
  const body = await readFile(fixture);
  parseImport(new TextDecoder('utf-8', { fatal: true }).decode(body));
  assets.set('/demo.csv', [body, 'text/csv; charset=utf-8']);
}
const security = {
  'Content-Security-Policy': "default-src 'none'; script-src 'self'; style-src 'self'; font-src 'self'; connect-src 'self'; img-src 'self' blob:; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Referrer-Policy': 'no-referrer',
  'Cross-Origin-Resource-Policy': 'same-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
  'Cache-Control': 'no-store',
};
const server = createServer({ requestTimeout: 5000, headersTimeout: 4000 }, (request, response) => {
  const reply = (status, type, body, headers = {}) => {
    response.writeHead(status, { ...security, ...headers, 'Content-Type': type });
    response.end(request.method === 'HEAD' ? undefined : body);
  };
  if (request.headers.host !== host + ':' + port || !['same-origin', 'none', undefined].includes(request.headers['sec-fetch-site']) ||
      (request.headers.origin !== undefined && request.headers.origin !== 'http://' + host + ':' + port)) {
    return reply(403, 'text/plain', 'Forbidden');
  }
  if (!['GET', 'HEAD'].includes(request.method)) {
    return reply(405, 'text/plain', 'Method not allowed', { Allow: 'GET, HEAD' });
  }
  if (request.url === '/demo.csv' && !fixture) return reply(204, 'text/plain', '');
  if (request.url === '/favicon.ico') return reply(204, 'text/plain', '');
  const lookup = directoryLookups.get(request.url);
  if (lookup) {
    const type = 'application/json; charset=utf-8';
    if (request.method === 'HEAD') return reply(200, type, '');
    Promise.resolve().then(lookup)
      .then(snapshot => reply(200, type, JSON.stringify(snapshot)),
        () => reply(503, type, JSON.stringify({ error: 'Directory unavailable.' })));
    return;
  }
  const asset = assets.get(request.url);
  if (!asset) return reply(404, 'text/plain', 'Not found');
  reply(200, asset[1], asset[0]);
});
server.listen(port, host, () => console.log('Open Knots is ready at http://' + host + ':' + port));
