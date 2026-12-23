// Race simulation: 8 karts (you + 7 rivals), items, laps and standings.
// Pure state + step(), so screenshot scenes can fast-forward the real rules.
import { POINTS, SAMPLES, TRACK_WIDTH, nearest, pointAt } from './track.js';

export const LAPS = 3;
export const RACERS = [
  { name: 'YOU', color: '#e63b2e', dark: '#9c1f14', helmet: '#ffd23e' },
  { name: 'Bao', color: '#2e7de6', dark: '#174a8c', helmet: '#ffffff' },
  { name: 'Mochi', color: '#f6f0e6', dark: '#b8a888', helmet: '#e63b2e' },
  { name: 'Pepper', color: '#37b24d', dark: '#1e6b2e', helmet: '#ffe066' },
  { name: 'Plum', color: '#9b3de6', dark: '#5c1f8c', helmet: '#ffd6f2' },
  { name: 'Sesame', color: '#33393f', dark: '#14181c', helmet: '#f2c14e' },
  { name: 'Peach', color: '#ff8fab', dark: '#c04a68', helmet: '#ffffff' },
  { name: 'Wasabi', color: '#8ac926', dark: '#527a12', helmet: '#22303c' },
];
export const ITEMS = {
  chili: { label: 'Chili Boost', icon: '🌶' },
  bubble: { label: 'Bubble Shield', icon: '🫧' },
  soap: { label: 'Soap Slick', icon: '🧼' },
  magnet: { label: 'Lucky Magnet', icon: '🧲' },
};
// Item boxes: rows across the track at these progress points.
export const BOX_ROWS = [0.16, 0.38, 0.60, 0.82];
export const BOOST_PADS = [0.27, 0.50, 0.72, 0.94];

const TOP_SPEED = 430;          // px/s on asphalt
const wrapPi = (a) => Math.atan2(Math.sin(a), Math.cos(a));

