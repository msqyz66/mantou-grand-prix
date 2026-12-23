// Boot, input and the fixed-step loop. Screens: title -> grid countdown -> race -> finish.
// ?seed=N fixes item rolls; ?shot=title|grid|race|finish stages a screenshot scene.
import { createWorld } from './world.js';
import { createRenderer, SCREEN_TITLE, SCREEN_PLAY, SCREEN_PAUSED, SCREEN_FINISH } from './render.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';

const STEP = 1 / 60;
const params = new URLSearchParams(window.location.search);
const seed = Number.parseInt(params.get('seed') ?? '', 10) || 20261223;
const world = createWorld(seed);
const renderer = createRenderer(document.getElementById('game'));
const audio = createAudio();
const status = document.getElementById('status');

let screen = SCREEN_TITLE;
const keys = new Set();
let itemQueued = false, lastCount = 4, lastPhase = 'grid', lastItem = null;

function startRace() {
  audio.unlock();
  world.reset();
  renderer.snapCamera();
  screen = SCREEN_PLAY; lastCount = 4; lastPhase = 'grid';
  status.textContent = 'Race starting. You are on the grid.';
}
window.addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
  if (e.repeat) return;
  keys.add(k);
  if (k === ' ') itemQueued = true;
  if (k === 'enter' && (screen === SCREEN_TITLE || screen === SCREEN_FINISH)) startRace();
  if (k === 'p' && (screen === SCREEN_PLAY || screen === SCREEN_PAUSED))
    screen = screen === SCREEN_PLAY ? SCREEN_PAUSED : SCREEN_PLAY;
  if (k === 'r' && screen !== SCREEN_TITLE) startRace();
  if (k === 'm') status.textContent = audio.toggleMute() ? 'Sound off' : 'Sound on';
});
window.addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
window.addEventListener('pointerdown', () => {
  audio.unlock();
  if (screen === SCREEN_TITLE) startRace();
});
// Touch: left/right halves steer, top half accelerates, tap with two fingers uses the item.
let touches = [];
window.addEventListener('touchstart', (e) => { touches = [...e.touches]; if (touches.length === 2) itemQueued = true; }, { passive: true });
window.addEventListener('touchend', (e) => { touches = [...e.touches]; }, { passive: true });

function readInput() {
  let steer = 0, throttle = false, brake = false, drift = false;
  if (keys.has('arrowleft') || keys.has('a')) steer -= 1;
  if (keys.has('arrowright') || keys.has('d')) steer += 1;
  if (keys.has('arrowup') || keys.has('w')) throttle = true;
  if (keys.has('arrowdown') || keys.has('s')) brake = true;
  if (keys.has('shift')) drift = true;
  for (const t of touches) {
    if (t.clientX < window.innerWidth / 2) steer -= 1; else steer += 1;
    if (t.clientY < window.innerHeight * 0.6) throttle = true;
  }
  const item = itemQueued; itemQueued = false;
  return { steer: Math.max(-1, Math.min(1, steer)), throttle, brake, drift, item };
}

function soundCues() {
  const s = world.state, me = s.karts[0];
  if (s.phase === 'grid') {
    const n = Math.ceil(s.countdown - 0.6);
    if (n !== lastCount && n >= 0) { audio.countdown(n === 0); lastCount = n; }
  }
  if (s.phase !== lastPhase) {
    if (s.phase === 'finished') { audio.fanfare(); status.textContent = `Finished ${world.playerPlace()} of 8.`; }
    lastPhase = s.phase;
  }
  if (me.item !== lastItem) { if (me.item) audio.item(); lastItem = me.item; }
  if (me.boost > 1.4) audio.boost();
  audio.engine(me.speed / 430, screen === SCREEN_PLAY && s.phase === 'racing');
}

const shot = params.get('shot');
if (shot) {
  screen = stageShot(shot, world);
  renderer.snapCamera();
  let painted = 0;
  const paint = () => {
    renderer.draw(world.state, screen, world);
    if (++painted < 3) requestAnimationFrame(paint);
    else window.__shotReady = true;
  };
  requestAnimationFrame(paint);
} else {
  let last = performance.now(), acc = 0;
  const frame = (now) => {
    acc += Math.min(0.25, (now - last) / 1000); last = now;
    if (screen === SCREEN_PLAY || screen === SCREEN_FINISH) {
      while (acc >= STEP) {
        world.step(STEP, screen === SCREEN_PLAY ? readInput() : null);
        acc -= STEP;
      }
      if (world.state.phase === 'finished' || world.state.phase === 'done') screen = SCREEN_FINISH;
      soundCues();
    } else acc = 0;
    renderer.draw(world.state, screen, world);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
