// The sign of Open Knots: seven threads for the days of the week, and the seventh is gold.
// Loose threads stand for reports from many places. They tie into one open knot, and then rise as land. People can turn them.
import { markSvg } from './comfort.mjs';
// Morning on the sea: five blues, from deep water to the sky, then the first warm light and gold. The first list lies on light pages, the second on dark ones. styles.css holds the same colors as --t1 to --t7.
export const HUES_DAY = ['#1f4785', '#2a5db0', '#4380cc', '#649fd8', '#8fbbd9', '#e0a077', '#d99a1e'];
export const HUES = ['#4a78c4', '#5b8fe0', '#74aaea', '#93c2ee', '#b5d6ee', '#eda988', '#edb94a'];
const FINE = 7, LONG = 120;
export const STEPS = [['Gather', 'Reports arrive from many churches, each in its own way.'], ['Connect', 'Open Knots ties them into one record that stays with you.'], ['Present', 'The story rises where everyone can see it.']];

// The threads are worked out on the graphics card, so that they stay smooth while the rest of the page is busy.
// Every point knows its thread, its fine line and its place along it. Each thread is a mix of three forms.
const POINTS = `precision highp float;
attribute vec4 spot; // Thread, fine line, place from -1 to 1, and side.
uniform vec3 mixes[7], hues[7]; uniform vec2 room, middle; uniform float size, turn, tilt, wave, sharp;
varying vec4 ink; varying float side, wide;
float hill(float x, float at, float w) { float d = (x - at) / w; return exp(-d * d); }
vec3 place(float i, float f, float u, vec3 m) {
  float x = u * 2.5, k = (f - 3.) * .03;
  // Far apart, each on its own way.
  vec3 loose = vec3(x, (i - 3.) * .3 + .28 * sin(x * 1.1 + i * 1.9) + k * (1. + cos(x * 2. + i)), .7 * cos(x * .8 + i * 2.3) + k * 2.);
  // One line that crosses itself and stays open at both ends. From the side it is also the old Christian sign of the fish.
  float v = u * 1.22, r = i / 7. * 6.2831853 + v * 3.4 + f * .12, w = .13 + .025 * cos(f / 7. * 6.2831853 + v * 9.);
  vec2 way = normalize(vec2(3.8 * v, 1.7 * (1. - 3. * v * v)) + vec2(1e-5));
  vec3 knot = vec3(1.9 * (v * v - .72) - way.y * w * cos(r), 1.7 * v * (1. - v * v) + way.x * w * cos(r), .3 * v + w * sin(r));
  // Mountains, one behind the other, with the gold one far behind like the first light.
  float X = u * 2.6, back = i * 7. + f, high = .95 * hill(X, -1.1 + back * .009, .62) + 1.35 * hill(X, .45 - back * .007, .72) + .7 * hill(X, 1.75, .5);
  vec3 land = vec3(X, .75 - high * (.3 + back * .015) + .035 * sin(X * 9. + back * 1.7) + .02 * sin(X * 21. + back), 1.15 - back * .049);
  vec3 p = loose * m.x + knot * m.y + land * m.z;
  p.y += .02 * sin(wave * .9 + u * 5. + i);
  return p;
}
vec3 seen(vec3 p) {
  float x = p.x * cos(turn) + p.z * sin(turn), z = p.z * cos(turn) - p.x * sin(turn), near = 1. / (1. - (z * cos(tilt) + p.y * sin(tilt)) * .13);
  return vec3(middle + vec2(x, p.y * cos(tilt) - z * sin(tilt)) * size * near, z);
}
void main() {
  int n = int(spot.x + .5); vec3 m, hue;
  for (int j = 0; j < 7; j++) if (j == n) { m = mixes[j]; hue = hues[j]; }
  float u = spot.z, light = step(1.5, abs(spot.w));
  if (light > .5) { // A light goes along each thread, as a report on its way.
    u = fract(wave * .07 + spot.x * .37) * 2. - 1.; vec3 at = seen(place(spot.x, 3., u, m)); side = spot.w > 0. ? 1. : -1.; wide = -1.;
    vec2 corner = vec2(side, spot.y); ink = vec4(corner, 1. - pow(abs(u), 6.), 0.); at.xy += corner * 3.2;
    gl_Position = vec4(at.xy / room * vec2(2., -2.) + vec2(-1., 1.), 0., 1.); return;
  }
  vec3 a = seen(place(spot.x, spot.y, u, m)), b = seen(place(spot.x, spot.y, u + .008, m));
  vec2 along = b.xy - a.xy; along /= max(length(along), 1e-4);
  float main = step(abs(spot.y - 3.), .1), depth = clamp(.56 + a.z * .34, .16, 1.), edge = min(1., min((u + 1.02) * 2.8, (1.02 - u) * 2.8));
  wide = mix(1., 2.1, main) * (.7 + depth * .6) * .5; side = spot.w * (wide + 1. / sharp);
  a.xy += vec2(-along.y, along.x) * side;
  ink = vec4(hue, depth * edge * mix(.3, 1., main));
  gl_Position = vec4(a.xy / room * vec2(2., -2.) + vec2(-1., 1.), 0., 1.);
}`;
const INK = `precision highp float; varying vec4 ink; varying float side, wide; uniform float sharp; uniform vec3 spark;
void main() {
  if (wide < 0.) { float a = ink.z * clamp((2.2 - length(ink.xy) * 3.2) * sharp + .5, 0., 1.); gl_FragColor = vec4(spark * a, a); return; }
  float a = ink.w * clamp((wide - abs(side)) * sharp + .5, 0., 1.); gl_FragColor = vec4(ink.rgb * a, a);
}`;
const color = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255);
// One strip for all lines: a doubled point at each end hides the step from one line to the next.
function strip() {
  const out = [], put = (...x) => out.push(...x);
  for (let i = 0; i < 7; i++) for (let f = 0; f < FINE; f++) {
    for (let n = 0; n <= LONG; n++) { const u = n / LONG * 2 - 1; if (!n) put(i, f, u, -1); put(i, f, u, -1, i, f, u, 1); if (n === LONG) put(i, f, u, 1); }
  }
  for (let i = 0; i < 7; i++) put(i, -1, 0, -2, i, -1, 0, -2, i, -1, 0, 2, i, 1, 0, -2, i, 1, 0, 2, i, 1, 0, 2);
  return new Float32Array(out);
}
function painter(canvas) {
  const g = canvas.getContext('webgl', { alpha: true, antialias: false, depth: false, premultipliedAlpha: true });
  if (!g) return null;
  const program = g.createProgram();
  for (const [kind, words] of [[g.VERTEX_SHADER, POINTS], [g.FRAGMENT_SHADER, INK]]) { const part = g.createShader(kind); g.shaderSource(part, words); g.compileShader(part); g.attachShader(program, part); }
  g.linkProgram(program);
  if (!g.getProgramParameter(program, g.LINK_STATUS)) return null;
  g.useProgram(program);
  const data = strip(), at = Object.fromEntries(['mixes', 'hues', 'spark', 'room', 'middle', 'size', 'turn', 'tilt', 'wave', 'sharp'].map(name => [name, g.getUniformLocation(program, name)])), spot = g.getAttribLocation(program, 'spot');
  g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, data, g.STATIC_DRAW);
  g.enableVertexAttribArray(spot); g.vertexAttribPointer(spot, 4, g.FLOAT, false, 0, 0);
  const day = HUES_DAY.flatMap(color), night = HUES.flatMap(color); g.enable(g.BLEND); g.clearColor(0, 0, 0, 0);
  return view => {
    g.viewport(0, 0, canvas.width, canvas.height); g.clear(g.COLOR_BUFFER_BIT);
    // Light adds up on a dark page. On a light page the lines lie over each other like silk.
    const dark = document.documentElement.dataset.theme === 'dark'; g.uniform3fv(at.hues, dark ? night : day); g.uniform3fv(at.spark, dark ? [1, 1, 1] : color('#1f4785')); g.blendFunc(g.ONE, dark ? g.ONE : g.ONE_MINUS_SRC_ALPHA);
    g.uniform3fv(at.mixes, view.mixes); g.uniform2f(at.room, view.width, view.height); g.uniform2f(at.middle, view.x, view.y);
    for (const name of ['size', 'turn', 'tilt', 'wave', 'sharp']) g.uniform1f(at[name], view[name]);
    g.drawArrays(g.TRIANGLE_STRIP, 0, data.length / 4 - (view.still ? 42 : 0));
  };
}

