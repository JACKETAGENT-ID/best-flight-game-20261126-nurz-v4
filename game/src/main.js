// main.js — Monsoon Lifeline: game loop, input, mission flow, deterministic
// screenshot staging (?shot=) and the scripted autopilot (?autopilot=1) used
// for the headless playtest. Fixed timestep, seeded world, no network.
import { buildDelta } from './terrain.js';
import { newPlane, stepPlane, PLANE } from './plane.js';
import { MISSIONS, missionById, sortieScore } from './missions.js';
import { drawScene } from './render.js';
import { makeAudio } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const errBox = document.getElementById('err');
const params = new URLSearchParams(location.search);
const SEED = Number(params.get('seed') || 1);
const SHOT = params.get('shot') || '';
const AUTOPILOT = params.get('autopilot') === '1';

const W = 1280, H = 720;
const FIXED_DT = 1 / 60;

const delta = buildDelta(SEED);
const audio = makeAudio();

const game = {
  W, H, delta,
  plane: newPlane(),
  mission: MISSIONS[0],
  state: {
    screen: 'title', // title | play | between | campaign | crashed | fuelout
    t: 0, elapsed: 0, score: 0, rescued: 0, dropped: 0,
    missionDone: 0, prompt: 'Press ENTER or click START to fly the first sortie.',
    flash: 0, banner: '', bannerT: 0,
  },
  crates: [],
  keys: {},
};

window.__game = game;
window.__playtest = { autopilot: AUTOPILOT, mission: 1, done: false, crashed: false, ticks: 0 };

function startMission(id, keepFuel) {
  const m = missionById(id);
  game.mission = m;
  const p = game.plane;
  p.x = m.startX; p.y = m.startY;
  p.vx = 42; p.vy = 0; p.pitch = 0; p.throttle = 0.6;
  p.onWater = false; p.landed = false;
  if (!keepFuel) p.fuel = 100;
  else p.fuel = Math.min(100, p.fuel + 45); // refuel between sorties
  p.hull = Math.max(p.hull, 60);
  m.setup(p);
  game.crates = [];
  game.state.dropped = 0;
  game.state.screen = 'play';
  game.state.prompt = m.hint;
  game.state.banner = `MISSION ${m.id} — ${m.name}`;
  game.state.bannerT = 3;
}

function dropCrate() {
  const p = game.plane;
  if (game.state.screen !== 'play' || p.crates <= 0) return;
  if (Math.abs(p.pitch) > 0.22 || -p.y > 400 * 0.3048) {
    game.state.prompt = 'Too steep or too high to drop — level off below 400 ft.';
    return;
  }
  p.crates -= 1;
  p.payloadKg -= 120;
  game.crates.push({ x: p.x, y: p.y + 10, vy: 6, landed: false });
  audio.drop();
}

function updateCrates(dt) {
  for (const c of game.crates) {
    if (c.landed) continue;
    c.vy = Math.min(14, c.vy + dt * 8);
    c.y += c.vy * dt;
    c.x += 4 * dt;
    if (c.y >= -4) {
      c.y = -4; c.landed = true;
      const village = delta.villages[1]; // Sungai Dua drop strip
      if (Math.abs(c.x - village.x) < 300) {
        game.state.dropped += 1;
        game.state.prompt = `Crate ${game.state.dropped}/2 delivered to ${village.name}!`;
        audio.pickup();
      } else {
        game.state.prompt = 'Crate missed the village — it splashed into the river.';
      }
    }
  }
}

function finishMission() {
  const s = game.state;
  const gained = sortieScore({ plane: game.plane, elapsed: s.elapsed, rescued: s.rescued, dropped: s.dropped });
  s.score += gained;
  s.missionDone += 1;
  window.__playtest.done = true;
  window.__playtest.score = s.score;
  audio.complete();
  if (game.mission.id === 1) s.rescued += game.plane.passengers;
  if (s.missionDone >= 4) {
    s.screen = 'campaign';
    s.prompt = 'All four sorties complete. The delta is safe tonight.';
    document.title = `MONSOON LIFELINE — CAMPAIGN COMPLETE — SCORE ${s.score}`;
  } else {
    s.screen = 'between';
    s.prompt = `Mission ${game.mission.id} complete — +${gained} pts. Press ENTER for the next sortie.`;
    document.title = `MONSOON LIFELINE — MISSION ${game.mission.id} DONE — SCORE ${s.score}`;
  }
}

