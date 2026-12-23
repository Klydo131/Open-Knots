// The sign of Open Knots: seven threads for the days of the week, and the seventh is gold.
// Loose threads stand for reports from many places. They tie into one open knot, and then rise as land. People can turn them.
export const HUES = ['#4f6bff', '#5b8dff', '#58aef5', '#4fc7e3', '#4fd6bd', '#7fdc9a', '#f0c35a'];
const FINE = 7, LONG = 120, CHUNK = 3, TAU = Math.PI * 2;
const hill = (x, at, wide) => Math.exp(-(((x - at) / wide) ** 2));
const FORMS = [
  // Far apart, each on its own way.
  (i, f, u) => { const x = u * 2.5, k = (f - 3) * .03; return [x, (i - 3) * .3 + .28 * Math.sin(x * 1.1 + i * 1.9) + k * (1 + Math.cos(x * 2 + i)), .7 * Math.cos(x * .8 + i * 2.3) + k * 2]; },
  // One line that crosses itself and stays open at both ends. From the side it is also the old Christian sign of the fish.
  (i, f, u) => { const v = u * 1.22, turn = i / 7 * TAU + v * 3.4, wide = .13 + .025 * Math.cos(f / FINE * TAU + v * 9), out = wide * Math.cos(turn + f * .12), up = wide * Math.sin(turn + f * .12), a = 3.8 * v, b = 1.7 * (1 - 3 * v * v), l = Math.hypot(a, b) || 1; return [1.9 * (v * v - .72) - b / l * out, 1.7 * v * (1 - v * v) + a / l * out, .3 * v + up]; },
  // Mountains, one behind the other, with the gold one far behind like the first light.
  (i, f, u) => { const x = u * 2.6, back = i * FINE + f, z = 1.15 - back * .049, high = .95 * hill(x, -1.1 + back * .009, .62) + 1.35 * hill(x, .45 - back * .007, .72) + .7 * hill(x, 1.75, .5); return [x, .75 - high * (.3 + back * .015) + .035 * Math.sin(x * 9 + back * 1.7) + .02 * Math.sin(x * 21 + back), z]; },
];
export const STEPS = [['Gather', 'Reports arrive from many churches, each in its own way.'], ['Connect', 'Open Knots ties them into one record that stays with you.'], ['Present', 'The story rises where everyone can see it.']];