export function threads({ calm = () => false, onStep }) {
  let canvas, paintNow, step = 1, turn = -.2, push = 0, seen = true, frame = 0, last = 0, held = false, width = 0, height = 0, changed = performance.now(), began = 0, quality = 1, slow = 0, counted = 0;
  const holder = document.createElement('div'), mixes = new Float32Array(21), speed = new Float32Array(21);
  holder.className = 'threads'; holder.setAttribute('aria-hidden', 'true');
  for (let i = 0; i < 7; i++) mixes[i * 3 + 1] = 1;
  function open() { canvas = document.createElement('canvas'); paintNow = painter(canvas); holder.replaceChildren(canvas); if (!paintNow) holder.innerHTML = markSvg; canvas.addEventListener('webglcontextlost', () => { paintNow = null; }); canvas.addEventListener('webglcontextrestored', () => { open(); fit(); }); }
  function paint(now) {
    if (!paintNow || !width) return;
    const still = calm(), wave = still ? 0 : now / 1000, narrow = width < 760;
    paintNow({ mixes, width, height, still, wave, turn: turn + (still ? 0 : .16 * Math.sin(wave * .23)), tilt: .16, sharp: canvas.width / width, size: narrow ? Math.min(width / 5.2, height / 3) : Math.min(width / 7.2, height / 3.2), x: narrow ? width / 2 : width * .7, y: height * .5 });
  }
  // Each thread is drawn toward its new form like a weight on a soft spring, so a change on the way never jumps. The gold one comes last.
  function follow(now, time) {
    for (let i = 0; i < 7; i++) if (now - began > i * 110) for (let j = 0; j < 3; j++) {
      const n = i * 3 + j, goal = j === step ? 1 : 0, w = 3.2, x = mixes[n] - goal, e = Math.exp(-w * time), c = speed[n] + w * x;
      mixes[n] = goal + (x + c * time) * e; speed[n] = (speed[n] - w * c * time) * e;
    }
  }
  function tick(now) {
    frame = 0;
    if (!holder.isConnected || !seen || document.hidden) { last = 0; return; }
    const gap = last ? now - last : 16; last = now;
    // A slow computer gets fewer pixels, never fewer frames.
    if (gap > 22) slow++;
    if (++counted === 40) { if (slow > 14 && quality > .4) { quality *= .7; fit(); } slow = counted = 0; }
    const time = Math.min(.05, gap / 1000), part = time * 60;
    if (!held) { turn += push * part; push *= .94 ** part; if (Math.abs(turn) > 1.2) push -= Math.sign(turn) * .002 * part; }
    if (now - changed > 9000 && !held) go((step + 1) % 3);
    follow(now, time); paint(now);
    if (!calm()) frame = requestAnimationFrame(tick);
  }
  const wake = () => { if (!frame) frame = requestAnimationFrame(tick); };
  function go(next) {
    changed = performance.now(); if (next === step) return;
    step = next; began = changed; onStep?.(step);
    if (calm()) { mixes.fill(0); speed.fill(0); for (let i = 0; i < 7; i++) mixes[i * 3 + step] = 1; paint(changed); } else wake();
  }
  function fit() { const w = holder.clientWidth, h = holder.clientHeight; if (!w || !h) return; const sharp = Math.min(2, devicePixelRatio || 1) * quality; width = w; height = h; canvas.width = Math.round(w * sharp); canvas.height = Math.round(h * sharp); paint(performance.now()); wake(); }
  open();
  new ResizeObserver(fit).observe(holder);
  new IntersectionObserver(([x]) => { seen = x.isIntersecting; if (seen) wake(); }).observe(holder);
  document.addEventListener('visibilitychange', () => { if (holder.isConnected) wake(); });
  // Dragging turns the threads. A finger can still scroll the page up and down.
  const drag = area => { area.addEventListener('pointerdown', event => {
    if (event.button || event.target.closest('button,a,input')) return;
    let x = event.clientX; held = true; area.setPointerCapture(event.pointerId);
    const move = e => { push = (e.clientX - x) * .006; turn += push; x = e.clientX; changed = performance.now(); if (calm()) paint(performance.now()); }, end = () => { held = false; area.removeEventListener('pointermove', move); };
    area.addEventListener('pointermove', move); area.addEventListener('pointerup', end, { once: true }); area.addEventListener('pointercancel', end, { once: true });
  }); };
  return { canvas: holder, go, drag, get step() { return step; } };
}