function crash(reason) {
  const s = game.state;
  s.screen = 'crashed';
  s.prompt = reason;
  window.__playtest.crashed = true;
  audio.crash();
  document.title = 'MONSOON LIFELINE — CRASHED';
}

function autopilotInput(p) {
  // Scripted pilot for mission 1: cruise, descend early on final, flare level,
  // touch down slow inside the ring. Aggressive P-control with a low-alt flare.
  const input = { pitchUp: false, pitchDown: false, throttleUp: false, throttleDown: false, brake: false, flaps: false };
  const targetX = game.mission.targetX;
  const dist = targetX - p.x;
  const alt = -p.y;
  let desiredAlt = 260;
  if (dist <= 300) desiredAlt = 4;
  else if (dist <= 700) desiredAlt = 40;
  else if (dist <= 1400) desiredAlt = 140;
  let wantPitch;
  if (alt < 22) {
    // Flare: level the wings and settle onto the water.
    wantPitch = Math.max(-0.08, Math.min(0.15, (4 - alt) * 0.01));
  } else {
    const err = desiredAlt - alt;
    wantPitch = Math.max(-0.45, Math.min(0.3, (err - 25) * 0.005));
  }
  if (wantPitch > p.pitch + 0.02) input.pitchUp = true;
  else if (wantPitch < p.pitch - 0.02) input.pitchDown = true;
  if (dist < 160 && alt < 32) { input.flaps = true; input.brake = true; }
  if (p.vx < 42) input.throttleUp = true;
  if (dist < 300 && p.vx > 34) input.throttleDown = true;
  if (p.stallWarn) { input.pitchDown = true; input.throttleUp = true; }
  return input;
}

function readInput() {
  if (AUTOPILOT && game.state.screen === 'play') return autopilotInput(game.plane);
  const k = game.keys;
  return {
    pitchUp: !!(k.ArrowUp || k.KeyW),
    pitchDown: !!(k.ArrowDown || k.KeyS),
    throttleUp: !!(k.ArrowRight || k.KeyD),
    throttleDown: !!(k.ArrowLeft || k.KeyA),
    brake: !!k.KeyB,
    flaps: !!k.KeyF,
  };
}

function step(dt) {
  const s = game.state;
  const p = game.plane;
  s.t += dt;
  if (s.flash > 0) s.flash = Math.max(0, s.flash - dt * 1.5);
  if (s.bannerT > 0) s.bannerT -= dt;
  if (s.screen !== 'play') return;

  s.elapsed += dt;
  const input = readInput();
  const events = stepPlane(p, input, delta, dt, s.t);
  for (const e of events) {
    if (e === 'stall') { s.prompt = 'STALL! Nose down, throttle up!'; audio.stall(); }
    if (e === 'splash') { s.prompt = 'Gentle water landing — floats holding.'; audio.splash(); }
    if (e === 'hard-landing' || e === 'scrape') { s.flash = 1; s.prompt = 'Hard impact! Hull damaged.'; audio.crash(); }
  }
  updateCrates(dt);
  audio.setEngine(p.throttle, p.vx);

  const done = game.mission.check(p, s);
  if (done === 'done') { finishMission(); return; }
  if (p.hull <= 0) { crash('Hull destroyed — the seaplane is lost. Press R to try again.'); return; }
  if (p.fuel <= 0 && !p.onWater) { s.screen = 'fuelout'; s.prompt = 'Out of fuel — ditched. Press R to try again.'; return; }
  if (p.x > 9400) { p.x = 9400; p.vx = Math.min(p.vx, 0); }
}

