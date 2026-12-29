import { createServer } from 'node:http';
import { open, readFile } from 'node:fs/promises';
import { MAX_BYTES, parseImport } from './web/model.mjs';
import { getDirectory, getInstitutions } from './directory.mjs';

import {createStore} from './review-store.mjs';
import {roster} from './access.mjs';
const rosterFile=process.env.OPEN_KNOTS_ROSTER;
const access=createStore(Date.now,rosterFile?roster(JSON.parse(await readFile(rosterFile,'utf8'))):null);
const [flag, fixture, ...extra] = process.argv.slice(2);
if (flag && (flag !== '--demo' || !fixture || extra.length)) {
  throw new Error('Usage: node server.mjs [--demo path-to-private-synthetic.csv]');
}
const host = '127.0.0.1';
const port = 4876;
const routes = new Map([
  ...['first.js','powerpoint.js','story.mjs','atlas.mjs','icons.mjs','review.mjs','table.mjs','project.mjs','office.mjs','builder.mjs','history.mjs','board.mjs','world.mjs','journey.mjs','store.mjs','lock.mjs','ask.mjs','mailbox.mjs','learn.mjs','find.mjs','proof.mjs', 'renew.mjs', 'usual.mjs', 'decide.mjs', 'private.mjs','rooms.mjs','church.mjs','flock.mjs','territory.mjs','notes.mjs','feedback.mjs','reach.mjs','places.mjs','art.mjs','road.mjs','home.mjs','days.mjs','depth.mjs','threads.mjs','layouts.mjs','show.mjs','comfort.mjs','card.mjs','account.mjs','recover.mjs','sw.js'].map(file=>['/'+file,[file,'text/javascript; charset=utf-8']]),
  ['/app.webmanifest', ['app.webmanifest', 'application/manifest+json']],
  ...['icon-192.png','icon-512.png'].map(file=>['/'+file,[file,'image/png']]),
  ['/', ['index.html', 'text/html; charset=utf-8']],
  ['/styles.css', ['styles.css', 'text/css; charset=utf-8']],
  ['/app.mjs', ['app.mjs', 'text/javascript; charset=utf-8']],
  ['/model.mjs', ['model.mjs', 'text/javascript; charset=utf-8']],
  ['/slides.mjs', ['slides.mjs', 'text/javascript; charset=utf-8']],
  ['/chart.mjs', ['chart.mjs', 'text/javascript; charset=utf-8']],
  ['/directory-map.mjs', ['directory-map.mjs', 'text/javascript; charset=utf-8']],
  ['/philippines.mjs', ['philippines.mjs', 'text/javascript; charset=utf-8']],
  ['/instrument-sans.woff2', ['instrument-sans.woff2', 'font/woff2']],
  ['/bricolage-grotesque.woff2', ['bricolage-grotesque.woff2', 'font/woff2']],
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
  // Check and read through one open handle, so the file can't be swapped between the two.
  const handle = await open(fixture, 'r');
  let body;
  try {
    const info = await handle.stat();
    if (!info.isFile() || info.size > MAX_BYTES) throw new Error('Invalid demo file.');
    body = await handle.readFile();
  } finally {
    await handle.close();
  }
  if (body.length > MAX_BYTES) throw new Error('Invalid demo file.');
  parseImport(new TextDecoder('utf-8', { fatal: true }).decode(body));
  assets.set('/demo.csv', [body, 'text/csv; charset=utf-8']);
}
const security = {
  'Content-Security-Policy': "default-src 'none'; script-src 'self'; style-src 'self'; font-src 'self'; connect-src 'self'; img-src 'self' blob:; media-src blob:; manifest-src 'self'; worker-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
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
  if (request.url.startsWith('/review/') && request.method==='POST') {
    const respond=(code,data)=>reply(code,'application/json',JSON.stringify(data));
    if(request.headers.origin!=='http://'+host+':'+port || request.headers['content-type']!=='application/json')
      return respond(403,{});
    let body='';
    request.setEncoding('utf8');
    request.on('data',s=>{if(body.length<=8192)body+=s;});
    request.on('error',()=>{});
    request.on('end',()=>{
      if(body.length>8192)return respond(413,{});
      try {
        const result=access(request.url.slice(8),JSON.parse(body));
        respond(result?200:403,result||{});
      } catch { respond(400,{}); }
    });
    return;
  }
  if (!['GET', 'HEAD'].includes(request.method)) {
    return reply(405, 'text/plain', 'Method not allowed', { Allow: 'GET, HEAD' });
  }
  if (request.url === '/review-mode') return reply(200,'text/plain',rosterFile?'roster':'practice');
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
