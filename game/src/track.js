// The circuit: a closed Catmull-Rom loop sampled into points with tangents.
// Everything (physics, AI, minimap, kerbs) reads this one sampled centreline.
export const TRACK_WIDTH = 168;
export const SAMPLES = 480;

// Starts on the top straight so the grid and finish line sit on flat road.
const CONTROL = [
  [1000, 300], [1300, 300], [1620, 520], [1960, 430], [2240, 700],
  [2050, 1080], [1600, 980], [1320, 1240], [900, 1330], [560, 1330],
  [420, 1180], [420, 560], [760, 300],
];

function catmull(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  return {
    x: 0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    y: 0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  };
}

export const POINTS = [];
for (let i = 0; i < SAMPLES; i++) {
  const seg = Math.floor((i / SAMPLES) * CONTROL.length);
  const t = (i / SAMPLES) * CONTROL.length - seg;
  const n = CONTROL.length;
  POINTS.push(catmull(CONTROL[(seg + n - 1) % n], CONTROL[seg], CONTROL[(seg + 1) % n], CONTROL[(seg + 2) % n], t));
}
for (let i = 0; i < SAMPLES; i++) {
  const a = POINTS[(i + SAMPLES - 1) % SAMPLES], b = POINTS[(i + 1) % SAMPLES];
  const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy) || 1;
  POINTS[i].tx = dx / len; POINTS[i].ty = dy / len;      // tangent (direction of travel)
  POINTS[i].nx = -dy / len; POINTS[i].ny = dx / len;     // normal (left side)
  POINTS[i].angle = Math.atan2(dy, dx);
}
export const TRACK_LENGTH = POINTS.reduce((sum, p, i) => {
  const q = POINTS[(i + 1) % SAMPLES];
  return sum + Math.hypot(q.x - p.x, q.y - p.y);
}, 0);

/** Point at fractional progress u in [0,1), shifted sideways by `side` px. */
export function pointAt(u, side = 0) {
  const f = (((u % 1) + 1) % 1) * SAMPLES;
  const i = Math.floor(f) % SAMPLES, j = (i + 1) % SAMPLES, t = f - Math.floor(f);
  const a = POINTS[i], b = POINTS[j];
  return {
    x: a.x + (b.x - a.x) * t + a.nx * side,
    y: a.y + (b.y - a.y) * t + a.ny * side,
    angle: a.angle, nx: a.nx, ny: a.ny,
  };
}

/** Nearest centreline sample to (x,y), searching near `hint` first. Returns {index, dist, side}. */
export function nearest(x, y, hint = -1) {
  let best = -1, bestD = Infinity;
  const scan = (i) => {
    const p = POINTS[((i % SAMPLES) + SAMPLES) % SAMPLES];
    const d = (p.x - x) ** 2 + (p.y - y) ** 2;
    if (d < bestD) { bestD = d; best = ((i % SAMPLES) + SAMPLES) % SAMPLES; }
  };
  if (hint >= 0) { for (let k = -40; k <= 40; k++) scan(hint + k); }
  else { for (let i = 0; i < SAMPLES; i += 4) scan(i); for (let k = -4; k <= 4; k++) scan(best + k); }
  const p = POINTS[best];
  return { index: best, dist: Math.sqrt(bestD), side: (x - p.x) * p.nx + (y - p.y) * p.ny };
}

// Deterministic scenery, kept clear of the asphalt.
function mulberry(seed) {
  return () => { seed = (seed + 0x6D2B79F5) | 0; let z = Math.imul(seed ^ (seed >>> 15), 1 | seed); z ^= z + Math.imul(z ^ (z >>> 7), 61 | z); return ((z ^ (z >>> 14)) >>> 0) / 4294967296; };
}
export const TREES = [], FLOWERS = [], ROCKS = [];
{
  const rnd = mulberry(20261223);
  for (let tries = 0; tries < 900 && TREES.length < 130; tries++) {
    const x = 60 + rnd() * 2540, y = 60 + rnd() * 1480;
    if (nearest(x, y).dist > TRACK_WIDTH / 2 + 46) TREES.push({ x, y, r: 20 + rnd() * 26, tone: rnd() });
  }
  for (let tries = 0; tries < 700 && FLOWERS.length < 240; tries++) {
    const x = 40 + rnd() * 2580, y = 40 + rnd() * 1520;
    if (nearest(x, y).dist > TRACK_WIDTH / 2 + 18) FLOWERS.push({ x, y, c: Math.floor(rnd() * 4) });
  }
  for (let tries = 0; tries < 300 && ROCKS.length < 36; tries++) {
    const x = 60 + rnd() * 2540, y = 60 + rnd() * 1480;
    if (nearest(x, y).dist > TRACK_WIDTH / 2 + 30) ROCKS.push({ x, y, r: 8 + rnd() * 14 });
  }
}
export const WORLD = { w: 2660, h: 1600 };
