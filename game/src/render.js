// render.js — every pixel of Monsoon Lifeline is drawn here on one canvas:
// dawn sky, monsoon clouds, the flooded delta, stilt villages, the seaplane
// itself, and the lit instrument panel with fuel, speed, altitude and heading.
import { speedKnots, altitudeFt, headingDeg } from './plane.js';
import { rainAt } from './terrain.js';

const SKY_TOP = ['#2e4a6b', '#3a5a7c'];
const SKY_DAWN = ['#e8a35c', '#f7cf8a'];
const SKY_NIGHT = ['#0a1428', '#16263f'];

export function drawScene(ctx, W, H, game) {
  const { delta, plane, mission, state } = game;
  const t = state.t;
  const night = !!mission.night;
  const camX = Math.max(0, plane.x - W * 0.42);
  const camY = Math.max(-620, Math.min(40, plane.y - H * 0.45));

  drawSky(ctx, W, H, night, t, delta, camX);
  drawClouds(ctx, W, H, delta, camX, camY, t, night);
  drawDelta(ctx, W, H, delta, camX, camY, night, t);
  drawTargetRing(ctx, W, H, mission, camX, camY, t, night);
  drawCrates(ctx, game, camX, camY);
  drawPlane(ctx, W, H, plane, camX, camY, t);
  if (rainAt(delta, plane.x) > 0) drawRain(ctx, W, H, rainAt(delta, plane.x), t);
  drawHud(ctx, W, H, game);
  if (state.flash > 0) {
    ctx.fillStyle = `rgba(255,60,40,${state.flash * 0.25})`;
    ctx.fillRect(0, 0, W, H);
  }
}

function skyGradient(ctx, W, H, stops) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  stops.forEach(([at, col]) => g.addColorStop(at, col));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
}