function drawTitle() {
  drawScene(ctx, W, H, game);
  ctx.fillStyle = 'rgba(8,20,28,0.55)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd27a';
  ctx.font = 'bold 64px monospace';
  ctx.fillText('MONSOON LIFELINE', W / 2, 190);
  ctx.fillStyle = '#e8f4f8';
  ctx.font = 'bold 22px monospace';
  ctx.fillText('FLOOD-RESCUE SEAPLANE · TROPICAL DELTA AT DAWN', W / 2, 232);
  ctx.font = '16px monospace';
  ctx.fillStyle = '#cfe3ea';
  ctx.fillText('Four sorties: rooftop pickup · supply drop · storm medicine run · night flare landing', W / 2, 300);
  ctx.fillText('↑↓ pitch    ←→ throttle    F flaps    SPACE drop crate    B brake    M mute', W / 2, 336);
  ctx.fillText('Fuel, damage, stall, wind gusts and payload weight all change how she flies.', W / 2, 366);
  // START button
  const bx = W / 2 - 130, by = 420, bw = 260, bh = 58;
  ctx.fillStyle = '#e8641c';
  ctx.fillRect(bx, by, bw, bh);
  ctx.strokeStyle = '#ffd27a'; ctx.lineWidth = 3;
  ctx.strokeRect(bx, by, bw, bh);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 24px monospace';
  ctx.fillText('▶  START FLYING', W / 2, by + 38);
  ctx.fillStyle = '#9fd8e8';
  ctx.font = '14px monospace';
  ctx.fillText('or press ENTER — click a mission below to jump straight in', W / 2, 512);
  for (let i = 0; i < 4; i++) {
    const mx = W / 2 - 260 + i * 135, my = 540;
    ctx.fillStyle = '#1d2b33';
    ctx.fillRect(mx, my, 120, 44);
    ctx.strokeStyle = '#5a6a72'; ctx.lineWidth = 1;
    ctx.strokeRect(mx, my, 120, 44);
    ctx.fillStyle = '#ffd27a';
    ctx.font = 'bold 13px monospace';
    ctx.fillText(`${i + 1}. ${MISSIONS[i].name}`, mx + 60, my + 27);
  }
  ctx.textAlign = 'left';
}

function drawInterstitial() {
  drawScene(ctx, W, H, game);
  ctx.fillStyle = 'rgba(8,20,28,0.6)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#37e08a';
  ctx.font = 'bold 44px monospace';
  ctx.fillText('MISSION COMPLETE', W / 2, 280);
  ctx.fillStyle = '#e8f4f8';
  ctx.font = '20px monospace';
  ctx.fillText(game.state.prompt, W / 2, 330);
  ctx.fillStyle = '#ffd27a';
  ctx.font = 'bold 18px monospace';
  ctx.fillText(`SCORE ${game.state.score} — press ENTER for mission ${game.mission.id + 1}`, W / 2, 390);
  ctx.textAlign = 'left';
}

function drawEnd(text, sub) {
  drawScene(ctx, W, H, game);
  ctx.fillStyle = 'rgba(8,20,28,0.65)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd27a';
  ctx.font = 'bold 46px monospace';
  ctx.fillText(text, W / 2, 300);
  ctx.fillStyle = '#e8f4f8';
  ctx.font = '18px monospace';
  ctx.fillText(sub, W / 2, 350);
  ctx.fillStyle = '#9fd8e8';
  ctx.font = '16px monospace';
  ctx.fillText(`FINAL SCORE ${game.state.score} — press R to fly again`, W / 2, 400);
  ctx.textAlign = 'left';
}

function drawBanner() {
  const s = game.state;
  if (s.bannerT <= 0 || !s.banner) return;
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(8,20,28,0.72)';
  ctx.fillRect(W / 2 - 560, 30, 1120, 64);
  ctx.strokeStyle = '#ffd27a'; ctx.lineWidth = 2;
  ctx.strokeRect(W / 2 - 560, 30, 1120, 64);
  ctx.fillStyle = '#ffd27a';
  ctx.font = 'bold 22px monospace';
  ctx.fillText(s.banner, W / 2, 58);
  ctx.fillStyle = '#e8f4f8';
  ctx.font = '14px monospace';
  ctx.fillText(game.mission.brief.slice(0, 56), W / 2, 82);
  ctx.textAlign = 'left';
}

function frame() {
  const s = game.state;
  if (s.screen === 'title') drawTitle();
  else if (s.screen === 'between') drawInterstitial();
  else if (s.screen === 'campaign') drawEnd('CAMPAIGN COMPLETE', 'Every village reached. The delta is safe tonight.');
  else if (s.screen === 'crashed' || s.screen === 'fuelout') drawEnd(s.screen === 'crashed' ? 'AIRCRAFT LOST' : 'OUT OF FUEL', s.prompt);
  else { drawScene(ctx, W, H, game); drawBanner(); }
}

