// Canvas renderer: a sunny top-down circuit, chunky karts, and a bold HUD.
// The camera follows the player; title/finish screens reuse the live world.
import { POINTS, SAMPLES, TRACK_WIDTH, TREES, FLOWERS, ROCKS, WORLD, pointAt } from './track.js';
import { ITEMS, LAPS, BOOST_PADS } from './world.js';

export const SCREEN_TITLE = 'title', SCREEN_PLAY = 'play', SCREEN_PAUSED = 'paused', SCREEN_FINISH = 'finish';
const FLOWER_COLORS = ['#ffffff', '#ffd6f2', '#ffe066', '#ff8fab'];
const fmt = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}.${Math.floor((t % 1) * 10)}`;
const ordinal = (n) => n + (['th', 'st', 'nd', 'rd'][n % 10 <= 3 && Math.floor(n / 10) !== 1 ? n % 10 : 0]);

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  let W = 0, H = 0, camX = 0, camY = 0, camInit = false;
  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    W = window.innerWidth; H = window.innerHeight;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  window.addEventListener('resize', resize); resize();

  function path(points, close = true) {
    ctx.beginPath();
    points.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
    if (close) ctx.closePath();
  }
  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }

  function drawGround(state) {
    ctx.fillStyle = '#79b657'; ctx.fillRect(camX - W, camY - H, W * 2.4, H * 2.4);
    // Mow stripes.
    ctx.fillStyle = 'rgba(255,255,255,0.055)';
    for (let x = Math.floor((camX - W) / 180) * 180; x < camX + W; x += 360) ctx.fillRect(x, camY - H, 180, H * 2.4);
    // A pond and a sandy patch inside the loop.
    ctx.fillStyle = '#5ec8e6';
    ctx.beginPath(); ctx.ellipse(1180, 760, 250, 130, 0.3, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.beginPath(); ctx.ellipse(1100, 720, 130, 46, 0.3, 0, 7); ctx.fill();
    ctx.fillStyle = '#ecd28f';
    ctx.beginPath(); ctx.ellipse(1760, 760, 150, 84, -0.4, 0, 7); ctx.fill();
    for (const f of FLOWERS) { ctx.fillStyle = FLOWER_COLORS[f.c]; ctx.beginPath(); ctx.arc(f.x, f.y, 4, 0, 7); ctx.fill(); }
    for (const r of ROCKS) { ctx.fillStyle = '#9aa3a8'; ctx.beginPath(); ctx.ellipse(r.x, r.y, r.r, r.r * 0.7, 0.4, 0, 7); ctx.fill(); }
  }

  function drawTrack(state) {
    // Kerbs: alternating red/white segments just outside the asphalt.
    for (let i = 0; i < SAMPLES; i += 4) {
      const a = POINTS[i], b = POINTS[(i + 4) % SAMPLES];
      ctx.strokeStyle = (i / 4) % 2 ? '#e63b2e' : '#f6f0e6';
      ctx.lineWidth = TRACK_WIDTH + 26; ctx.lineCap = 'butt';
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    }
    path(POINTS); ctx.strokeStyle = '#4a4f57'; ctx.lineWidth = TRACK_WIDTH; ctx.lineJoin = 'round'; ctx.stroke();
    path(POINTS); ctx.strokeStyle = '#565c65'; ctx.lineWidth = TRACK_WIDTH - 14; ctx.stroke();
    // Centre dashes.
    ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 5; ctx.setLineDash([26, 34]);
    path(POINTS); ctx.stroke(); ctx.setLineDash([]);
    // Start/finish checker strip + banner poles.
    const s = pointAt(0, 0), hw = TRACK_WIDTH / 2;
    ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(s.angle);
    for (let r = 0; r < 3; r++) for (let c = 0; c < 12; c++) {
      ctx.fillStyle = (r + c) % 2 ? '#16181c' : '#ffffff';
      ctx.fillRect(-14 + r * 10, -hw + c * (TRACK_WIDTH / 12), 10, TRACK_WIDTH / 12);
    }
    ctx.restore();
    for (const side of [-hw - 26, hw + 26]) {
      const p = pointAt(0, side);
      ctx.fillStyle = '#33393f'; ctx.fillRect(p.x - 5, p.y - 5, 10, 10);
    }
    // Boost pads: glowing chevrons.
    for (const u of BOOST_PADS) {
      const p = pointAt(u, 0);
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.angle);
      const pulse = 0.65 + 0.35 * Math.sin(state.time * 6 + u * 40);
      ctx.fillStyle = `rgba(255,160,40,${pulse})`;
      for (let i = -1; i <= 1; i++) {
        ctx.beginPath();
        ctx.moveTo(i * 26 - 12, -34); ctx.lineTo(i * 26 + 14, 0); ctx.lineTo(i * 26 - 12, 34);
        ctx.lineTo(i * 26 - 24, 0); ctx.closePath(); ctx.fill();
      }
      ctx.restore();
    }
    // Item boxes: spinning gift cubes.
    for (const b of state.boxes) {
      if (!b.active) continue;
      const bob = Math.sin(state.time * 3 + b.spin) * 4;
      ctx.save(); ctx.translate(b.x, b.y + bob); ctx.rotate(state.time * 1.8 + b.spin);
      ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.beginPath(); ctx.ellipse(0, 22 - bob, 20, 7, 0, 0, 7); ctx.fill();
      const g = ctx.createLinearGradient(-20, -20, 20, 20);
      g.addColorStop(0, '#ffe066'); g.addColorStop(0.5, '#ff9f43'); g.addColorStop(1, '#ff6b9d');
      ctx.fillStyle = g; roundRect(-20, -20, 40, 40, 8); ctx.fill();
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3; ctx.stroke();
      ctx.fillStyle = '#ffffff'; ctx.font = 'bold 24px system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('?', 0, 1);
      ctx.restore();
    }
    for (const s2 of state.slicks) {
      ctx.fillStyle = 'rgba(190,230,255,0.85)';
      ctx.beginPath(); ctx.ellipse(s2.x, s2.y, 26, 18, 0.5, 0, 7); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.9)';
      for (const [dx, dy, r] of [[-10, -4, 6], [8, 3, 8], [0, -9, 5]]) { ctx.beginPath(); ctx.arc(s2.x + dx, s2.y + dy, r, 0, 7); ctx.fill(); }
    }
  }

  function drawKart(k, state) {
    ctx.save(); ctx.translate(k.x, k.y);
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath(); ctx.ellipse(3, 7, 34, 22, k.angle, 0, 7); ctx.fill();
    ctx.rotate(k.angle);
    // Wheels.
    ctx.fillStyle = '#1c1f24';
    for (const [wx, wy] of [[16, -21], [16, 21], [-17, -22], [-17, 22]]) {
      ctx.save(); ctx.translate(wx, wy); roundRect(-9, -6, 18, 12, 4); ctx.fill(); ctx.restore();
    }
    // Body: nose, side pods, seat, spoiler.
    ctx.fillStyle = k.dark; roundRect(-30, -20, 62, 40, 14); ctx.fill();
    ctx.fillStyle = k.color; roundRect(-28, -18, 58, 36, 13); ctx.fill();
    ctx.beginPath(); ctx.moveTo(30, -13); ctx.lineTo(44, 0); ctx.lineTo(30, 13); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.85)'; roundRect(-4, -15, 26, 30, 8); ctx.fill();
    ctx.fillStyle = k.color; roundRect(-34, -24, 10, 48, 4); ctx.fill();
    ctx.fillStyle = '#22262c'; roundRect(-16, -13, 22, 26, 7); ctx.fill();
    // Driver: suit + helmet with visor.
    ctx.fillStyle = k.dark; ctx.beginPath(); ctx.arc(-4, 0, 13, 0, 7); ctx.fill();
    ctx.fillStyle = k.helmet; ctx.beginPath(); ctx.arc(0, 0, 12.5, 0, 7); ctx.fill();
    ctx.fillStyle = k.color; ctx.fillRect(-12, -3.5, 24, 7);
    ctx.fillStyle = '#22303c'; ctx.beginPath(); ctx.ellipse(8, 0, 5.5, 8.5, 0, 0, 7); ctx.fill();
    if (k.shield > 0) {
      ctx.strokeStyle = 'rgba(140,225,255,0.95)'; ctx.lineWidth = 3.5;
      ctx.fillStyle = 'rgba(140,225,255,0.18)';
      ctx.beginPath(); ctx.arc(0, 0, 46 + Math.sin(state.time * 5) * 2, 0, 7); ctx.fill(); ctx.stroke();
    }
    ctx.restore();
    // Name tag.
    ctx.font = 'bold 13px system-ui'; ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    const label = k.player ? '▼ YOU' : k.name;
    const w = ctx.measureText(label).width + 12;
    roundRect(k.x - w / 2, k.y - 58, w, 19, 9); ctx.fill();
    ctx.fillStyle = k.player ? '#ffd23e' : '#ffffff';
    ctx.fillText(label, k.x, k.y - 44);
  }

  function drawTrees() {
    for (const t of TREES) {
      ctx.fillStyle = 'rgba(0,0,0,0.18)';
      ctx.beginPath(); ctx.ellipse(t.x + 8, t.y + 10, t.r, t.r * 0.8, 0, 0, 7); ctx.fill();
      ctx.fillStyle = t.tone < 0.3 ? '#2f7a3d' : t.tone < 0.7 ? '#3d9950' : '#57b368';
      ctx.beginPath(); ctx.arc(t.x, t.y, t.r, 0, 7); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.16)';
      ctx.beginPath(); ctx.arc(t.x - t.r * 0.3, t.y - t.r * 0.3, t.r * 0.55, 0, 7); ctx.fill();
    }
  }

  function panel(x, y, w, h) {
    ctx.fillStyle = 'rgba(18,24,32,0.72)'; roundRect(x, y, w, h, 14); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.lineWidth = 1.5; ctx.stroke();
  }

  function drawHUD(state, world) {
    const me = state.karts[0], place = world.playerPlace();
    // Position + lap, top-left.
    panel(16, 16, 196, 92);
    ctx.textAlign = 'left'; ctx.fillStyle = '#ffd23e';
    ctx.font = '900 52px system-ui'; ctx.fillText(ordinal(place), 30, 72);
    ctx.fillStyle = '#ffffff'; ctx.font = 'bold 21px system-ui';
    ctx.fillText(`LAP ${Math.min(me.lap, LAPS)}/${LAPS}`, 118, 48);
    ctx.font = '600 16px system-ui'; ctx.fillStyle = '#cfe3f5';
    ctx.fillText(fmt(state.time), 118, 74);
    if (me.bestLap) ctx.fillText('best ' + fmt(me.bestLap), 118, 96);
    // Item slot, bottom-left.
    panel(16, H - 108, 92, 92);
    ctx.textAlign = 'center';
    if (me.item) {
      ctx.font = '44px system-ui'; ctx.fillText(ITEMS[me.item].icon, 62, H - 48);
      ctx.fillStyle = '#ffd23e'; ctx.font = 'bold 13px system-ui';
      ctx.fillText('SPACE', 62, H - 24);
    } else {
      ctx.fillStyle = 'rgba(255,255,255,0.4)'; ctx.font = 'bold 15px system-ui';
      ctx.fillText('NO ITEM', 62, H - 58);
    }
    // Speed, bottom-right.
    panel(W - 176, H - 92, 160, 76);
    ctx.textAlign = 'right'; ctx.fillStyle = '#ffffff';
    ctx.font = '900 40px system-ui';
    ctx.fillText(String(Math.round(Math.abs(me.speed) * 0.36)), W - 76, H - 38);
    ctx.font = 'bold 15px system-ui'; ctx.fillStyle = '#cfe3f5';
    ctx.fillText('km/h', W - 28, H - 38);
    if (me.boost > 0) { ctx.fillStyle = '#ff9f43'; ctx.font = '900 17px system-ui'; ctx.fillText('BOOST!', W - 28, H - 66); }
    // Minimap, top-right.
    const mw = 210, mh = 128, mx = W - mw - 16, my = 16;
    panel(mx, my, mw, mh);
    const sx = (x) => mx + 12 + (x / WORLD.w) * (mw - 24), sy = (y) => my + 10 + (y / WORLD.h) * (mh - 20);
    ctx.beginPath();
    POINTS.forEach((p, i) => (i ? ctx.lineTo(sx(p.x), sy(p.y)) : ctx.moveTo(sx(p.x), sy(p.y))));
    ctx.closePath(); ctx.strokeStyle = '#e8eef4'; ctx.lineWidth = 5; ctx.stroke();
    for (const k of state.karts) {
      ctx.fillStyle = k.color; ctx.beginPath(); ctx.arc(sx(k.x), sy(k.y), k.player ? 6 : 4.5, 0, 7); ctx.fill();
      if (k.player) { ctx.strokeStyle = '#ffd23e'; ctx.lineWidth = 2.5; ctx.stroke(); }
    }
    // Centre message + countdown.
    ctx.textAlign = 'center';
    if (state.phase === 'grid') {
      const n = Math.ceil(state.countdown - 0.6);
      ctx.font = '900 120px system-ui';
      ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillText(n > 0 ? n : 'GO!', W / 2 + 4, H * 0.42 + 4);
      ctx.fillStyle = n > 0 ? '#ffd23e' : '#57e389'; ctx.fillText(n > 0 ? n : 'GO!', W / 2, H * 0.42);
      ctx.font = 'bold 22px system-ui'; ctx.fillStyle = '#ffffff';
      ctx.fillText('Arrows / WASD drive · SPACE item · SHIFT drift', W / 2, H * 0.42 + 52);
    } else if (state.messageT > 0) {
      ctx.font = '900 44px system-ui';
      ctx.fillStyle = 'rgba(0,0,0,0.4)'; ctx.fillText(state.message, W / 2 + 3, H * 0.24 + 3);
      ctx.fillStyle = '#ffd23e'; ctx.fillText(state.message, W / 2, H * 0.24);
    }
  }

  function drawTitle(state) {
    ctx.fillStyle = 'rgba(10,20,14,0.38)'; ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center';
    ctx.font = '900 84px system-ui';
    ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.fillText('MANTOU', W / 2 + 4, H * 0.30 + 4);
    ctx.fillStyle = '#ffffff'; ctx.fillText('MANTOU', W / 2, H * 0.30);
    ctx.fillStyle = '#ffd23e'; ctx.fillText('GRAND PRIX', W / 2, H * 0.30 + 86);
    ctx.font = 'bold 24px system-ui'; ctx.fillStyle = '#ffffff';
    ctx.fillText('8 karts · 3 laps · chili boosts, bubble shields & soap slicks', W / 2, H * 0.30 + 140);
    ctx.font = '600 20px system-ui'; ctx.fillStyle = '#e6f2ff';
    ctx.fillText('↑↓←→ or WASD drive    SPACE use item    SHIFT drift for boost', W / 2, H * 0.30 + 184);
    const pulse = 0.75 + 0.25 * Math.sin(state.time * 4 + performance.now() / 300);
    ctx.font = '900 34px system-ui'; ctx.fillStyle = `rgba(255,210,62,${pulse})`;
    ctx.fillText('PRESS ENTER OR CLICK TO RACE', W / 2, H * 0.30 + 252);
  }

  function drawFinish(state, world) {
    ctx.fillStyle = 'rgba(10,16,24,0.55)'; ctx.fillRect(0, 0, W, H);
    const rows = world.standings();
    const me = state.karts[0], place = world.playerPlace();
    const bw = 460, bh = 168 + rows.length * 42, bx = W / 2 - bw / 2, by = H / 2 - bh / 2;
    panel(bx, by, bw, bh);
    ctx.textAlign = 'center';
    ctx.font = '900 46px system-ui'; ctx.fillStyle = place === 1 ? '#ffd23e' : '#ffffff';
    ctx.fillText(place === 1 ? '🏆 YOU WIN!' : `FINISHED ${ordinal(place)}`, W / 2, by + 58);
    ctx.font = '600 18px system-ui'; ctx.fillStyle = '#cfe3f5';
    ctx.fillText(`Your time ${fmt(me.finishTime || state.time)}${me.bestLap ? ' · best lap ' + fmt(me.bestLap) : ''}`, W / 2, by + 88);
    rows.forEach((k, i) => {
      const y = by + 128 + i * 42;
      if (k.player) { ctx.fillStyle = 'rgba(255,210,62,0.22)'; roundRect(bx + 18, y - 27, bw - 36, 36, 9); ctx.fill(); }
      ctx.fillStyle = k.color; ctx.beginPath(); ctx.arc(bx + 52, y - 9, 12, 0, 7); ctx.fill();
      ctx.textAlign = 'left'; ctx.fillStyle = '#ffffff'; ctx.font = 'bold 21px system-ui';
      ctx.fillText(`${i + 1}.  ${k.name}`, bx + 78, y);
      ctx.textAlign = 'right'; ctx.fillStyle = '#cfe3f5'; ctx.font = '600 18px system-ui';
      ctx.fillText(k.finished ? fmt(k.finishTime) : `lap ${Math.min(k.lap, LAPS)}`, bx + bw - 34, y);
      ctx.textAlign = 'center';
    });
    ctx.font = '900 24px system-ui'; ctx.fillStyle = '#ffd23e';
    ctx.fillText('ENTER — race again', W / 2, by + bh - 22);
  }

  function draw(state, screen, world) {
    const me = state.karts[0];
    const zoom = Math.max(0.62, Math.min(1.05, Math.min(W, H) / 900)) * (state.phase === 'grid' ? 0.78 : 1);
    if (!camInit) { camX = me.x; camY = me.y; camInit = true; }
    const look = 90;
    const tx = me.x + Math.cos(me.angle) * look, ty = me.y + Math.sin(me.angle) * look;
    camX += (tx - camX) * 0.08; camY += (ty - camY) * 0.08;
    ctx.save();
    ctx.translate(W / 2, H / 2); ctx.scale(zoom, zoom); ctx.translate(-camX, -camY);
    drawGround(state); drawTrack(state);
    for (const p of state.particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.max);
      ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, 7); ctx.fill();
    }
    ctx.globalAlpha = 1;
    [...state.karts].sort((a, b) => a.y - b.y).forEach((k) => drawKart(k, state));
    drawTrees();
    // Drifting cloud shadows.
    ctx.fillStyle = 'rgba(30,60,40,0.10)';
    for (let i = 0; i < 5; i++) {
      const cx = ((i * 700 + state.time * 26) % (WORLD.w + 700)) - 350, cy = 220 + i * 300;
      ctx.beginPath(); ctx.ellipse(cx, cy, 260, 90, 0.2, 0, 7); ctx.fill();
    }
    ctx.restore();
    if (screen === SCREEN_TITLE) drawTitle(state);
    else if (screen === SCREEN_FINISH) { drawHUD(state, world); drawFinish(state, world); }
    else {
      drawHUD(state, world);
      if (screen === SCREEN_PAUSED) {
        ctx.fillStyle = 'rgba(10,16,24,0.5)'; ctx.fillRect(0, 0, W, H);
        ctx.textAlign = 'center'; ctx.font = '900 56px system-ui'; ctx.fillStyle = '#ffffff';
        ctx.fillText('PAUSED', W / 2, H / 2);
        ctx.font = 'bold 21px system-ui'; ctx.fillText('P to resume · R to restart · M mute', W / 2, H / 2 + 44);
      }
    }
  }
  return { draw, snapCamera: () => { camInit = false; } };
}