export function createWorld(seed = 1) {
  let rngState = seed >>> 0 || 1;
  const rnd = () => { rngState = (Math.imul(rngState, 1664525) + 1013904223) >>> 0; return rngState / 4294967296; };

  const state = {
    time: 0, phase: 'grid', countdown: 3.6, message: '', messageT: 0,
    karts: [], boxes: [], slicks: [], particles: [], finishOrder: [],
  };

  function reset() {
    state.time = 0; state.phase = 'grid'; state.countdown = 3.6;
    state.message = ''; state.messageT = 0; state.slicks = []; state.particles = [];
    state.finishOrder = [];
    state.karts = RACERS.map((r, i) => {
      // Staggered grid just behind the start line; you start 4th.
      const slot = i === 0 ? 3 : i < 4 ? i - 1 : i;
      const row = Math.floor(slot / 2), col = slot % 2;
      const u = 1 - (row * 0.021 + 0.014);
      const p = pointAt(u, col === 0 ? -42 : 42);
      return {
        ...r, id: i, player: i === 0, x: p.x, y: p.y, angle: p.angle, speed: 0,
        sample: Math.floor(u * SAMPLES), total: (u - 1) * SAMPLES, lap: 1,
        item: null, boost: 0, shield: 0, spin: 0, drift: 0, driftCharge: 0,
        skill: 0.90 + rnd() * 0.10, lane: (rnd() - 0.5) * 90, laneT: rnd() * 4,
        finished: false, finishTime: 0, lapStart: 0, bestLap: 0, offTrack: false,
        itemT: 2 + rnd() * 5, wheel: 0,
      };
    });
    state.boxes = [];
    for (const u of BOX_ROWS) for (const side of [-52, 0, 52]) {
      const p = pointAt(u, side);
      state.boxes.push({ x: p.x, y: p.y, u, side, active: true, respawn: 0, spin: rnd() * 6 });
    }
  }

  function puff(x, y, color, n, spread = 60, life = 0.5, size = 5) {
    for (let i = 0; i < n; i++) state.particles.push({
      x, y, vx: (rnd() - 0.5) * spread, vy: (rnd() - 0.5) * spread,
      life: life * (0.6 + rnd() * 0.7), max: life, color, size: size * (0.6 + rnd()),
    });
  }

  function useItem(k) {
    if (!k.item || k.finished) return;
    const item = k.item; k.item = null;
    if (item === 'chili') { k.boost = Math.max(k.boost, 1.6); puff(k.x, k.y, '#ff7b33', 16, 120, 0.5, 7); }
    if (item === 'bubble') { k.shield = 8; puff(k.x, k.y, '#9be7ff', 12, 80, 0.6, 6); }
    if (item === 'soap') {
      const bx = k.x - Math.cos(k.angle) * 44, by = k.y - Math.sin(k.angle) * 44;
      state.slicks.push({ x: bx, y: by, life: 14, owner: k.id, grace: 1.2 });
    }
    if (item === 'magnet') { k.boost = Math.max(k.boost, 1.1); k.shield = Math.max(k.shield, 4); puff(k.x, k.y, '#ffd23e', 18, 140, 0.7, 6); }
    if (k.player) say(ITEMS[item].label + '!');
  }
  function say(text) { state.message = text; state.messageT = 1.6; }

  function steerAI(k, dt) {
    k.laneT -= dt;
    if (k.laneT <= 0) { k.lane = (rnd() - 0.5) * 96; k.laneT = 2.5 + rnd() * 3.5; }
    const ahead = 26 + Math.abs(k.speed) * 0.09;
    const target = pointAt((k.sample + ahead) / SAMPLES, k.lane);
    const want = Math.atan2(target.y - k.y, target.x - k.x);
    const diff = wrapPi(want - k.angle);
    const steer = Math.max(-1, Math.min(1, diff * 2.4));
    // Slow for sharp bends ahead.
    const bend = Math.abs(wrapPi(POINTS[(k.sample + 34) % SAMPLES].angle - POINTS[k.sample].angle));
    let top = TOP_SPEED * k.skill * (bend > 0.55 ? 0.62 : bend > 0.32 ? 0.8 : 1);
    // Gentle rubber-banding keeps the pack honest but beatable.
    const player = state.karts[0];
    const gap = (player.total - k.total) / SAMPLES;
    top *= 1 + Math.max(-0.05, Math.min(0.07, gap * 0.10));
    if (k.item) { k.itemT -= dt; if (k.itemT <= 0) { useItem(k); k.itemT = 3 + rnd() * 6; } }
    return { steer, throttle: k.speed < top ? 1 : 0, brake: k.speed > top + 60, drift: false };
  }

  function stepKart(k, input, dt) {
    const near = nearest(k.x, k.y, k.sample);
    const delta = ((near.index - k.sample + SAMPLES * 1.5) % SAMPLES) - SAMPLES / 2;
    k.total += delta; k.sample = near.index;
    k.offTrack = near.dist > TRACK_WIDTH / 2 - 6;

    if (k.spin > 0) { k.spin -= dt; k.angle += dt * 11; k.speed *= Math.max(0, 1 - dt * 2.4); }
    else {
      const grip = k.offTrack ? 0.55 : 1;
      const turn = 2.55 * grip * Math.min(1, Math.abs(k.speed) / 130) * (k.speed < 0 ? -1 : 1);
      k.angle += input.steer * turn * dt * (input.drift ? 1.45 : 1);
      if (input.drift && Math.abs(input.steer) > 0.2 && k.speed > 240) {
        k.drift = Math.min(1, k.drift + dt * 1.6); k.driftCharge += dt;
        if (rnd() < 0.7) puff(k.x - Math.cos(k.angle) * 20, k.y - Math.sin(k.angle) * 20, k.driftCharge > 0.8 ? '#ffd23e' : '#dfe9f5', 1, 40, 0.35, 4);
      } else {
        if (k.driftCharge > 0.8) { k.boost = Math.max(k.boost, 0.9); if (k.player) say('Drift Boost!'); }
        k.drift = 0; k.driftCharge = 0;
      }
      let top = TOP_SPEED * (k.player ? 1 : k.skill);
      if (k.offTrack) top = 175;
      if (k.boost > 0) top = 640;
      if (input.throttle) k.speed += (k.boost > 0 ? 560 : 330) * dt;
      else if (input.brake) k.speed -= 460 * dt;
      else k.speed -= k.speed * 0.55 * dt;
      k.speed = Math.max(-110, Math.min(top, k.speed));
      if (!input.throttle && k.speed > top) k.speed = Math.max(top, k.speed - 300 * dt);
    }
    k.boost = Math.max(0, k.boost - dt);
    k.shield = Math.max(0, k.shield - dt);
    k.x += Math.cos(k.angle) * k.speed * dt;
    k.y += Math.sin(k.angle) * k.speed * dt;
    k.wheel += k.speed * dt * 0.05;
    if (k.boost > 0 && rnd() < 0.9)
      puff(k.x - Math.cos(k.angle) * 30, k.y - Math.sin(k.angle) * 30, rnd() < 0.5 ? '#ff7b33' : '#ffd23e', 1, 30, 0.3, 8);
    if (k.offTrack && Math.abs(k.speed) > 60 && rnd() < 0.5)
      puff(k.x, k.y, '#8a6b45', 1, 50, 0.5, 6);

    // Laps: total counts samples travelled; the line sits at total = lap * SAMPLES.
    const lapNow = Math.floor(k.total / SAMPLES) + 1;
    if (lapNow > k.lap && !k.finished) {
      const lapTime = state.time - k.lapStart;
      if (k.lap >= 1 && lapTime > 5) k.bestLap = k.bestLap ? Math.min(k.bestLap, lapTime) : lapTime;
      k.lapStart = state.time; k.lap = lapNow;
      if (k.lap > LAPS) {
        k.finished = true; k.finishTime = state.time; state.finishOrder.push(k.id);
        if (k.player) { state.phase = 'finished'; say('Finish!'); }
      } else if (k.player) say(k.lap === LAPS ? 'Final Lap!' : 'Lap ' + k.lap);
    }
  }

  function interactions(dt) {
    for (const k of state.karts) {
      for (const b of state.boxes) {
        if (!b.active) { b.respawn -= dt; if (b.respawn <= 0) b.active = true; continue; }
        if (!k.item && !k.finished && Math.hypot(k.x - b.x, k.y - b.y) < 42) {
          b.active = false; b.respawn = 6;
          const roll = rnd();
          k.item = roll < 0.38 ? 'chili' : roll < 0.62 ? 'bubble' : roll < 0.86 ? 'soap' : 'magnet';
          puff(b.x, b.y, '#ffe066', 12, 110, 0.5, 6);
          if (k.player) say('Got ' + ITEMS[k.item].label + ' — Space!');
        }
      }
      for (const u of BOOST_PADS) {
        const p = pointAt(u, 0);
        if (Math.hypot(k.x - p.x, k.y - p.y) < 52 && k.boost < 0.7) k.boost = 0.7;
      }
      for (const s of state.slicks) {
        if (s.grace > 0 || k.spin > 0 || k.finished) continue;
        if (Math.hypot(k.x - s.x, k.y - s.y) < 34) {
          if (k.shield > 0) { k.shield = 0; s.life = 0; puff(k.x, k.y, '#9be7ff', 14, 120, 0.5, 6); if (k.player) say('Shield saved you!'); }
          else { k.spin = 1.1; s.life = 0; puff(k.x, k.y, '#cfe8ff', 16, 130, 0.6, 7); if (k.player) say('Soap spin!'); }
        }
      }
    }
    state.slicks = state.slicks.filter((s) => (s.life -= dt) > 0 && (s.grace -= dt, true));
    // Kart-to-kart bumps.
    for (let i = 0; i < state.karts.length; i++) for (let j = i + 1; j < state.karts.length; j++) {
      const a = state.karts[i], b = state.karts[j];
      const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
      if (d > 0.01 && d < 46) {
        const push = (46 - d) / 2, ux = dx / d, uy = dy / d;
        a.x -= ux * push; a.y -= uy * push; b.x += ux * push; b.y += uy * push;
        const avg = (a.speed + b.speed) / 2;
        a.speed += (avg - a.speed) * 0.25; b.speed += (avg - b.speed) * 0.25;
      }
    }
  }

  /** input: {steer:-1..1, throttle, brake, drift, item} for the player (or null = autopilot). */
  function step(dt, input) {
    state.messageT = Math.max(0, state.messageT - dt);
    for (const p of state.particles) { p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; }
    state.particles = state.particles.filter((p) => p.life > 0);
    if (state.phase === 'grid') {
      state.countdown -= dt;
      if (state.countdown <= 0) { state.phase = 'racing'; say('GO!'); for (const k of state.karts) k.lapStart = 0; }
      return;
    }
    if (state.phase !== 'racing' && state.phase !== 'finished') return;
    state.time += dt;
    for (const k of state.karts) {
      let inp;
      if (k.finished) inp = steerAI(k, dt);
      else if (k.player && input) { inp = input; if (input.item) useItem(k); }
      else inp = steerAI(k, dt);
      stepKart(k, inp, dt);
    }
    interactions(dt);
    if (state.phase === 'finished' && state.finishOrder.length >= state.karts.length) state.phase = 'done';
  }

  function standings() {
    return [...state.karts].sort((a, b) =>
      (b.finished - a.finished) || (a.finished ? a.finishTime - b.finishTime : b.total - a.total));
  }
  function playerPlace() { return standings().findIndex((k) => k.player) + 1; }

  reset();
  return { state, reset, step, standings, playerPlace, useItem };
}