function drawSky(ctx, W, H, night, t, delta, camX) {
  if (night) {
    skyGradient(ctx, W, H, [[0, SKY_NIGHT[0]], [0.7, SKY_NIGHT[1]], [1, '#0d1a2c']]);
    // stars
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    for (let i = 0; i < 60; i++) {
      const sx = ((i * 173 + 40) % 1280);
      const sy = ((i * 97 + 13) % 260);
      ctx.globalAlpha = 0.3 + 0.5 * Math.abs(Math.sin(t * 0.7 + i));
      ctx.fillRect(sx, sy, 2, 2);
    }
    ctx.globalAlpha = 1;
    // low moon
    ctx.fillStyle = '#f4ead0';
    ctx.beginPath(); ctx.arc(W - 180, 110, 34, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = SKY_NIGHT[1];
    ctx.beginPath(); ctx.arc(W - 168, 102, 30, 0, Math.PI * 2); ctx.fill();
  } else {
    skyGradient(ctx, W, H, [[0, SKY_TOP[0]], [0.45, SKY_TOP[1]], [0.72, SKY_DAWN[0]], [1, SKY_DAWN[1]]]);
    // dawn sun low over the river
    const sunX = W * 0.72 - (camX * 0.02 % 200);
    const sunY = H * 0.42;
    const glow = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 150);
    glow.addColorStop(0, 'rgba(255,214,130,0.95)');
    glow.addColorStop(0.4, 'rgba(255,170,90,0.45)');
    glow.addColorStop(1, 'rgba(255,170,90,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(sunX - 160, sunY - 160, 320, 320);
    ctx.fillStyle = '#ffe9b0';
    ctx.beginPath(); ctx.arc(sunX, sunY, 34, 0, Math.PI * 2); ctx.fill();
  }
}

function drawClouds(ctx, W, H, delta, camX, camY, t, night) {
  for (const c of delta.clouds) {
    const sx = ((c.x - camX * 0.55 + t * c.speed) % 1400) - 60;
    const sy = c.y - camY * 0.25 + H * 0.5;
    if (sx < -320 || sx > W + 320 || sy < -80 || sy > H) continue;
    ctx.fillStyle = night ? 'rgba(40,54,80,0.85)' : 'rgba(255,240,220,0.55)';
    ctx.beginPath();
    ctx.ellipse(sx, sy, c.s * 1.1, c.s * 0.22, 0, 0, Math.PI * 2);
    ctx.ellipse(sx - c.s * 0.5, sy + 6, c.s * 0.6, c.s * 0.17, 0, 0, Math.PI * 2);
    ctx.ellipse(sx + c.s * 0.5, sy + 5, c.s * 0.55, c.s * 0.16, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Storm cell: a dark anvil over the medicine leg.
  const stormSx = (delta.storm.x0 + delta.storm.x1) / 2 - camX;
  if (stormSx > -500 && stormSx < W + 500) {
    ctx.fillStyle = night ? 'rgba(20,28,48,0.9)' : 'rgba(52,58,78,0.88)';
    ctx.beginPath();
    ctx.ellipse(stormSx, 120 - camY * 0.2, 420, 90, 0, 0, Math.PI * 2);
    ctx.ellipse(stormSx - 260, 150 - camY * 0.2, 260, 70, 0, 0, Math.PI * 2);
    ctx.ellipse(stormSx + 280, 150 - camY * 0.2, 240, 66, 0, 0, Math.PI * 2);
    ctx.fill();
    // lightning flicker
    if (Math.sin(t * 2.3) > 0.96) {
      ctx.strokeStyle = 'rgba(255,240,150,0.9)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(stormSx + 40, 180); ctx.lineTo(stormSx + 10, 260);
      ctx.lineTo(stormSx + 50, 300); ctx.lineTo(stormSx + 20, 380);
      ctx.stroke();
    }
  }
}

function drawDelta(ctx, W, H, delta, camX, camY, night, t) {
  const toScreen = (x, y) => [x - camX, y - camY];
  // Far tree line
  ctx.fillStyle = night ? '#0e1f2e' : '#33523a';
  ctx.beginPath();
  ctx.moveTo(0, H);
  for (let sx = 0; sx <= W; sx += 24) {
    const wx = sx + camX;
    const gy = delta.groundHeight(wx) * 0.55;
    const [, sy] = toScreen(wx, -gy - 60);
    ctx.lineTo(sx, sy);
  }
  ctx.lineTo(W, H);
  ctx.closePath(); ctx.fill();

  // Near bank with palms and villages (drawn first, water covers its foot).
  ctx.fillStyle = night ? '#12261c' : '#3f6b3a';
  ctx.beginPath();
  ctx.moveTo(0, H);
  for (let sx = 0; sx <= W; sx += 24) {
    const wx = sx + camX;
    const [, sy] = toScreen(wx, -delta.groundHeight(wx));
    ctx.lineTo(sx, sy);
  }
  ctx.lineTo(W, H);
  ctx.closePath(); ctx.fill();

  // Flood water: wide reflective band with sun glints and drifting boats.
  const [, waterY] = toScreen(0, 0);
  const wg = ctx.createLinearGradient(0, waterY, 0, H);
  if (night) { wg.addColorStop(0, '#16283e'); wg.addColorStop(1, '#0a1524'); }
  else { wg.addColorStop(0, '#7fa8b8'); wg.addColorStop(0.25, '#5d8a9c'); wg.addColorStop(1, '#33566b'); }
  ctx.fillStyle = wg;
  ctx.fillRect(0, waterY, W, H - waterY);
  // sun glints on the water
  if (!night) {
    ctx.fillStyle = 'rgba(255,220,150,0.35)';
    for (let i = 0; i < 14; i++) {
      const gx = ((i * 211 + Math.floor(t * 30)) % (W + 120)) - 60;
      ctx.fillRect(gx, waterY + 26 + (i % 4) * 22, 46 - (i % 3) * 10, 3);
    }
  }
  // drifting boats
  for (const b of delta.boats) {
    const [bx, by] = toScreen(b.x + Math.sin(t * 0.2 + b.x) * b.drift, 0);
    if (bx < -60 || bx > W + 60) continue;
    ctx.fillStyle = '#5a3a22';
    ctx.beginPath(); ctx.moveTo(bx - 26, by); ctx.lineTo(bx + 26, by);
    ctx.lineTo(bx + 16, by + 10); ctx.lineTo(bx - 16, by + 10); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#7a5230';
    ctx.fillRect(bx - 3, by - 18, 6, 18);
  }

  for (const p of delta.palms) {
    const [px, py] = toScreen(p.x, -delta.groundHeight(p.x));
    if (px < -40 || px > W + 40) continue;
    drawPalm(ctx, px, py, p, night);
  }
  for (const v of delta.villages) drawVillage(ctx, v, toScreen, W, night, t);
}

function drawPalm(ctx, x, y, p, night) {
  ctx.strokeStyle = night ? '#0c1a14' : '#4a3220';
  ctx.lineWidth = 5 * p.s;
  ctx.beginPath(); ctx.moveTo(x, y);
  ctx.quadraticCurveTo(x + p.lean * 40, y - 30 * p.s, x + p.lean * 60, y - 52 * p.s);
  ctx.stroke();
  ctx.strokeStyle = night ? '#16291f' : '#2f7a33';
  ctx.lineWidth = 4 * p.s;
  const topX = x + p.lean * 60, topY = y - 52 * p.s;
  for (let i = 0; i < 6; i++) {
    const a = -Math.PI * (0.15 + i * 0.14) + p.lean;
    ctx.beginPath(); ctx.moveTo(topX, topY);
    ctx.quadraticCurveTo(topX + Math.cos(a) * 26 * p.s, topY + Math.sin(a) * 14 * p.s - 8,
      topX + Math.cos(a) * 40 * p.s, topY + Math.sin(a) * 26 * p.s + 10);
    ctx.stroke();
  }
}

function drawVillage(ctx, v, toScreen, W, night, t) {
  const waterY = toScreen(0, 0)[1];
  for (const h of v.houses) {
    const [hx, hy] = toScreen(h.x, -v.ground);
    if (hx < -120 || hx > W + 120) continue;
    // stilts down into the flood water
    ctx.strokeStyle = '#3a2a18';
    ctx.lineWidth = 4;
    for (const dx of [-h.w / 2 + 6, h.w / 2 - 6]) {
      ctx.beginPath(); ctx.moveTo(hx + dx, hy); ctx.lineTo(hx + dx, waterY + 8); ctx.stroke();
    }
    // house body
    ctx.fillStyle = `hsl(${h.hue}, 55%, ${night ? 26 : 58}%)`;
    ctx.fillRect(hx - h.w / 2, hy - h.h, h.w, h.h);
    // roof
    ctx.fillStyle = night ? '#1c2733' : '#8a4a2a';
    ctx.beginPath();
    if (h.roof === 'gable') {
      ctx.moveTo(hx - h.w / 2 - 6, hy - h.h);
      ctx.lineTo(hx, hy - h.h - 20);
      ctx.lineTo(hx + h.w / 2 + 6, hy - h.h);
    } else {
      ctx.moveTo(hx - h.w / 2 - 4, hy - h.h);
      ctx.lineTo(hx + h.w / 2 + 4, hy - h.h);
      ctx.lineTo(hx + h.w / 2 - 4, hy - h.h - 10);
      ctx.lineTo(hx - h.w / 2 + 4, hy - h.h - 10);
    }
    ctx.closePath(); ctx.fill();
    // lit windows: people waiting for rescue
    ctx.fillStyle = night ? '#ffd27a' : '#ffe9a8';
    for (let p = 0; p < h.people; p++) {
      const wx = hx - h.w / 2 + 10 + p * 16;
      const flicker = 0.75 + 0.25 * Math.sin(t * 2 + h.x + p);
      ctx.globalAlpha = flicker;
      ctx.fillRect(wx, hy - h.h + 10, 9, 11);
    }
    ctx.globalAlpha = 1;
    // a waiting survivor waving on the roof
    const [rx] = toScreen(h.x, -v.ground);
    ctx.fillStyle = '#e8e0d0';
    ctx.beginPath(); ctx.arc(rx, hy - h.h - 26, 5, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#e8e0d0'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(rx, hy - h.h - 21); ctx.lineTo(rx, hy - h.h - 10); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(rx, hy - h.h - 19);
    ctx.lineTo(rx + 8, hy - h.h - 26 - Math.sin(t * 5) * 3); ctx.stroke();
  }
  // village name sign
  const [nx, ny] = toScreen(v.x, -v.ground - 130);
  if (nx > 40 && nx < W - 40) {
    ctx.font = 'bold 15px monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = night ? '#cfe3ff' : '#12303f';
    ctx.fillText(v.name.toUpperCase(), nx, ny);
  }
}

function drawTargetRing(ctx, W, H, mission, camX, camY, t, night) {
  const tx = mission.targetX - camX;
  if (tx < -420 || tx > W + 420) return;
  const waterY = -camY;
  const pulse = 1 + Math.sin(t * 3) * 0.08;
  // vertical beacon beam
  ctx.fillStyle = night ? 'rgba(255,180,80,0.20)' : 'rgba(120,255,170,0.16)';
  ctx.fillRect(tx - 26, 60, 52, waterY - 60);
  // floating ring on the water
  ctx.strokeStyle = night ? '#ffb84d' : '#37e08a';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.ellipse(tx, waterY + 8, 150 * pulse, 16, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(tx, waterY + 8, 96 * pulse, 10, 0, 0, Math.PI * 2);
  ctx.stroke();
  // flare buoys for the night leg
  if (night) {
    for (let i = -2; i <= 2; i++) {
      const bx = tx + i * 120;
      const glow = ctx.createRadialGradient(bx, waterY - 6, 2, bx, waterY - 6, 46);
      glow.addColorStop(0, 'rgba(255,190,90,0.9)');
      glow.addColorStop(1, 'rgba(255,190,90,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(bx - 46, waterY - 52, 92, 92);
      ctx.fillStyle = '#ffcf6e';
      ctx.beginPath(); ctx.arc(bx, waterY - 4, 6, 0, Math.PI * 2); ctx.fill();
    }
  }
  // label above the ring
  ctx.font = 'bold 16px monospace';
  ctx.textAlign = 'center';
  ctx.fillStyle = night ? '#ffcf6e' : '#0e3a24';
  ctx.fillText(mission.targetLabel, tx, waterY - 185);
}

function drawCrates(ctx, game, camX, camY) {
  for (const c of game.crates) {
    const sx = c.x - camX;
    const sy = c.y - camY;
    if (sx < -40 || sx > game.W + 40) continue;
    ctx.fillStyle = '#b07a2e';
    ctx.fillRect(sx - 11, sy - 11, 22, 22);
    ctx.strokeStyle = '#5d3d12'; ctx.lineWidth = 2;
    ctx.strokeRect(sx - 11, sy - 11, 22, 22);
    ctx.beginPath(); ctx.moveTo(sx - 11, sy - 11); ctx.lineTo(sx + 11, sy + 11);
    ctx.moveTo(sx + 11, sy - 11); ctx.lineTo(sx - 11, sy + 11); ctx.stroke();
    // little parachute
    ctx.fillStyle = '#e8e0c8';
    ctx.beginPath(); ctx.arc(sx, sy - 22, 14, Math.PI, 0); ctx.fill();
    ctx.strokeStyle = '#8a7a5a'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(sx - 13, sy - 22); ctx.lineTo(sx - 8, sy - 11);
    ctx.moveTo(sx + 13, sy - 22); ctx.lineTo(sx + 8, sy - 11); ctx.stroke();
  }
}

function drawPlane(ctx, W, H, plane, camX, camY, t) {
  const px = plane.x - camX;
  const py = plane.y - camY;
  const bob = plane.onWater ? Math.sin(t * 2.2) * 2 : 0;
  ctx.save();
  ctx.translate(px, py + bob);
  ctx.rotate(plane.pitch * 0.8);
  if (plane.damageFlash > 0) ctx.globalAlpha = 0.6 + 0.4 * Math.sin(t * 30);
  // floats
  ctx.fillStyle = '#20303a';
  roundRect(ctx, -34, 12, 62, 9, 4); ctx.fill();
  roundRect(ctx, -30, 12, 54, 9, 4); ctx.fill();
  ctx.fillStyle = '#31424e';
  ctx.fillRect(-34, 8, 4, 6); ctx.fillRect(16, 8, 4, 6);
  // fuselage: rescue orange with a white cheatline
  ctx.fillStyle = '#e8641c';
  ctx.beginPath();
  ctx.moveTo(-52, 2); ctx.quadraticCurveTo(-58, -8, -38, -12);
  ctx.lineTo(28, -12); ctx.quadraticCurveTo(52, -10, 56, -2);
  ctx.lineTo(52, 4); ctx.lineTo(-40, 6); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#fdf6e8';
  ctx.fillRect(-38, -7, 82, 5);
  // cabin windows, lit
  ctx.fillStyle = '#bfe8ff';
  ctx.beginPath(); ctx.arc(30, -9, 7, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(14, -9, 6, 0, Math.PI * 2); ctx.fill();
  // wing (high wing, rescue seaplane)
  ctx.fillStyle = '#f4f0e4';
  ctx.beginPath();
  ctx.moveTo(-14, -12); ctx.lineTo(6, -12); ctx.lineTo(2, -34); ctx.lineTo(-22, -34);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#e8641c';
  ctx.fillRect(-22, -36, 26, 4);
  // tail
  ctx.fillStyle = '#e8641c';
  ctx.beginPath(); ctx.moveTo(-52, -4); ctx.lineTo(-66, -26); ctx.lineTo(-58, -26); ctx.lineTo(-44, -10); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#f4f0e4';
  ctx.fillRect(-64, -6, 22, 4);
  // rescue cross on the tail
  ctx.fillStyle = '#fdf6e8';
  ctx.fillRect(-60, -22, 4, 12); ctx.fillRect(-64, -18, 12, 4);
  // propeller, spinning
  const spin = t * (8 + plane.throttle * 30);
  ctx.strokeStyle = '#20262b'; ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(56 + Math.cos(spin) * 16, -4 + Math.sin(spin) * 16);
  ctx.lineTo(56 - Math.cos(spin) * 16, -4 - Math.sin(spin) * 16);
  ctx.stroke();
  ctx.fillStyle = '#20262b';
  ctx.beginPath(); ctx.arc(56, -4, 4, 0, Math.PI * 2); ctx.fill();
  // payload crates slung under the wing
  if (plane.crates > 0) {
    ctx.fillStyle = '#b07a2e';
    for (let i = 0; i < plane.crates; i++) ctx.fillRect(-8 + i * 18, 6, 14, 12);
  }
  ctx.restore();
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawRain(ctx, W, H, amount, t) {
  ctx.strokeStyle = `rgba(180,200,230,${0.25 + amount * 0.35})`;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let i = 0; i < 90 * amount; i++) {
    const rx = ((i * 137 + t * 520) % (W + 80)) - 40;
    const ry = ((i * 89 + t * 760) % (H + 40)) - 20;
    ctx.moveTo(rx, ry); ctx.lineTo(rx - 6, ry + 18);
  }
  ctx.stroke();
}

// --- The lit instrument panel: the bottom strip of the screen. ---
function drawHud(ctx, W, H, game) {
  const { plane, mission, state } = game;
  const panelH = 118;
  const y0 = H - panelH;
  // panel body
  const g = ctx.createLinearGradient(0, y0, 0, H);
  g.addColorStop(0, '#1d2b33'); g.addColorStop(1, '#0e181d');
  ctx.fillStyle = g;
  ctx.fillRect(0, y0, W, panelH);
  ctx.fillStyle = '#f0b429';
  ctx.fillRect(0, y0, W, 3);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';

  // Title block + mission prompt (kept inside the left 500px zone)
  ctx.fillStyle = '#ffd27a';
  ctx.font = 'bold 17px monospace';
  ctx.fillText('MONSOON LIFELINE', 18, y0 + 26);
  ctx.fillStyle = '#9fd8e8';
  ctx.font = 'bold 14px monospace';
  ctx.fillText(`MISSION ${mission.id}/4 — ${mission.name}`, 18, y0 + 48);
  ctx.fillStyle = '#e8f4f8';
  ctx.font = '13px monospace';
  ctx.fillText(mission.brief.slice(0, 54), 18, y0 + 70);
  ctx.fillStyle = '#ffb84d';
  ctx.font = 'bold 13px monospace';
  ctx.fillText(('▶ ' + state.prompt).slice(0, 54), 18, y0 + 94);
  // Sortie progress dots, top-right of the left zone
  ctx.fillStyle = '#9fd8e8';
  ctx.font = '11px monospace';
  ctx.fillText('SORTIE', 380, y0 + 30);
  for (let i = 0; i < 4; i++) {
    ctx.fillStyle = i < state.missionDone ? '#37e08a' : (i === mission.id - 1 ? '#ffd27a' : '#3a4a52');
    ctx.beginPath(); ctx.arc(436 + i * 20, y0 + 26, 6, 0, Math.PI * 2); ctx.fill();
  }

  // Fuel gauge
  gauge(ctx, 520, y0 + 18, 110, 'FUEL', plane.fuel / 100, plane.fuel < 25 ? '#ff5a3c' : '#37e08a');
  // Hull gauge
  gauge(ctx, 650, y0 + 18, 110, 'HULL', plane.hull / 100, plane.hull < 30 ? '#ff5a3c' : '#4db2ff');
  // Throttle bar
  gauge(ctx, 780, y0 + 18, 110, 'THROTTLE', plane.throttle, '#ffd27a');

  // Big readouts: speed / altitude / heading
  ctx.textAlign = 'right';
  ctx.fillStyle = '#e8f4f8';
  ctx.font = 'bold 26px monospace';
  ctx.fillText(`${speedKnots(plane)}`, 1030, y0 + 40);
  ctx.fillText(`${altitudeFt(plane)}`, 1150, y0 + 40);
  ctx.fillText(`${headingDeg(plane)}°`, 1262, y0 + 40);
  ctx.fillStyle = '#9fd8e8';
  ctx.font = '11px monospace';
  ctx.fillText('KT SPEED', 1030, y0 + 58);
  ctx.fillText('FT ALT', 1150, y0 + 58);
  ctx.fillText('HDG', 1262, y0 + 58);

  // Stall + payload + score line
  ctx.textAlign = 'left';
  ctx.font = 'bold 13px monospace';
  if (plane.stallWarn) {
    ctx.fillStyle = Math.sin(state.t * 10) > 0 ? '#ff5a3c' : '#ffd27a';
    ctx.fillText('⚠ STALL — PUSH THE NOSE DOWN, ADD THROTTLE', 520, y0 + 100);
  } else {
    ctx.fillStyle = '#9fd8e8';
    const load = plane.passengers > 0 ? `ABOARD ${plane.passengers} SURVIVORS`
      : plane.crates > 0 ? `CRATES ${plane.crates} · PAYLOAD ${plane.payloadKg} KG`
      : 'EMPTY — READY FOR PICKUP';
    ctx.fillText(load, 520, y0 + 100);
  }
  ctx.fillStyle = '#ffd27a';
  ctx.textAlign = 'right';
  ctx.fillText(`SCORE ${state.score}   RESCUED ${state.rescued}`, W - 18, y0 + 100);
  ctx.textAlign = 'left';
}

function gauge(ctx, x, y, w, label, frac, color) {
  ctx.fillStyle = '#0a1216';
  ctx.fillRect(x, y, w, 16);
  ctx.fillStyle = color;
  ctx.fillRect(x + 2, y + 2, Math.max(0, (w - 4) * Math.max(0, Math.min(1, frac))), 12);
  ctx.strokeStyle = '#5a6a72'; ctx.lineWidth = 1;
  ctx.strokeRect(x, y, w, 16);
  ctx.fillStyle = '#cfe3ea';
  ctx.font = 'bold 11px monospace';
  ctx.textAlign = 'left';
  ctx.fillText(`${label} ${Math.round(frac * 100)}%`, x, y + 32);
}