// --- Deterministic screenshot staging -------------------------------------
function stageShot() {
  const s = game.state;
  if (SHOT === 'cover') {
    // Mission 1 mid-flight: plane, delta, village, HUD, target ring, prompt.
    startMission(1, false);
    game.plane.x = 1080; game.plane.y = -240; game.plane.vx = 58; game.plane.pitch = 0.06;
    s.t = 6.5;
  } else if (SHOT === 'm2') {
    startMission(2, true);
    game.plane.x = 3150; game.plane.y = -130; game.plane.vx = 55; game.plane.pitch = 0;
    game.crates = [{ x: 3220, y: -90, vy: 8, landed: false }];
    s.t = 12;
  } else if (SHOT === 'm3') {
    startMission(3, true);
    game.plane.x = 5450; game.plane.y = -320; game.plane.vx = 66; game.plane.pitch = -0.08;
    s.t = 9;
  } else if (SHOT === 'm4') {
    startMission(4, true);
    game.plane.x = 8450; game.plane.y = -2; game.plane.vx = 6; game.plane.pitch = 0;
    game.plane.onWater = true; game.plane.landed = true;
    game.plane.fuel = 18;
    s.t = 20;
  }
  // Advance a few fixed steps so rain, prop and water settle, then freeze.
  for (let i = 0; i < 30; i++) {
    s.t += FIXED_DT;
    if (SHOT === 'm2') updateCrates(FIXED_DT);
  }
  frame();
  document.title = `MONSOON LIFELINE — SHOT ${SHOT}`;
}

function loop(ts) {
  requestAnimationFrame(loop);
  const now = ts / 1000;
  if (loop.last === undefined) loop.last = now;
  let dt = now - loop.last;
  loop.last = now;
  if (dt > 0.25) dt = 0.25;
  // Fixed-step accumulator keeps physics deterministic per wall-clock second.
  loop.acc = (loop.acc || 0) + dt;
  let n = 0;
  while (loop.acc >= FIXED_DT && n < 5) {
    step(FIXED_DT);
    loop.acc -= FIXED_DT;
    n += 1;
    window.__playtest.ticks += 1;
  }
  frame();
}

window.addEventListener('keydown', (e) => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
  game.keys[e.code] = true;
  audio.unlock();
  if (e.code === 'Enter') {
    if (game.state.screen === 'title') startMission(1, false);
    else if (game.state.screen === 'between') startMission(game.mission.id + 1, true);
  }
  if (e.code === 'KeyR') {
    game.plane = newPlane();
    game.state.score = 0; game.state.rescued = 0; game.state.elapsed = 0; game.state.missionDone = 0;
    startMission(1, false);
  }
  if (e.code === 'Space') dropCrate();
  if (e.code === 'KeyM') audio.toggleMute();
  if (e.code.startsWith('Digit')) {
    const n = Number(e.code.slice(5));
    if (game.state.screen === 'title' && n >= 1 && n <= 4) startMission(n, n > 1);
  }
});

window.addEventListener('keyup', (e) => { game.keys[e.code] = false; });

canvas.addEventListener('click', (e) => {
  audio.unlock();
  const r = canvas.getBoundingClientRect();
  const x = (e.clientX - r.left) * (W / r.width);
  const y = (e.clientY - r.top) * (H / r.height);
  if (game.state.screen === 'title') {
    if (x > W / 2 - 130 && x < W / 2 + 130 && y > 420 && y < 478) { startMission(1, false); return; }
    for (let i = 0; i < 4; i++) {
      const mx = W / 2 - 260 + i * 135;
      if (x > mx && x < mx + 120 && y > 540 && y < 584) { startMission(i + 1, i > 0); return; }
    }
  }
  if (game.state.screen === 'between') startMission(game.mission.id + 1, true);
});

window.addEventListener('error', (e) => {
  errBox.textContent = `ERROR: ${e.message}`;
  window.__playtest.error = String(e.message);
});

if (SHOT) {
  stageShot();
} else {
  if (AUTOPILOT) startMission(1, false);
  requestAnimationFrame(loop);
}