export function threads({ calm = () => false, onStep }) {
  const canvas = document.createElement('canvas'), g = canvas.getContext('2d');
  canvas.className = 'threads'; canvas.setAttribute('aria-hidden', 'true');
  let step = 1, from = FORMS[1], since = -1e9, turn = -.2, tilt = .16, push = 0, seen = true, frame = 0, last = 0, held = false, width = 0, height = 0, changed = performance.now();
  const line = [];
  for (let k = 0; k <= LONG; k++) line.push([0, 0, 0]);
  function paint(now) {
    const part = calm() ? 1 : Math.min(1, (now - since) / 2600), wave = calm() ? 0 : now / 1000, narrow = width < 760, size = narrow ? Math.min(width / 5.2, height / 3) : Math.min(width / 7.2, height / 3.2), cx = narrow ? width / 2 : width * .7, cy = height * .5;
    g.clearRect(0, 0, width, height); g.globalCompositeOperation = 'lighter'; g.lineCap = 'butt';
    const a = turn + (calm() ? 0 : .16 * Math.sin(wave * .23)), ca = Math.cos(a), sa = Math.sin(a), ct = Math.cos(tilt), st = Math.sin(tilt), form = FORMS[step];
    for (let i = 0; i < 7; i++) {
      // Threads come one after the other, the gold one last.
      const t = Math.min(1, Math.max(0, part * 1.6 - i * .1)), k = t * t * (3 - 2 * t);
      g.strokeStyle = HUES[i];
      for (let f = 0; f < FINE; f++) {
        for (let n = 0; n <= LONG; n++) {
          const u = n / LONG * 2 - 1, q = form(i, f, u), p = k < 1 ? from(i, f, u) : q, breath = .02 * Math.sin(wave * .9 + u * 5 + i);
          const x = p[0] + (q[0] - p[0]) * k, y = p[1] + (q[1] - p[1]) * k + breath, z = p[2] + (q[2] - p[2]) * k, X = x * ca + z * sa, Z = z * ca - x * sa, near = 1 / (1 - (Z * ct + y * st) * .13);
          const s = line[n]; s[0] = cx + X * size * near; s[1] = cy + (y * ct - Z * st) * size * near; s[2] = Z;
        }
        for (let n = 0; n < LONG; n += CHUNK) {
          const edge = Math.min(1, (n + 1) / 22, (LONG - n) / 22), depth = Math.min(1, Math.max(.16, .56 + line[n][2] * .34));
          g.globalAlpha = depth * edge * (f === 3 ? 1 : .55); g.lineWidth = (f === 3 ? 2.1 : 1) * (.7 + depth * .6);
          g.beginPath(); g.moveTo(line[n][0], line[n][1]); for (let m = 1; m <= CHUNK; m++) g.lineTo(line[n + m][0], line[n + m][1]); g.stroke();
        }
      }
    }
    // A light goes along each thread, as a report on its way.
    if (!calm()) for (let i = 0; i < 7; i++) {
      const u = ((wave * .07 + i * .37) % 1) * 2 - 1, q = form(i, 3, u), p = from(i, 3, u), t = Math.min(1, Math.max(0, part * 1.6 - i * .1)), k = t * t * (3 - 2 * t), [x, y, z] = q.map((v, j) => p[j] + (v - p[j]) * k), X = x * ca + z * sa, Z = z * ca - x * sa, near = 1 / (1 - (Z * ct + y * st) * .13);
      g.globalAlpha = 1 - Math.abs(u) ** 6; g.fillStyle = '#fff'; g.beginPath(); g.arc(cx + X * size * near, cy + (y * ct - Z * st) * size * near, 2.2, 0, TAU); g.fill();
    }
    g.globalAlpha = 1;
  }
  function tick(now) {
    frame = 0;
    if (!canvas.isConnected || !seen || document.hidden) return;
    if (now - last > 30) { last = now; if (!held) { turn += push; push *= .94; if (Math.abs(turn) > 1.2) push -= Math.sign(turn) * .002; } if (now - changed > 9000 && !held) go((step + 1) % 3); paint(now); }
    if (!calm()) frame = requestAnimationFrame(tick);
  }
  const wake = () => { if (!frame) frame = requestAnimationFrame(tick); };
  function go(next) { const before = step, was = from, share = Math.min(1, (performance.now() - since) / 2600); if (next === before) { changed = performance.now(); return; } from = share < 1 ? (i, f, u) => { const t = Math.min(1, Math.max(0, share * 1.6 - i * .1)), k = t * t * (3 - 2 * t), a = was(i, f, u), b = FORMS[before](i, f, u); return a.map((v, j) => v + (b[j] - v) * k); } : FORMS[before]; step = next; since = changed = performance.now(); onStep?.(step); wake(); }
  const fit = () => { const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return; const sharp = Math.min(2, devicePixelRatio || 1); width = w; height = h; canvas.width = Math.round(w * sharp); canvas.height = Math.round(h * sharp); g.setTransform(sharp, 0, 0, sharp, 0, 0); paint(performance.now()); wake(); };
  new ResizeObserver(fit).observe(canvas);
  new IntersectionObserver(([x]) => { seen = x.isIntersecting; if (seen) wake(); }).observe(canvas);
  document.addEventListener('visibilitychange', () => { if (canvas.isConnected) wake(); });
  // Dragging turns the threads. A finger can still scroll the page up and down.
  const drag = area => { area.addEventListener('pointerdown', event => {
    if (event.button || event.target.closest('button,a,input')) return;
    let x = event.clientX; held = true; area.setPointerCapture(event.pointerId);
    const move = e => { push = (e.clientX - x) * .006; turn += push; x = e.clientX; changed = performance.now(); if (calm()) paint(performance.now()); }, end = () => { held = false; area.removeEventListener('pointermove', move); };
    area.addEventListener('pointermove', move); area.addEventListener('pointerup', end, { once: true }); area.addEventListener('pointercancel', end, { once: true });
  }); };
  return { canvas, go, drag, get step() { return step; } };
}
