// Render: the farm world and every character, drawn by hand on canvas.
import { VIEW_W, VIEW_H, TURKEY_X, LANE_Y, LANE_SCALE, ZONES, GROUND_TOP, SLIDE_TIME } from './config.js';

// Cubic-bezier(0.23, 1, 0.32, 1) evaluated exactly (Newton iteration on x).
function easeOut(p) {
  if (p <= 0) return 0;
  if (p >= 1) return 1;
  let u = p;
  for (let i = 0; i < 5; i++) {
    const x = 3 * (1 - u) * (1 - u) * u * 0.23 + 3 * (1 - u) * u * u * 0.32 + u * u * u;
    const dx = 3 * (1 - u) * (1 - u) * 0.23 + 6 * (1 - u) * u * (0.32 - 0.23) + 3 * u * u * (1 - 0.32);
    if (Math.abs(dx) < 1e-6) break;
    u = Math.max(0, Math.min(1, u - (x - p) / dx));
  }
  return 3 * (1 - u) * (1 - u) * u * 1 + 3 * (1 - u) * u * u * 1 + u * u * u;
}

// Cubic-bezier(0.77, 0, 0.175, 1) for on-screen movement blends.
function easeInOut(p) {
  if (p <= 0) return 0;
  if (p >= 1) return 1;
  let u = p;
  for (let i = 0; i < 5; i++) {
    const x = 3 * (1 - u) * (1 - u) * u * 0.77 + 3 * (1 - u) * u * u * 0.175 + u * u * u;
    const dx = 3 * (1 - u) * (1 - u) * 0.77 + 6 * (1 - u) * u * (0.175 - 0.77) + 3 * u * u * (1 - 0.175);
    if (Math.abs(dx) < 1e-6) break;
    u = Math.max(0, Math.min(1, u - (x - p) / dx));
  }
  return 3 * (1 - u) * (1 - u) * u * 0 + 3 * (1 - u) * u * u * 1 + u * u * u;
}

function lerpColor(hexA, hexB, t) {
  const a = [1, 3, 5].map((i) => parseInt(hexA.slice(i, i + 2), 16));
  const b = [1, 3, 5].map((i) => parseInt(hexB.slice(i, i + 2), 16));
  const c = a.map((v, i) => Math.round(v + (b[i] - v) * t));
  return 'rgb(' + c[0] + ',' + c[1] + ',' + c[2] + ')';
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

function drawTurkey(ctx, x, y, scale, t, sliding, jumping, turkey, lean) {
  const tk = turkey || {};
  let sx = 1, sy = 1;
  if (sliding) {
    const p = Math.max(0, Math.min(1, (SLIDE_TIME - (tk.slideT || 0)) / 0.1));
    const e = easeOut(p);
    sx = 1 + (1.35 - 1) * e;
    sy = 1 + (0.62 - 1) * e;
  } else if ((tk.slideOutT || 0) > 0) {
    const e = easeOut(1 - tk.slideOutT / 0.16);
    sx = 1.35 + (1 - 1.35) * e;
    sy = 0.62 + (1 - 0.62) * e;
  } else if ((tk.crouchT || 0) > 0) {
    sx = 1.12; sy = 0.88;
  } else if ((tk.landT || 0) > 0) {
    sx = 1.18; sy = 0.82;
  } else if ((tk.settleT || 0) > 0) {
    const e = easeOut(1 - tk.settleT / 0.16);
    sx = 1.18 + (1 - 1.18) * e;
    sy = 0.82 + (1 - 0.82) * e;
  } else if (jumping) {
    if ((tk.jumpV || 0) > 0) { sx = 0.92; sy = 1.10; }
    else { sx = 1.06; sy = 0.94; }
  }
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(lean || 0);
  ctx.scale(scale * sx, scale * sy);
  const bob = jumping ? 0 : Math.sin(t * 14) * 2;
  const legSwing = Math.sin(t * 14) * 7;
  const tailLag = Math.max(-0.12, Math.min(0.12, -(tk.jumpV || 0) * 0.00012));
  ctx.fillStyle = '#7a4a21';
  ctx.fillRect(-14 + legSwing, 26 + bob, 6, 16);
  ctx.fillRect(8 - legSwing, 26 + bob, 6, 16);
  ctx.fillStyle = '#f4a259';
  ctx.fillRect(-12 + legSwing, 40 + bob, 10, 5);
  ctx.fillRect(6 - legSwing, 40 + bob, 10, 5);
  ctx.fillStyle = '#8b5e34';
  ctx.beginPath();
  ctx.ellipse(0, 4 + bob, 34, 28, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.translate(-2, 0);
  ctx.rotate(Math.sin(t * 14) * 0.55);
  ctx.fillStyle = '#8b5e34';
  ctx.beginPath();
  ctx.ellipse(0, 4, 16, 9, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#7a4a21';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();
  ctx.fillStyle = '#c1442e';
  for (let i = -2; i <= 2; i++) {
    ctx.beginPath();
    ctx.ellipse(-30 + i * 4, -8 + bob - Math.abs(i) * 9, 9, 20, -0.5 + i * 0.28 + tailLag, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#e8b04b';
  ctx.beginPath();
  ctx.ellipse(-6, -14 + bob, 13, 11, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#d97b2f';
  ctx.beginPath();
  ctx.ellipse(-16, -12 + bob, 9, 12, -0.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(-10, -18 + bob, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1d1d1d';
  ctx.beginPath();
  ctx.arc(-9, -18 + bob, 2.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e07b39';
  ctx.beginPath();
  ctx.moveTo(-20, -13 + bob);
  ctx.lineTo(-30, -9 + bob);
  ctx.lineTo(-20, -8 + bob);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#c1442e';
  ctx.beginPath();
  ctx.ellipse(-18, -5 + bob, 4, 8, 0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawFarmer(ctx, x, y, scale, t, gap) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  const run = Math.sin(t * 16) * 8;
  ctx.fillStyle = '#3a2c1c';
  ctx.fillRect(-16 + run, 18, 8, 26);
  ctx.fillRect(8 - run, 18, 8, 26);
  ctx.fillStyle = '#2f6db3';
  roundRect(ctx, -24, -22, 48, 44, 8);
  ctx.fill();
  ctx.fillStyle = '#e8b04b';
  ctx.fillRect(-24, -22, 48, 10);
  ctx.fillStyle = '#f2c89b';
  ctx.beginPath();
  ctx.arc(6, -34, 15, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#8a5a2b';
  ctx.beginPath();
  ctx.arc(6, -38, 15, Math.PI, 0);
  ctx.fill();
  ctx.fillStyle = '#e8b04b';
  ctx.beginPath();
  ctx.ellipse(6, -48, 24, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#8a5a2b';
  ctx.fillRect(-14, -58, 40, 10);
  ctx.fillStyle = '#1d1d1d';
  ctx.beginPath();
  ctx.arc(10, -35, 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#c1442e';
  ctx.beginPath();
  ctx.arc(6, -26, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#7a4a21';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(22, -8);
  ctx.lineTo(38 + run * 0.4, 6);
  ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 15px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(gap < 60 ? 'GOTCHA SOON' : 'COME BACK', 6, -72);
  ctx.restore();
}

function drawDog(ctx, x, y, scale, t) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  const run = Math.sin(t * 20) * 6;
  ctx.fillStyle = '#5d3a1a';
  ctx.fillRect(-20 + run, 8, 7, 16);
  ctx.fillRect(14 - run, 8, 7, 16);
  ctx.fillStyle = '#7a4a21';
  roundRect(ctx, -34, -16, 68, 30, 12);
  ctx.fill();
  ctx.fillStyle = '#c1442e';
  ctx.fillRect(-34, -4, 68, 7);
  ctx.fillStyle = '#7a4a21';
  ctx.beginPath();
  ctx.arc(38, -14, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#5d3a1a';
  ctx.beginPath();
  ctx.moveTo(32, -26);
  ctx.lineTo(28, -38);
  ctx.lineTo(38, -28);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#1d1d1d';
  ctx.beginPath();
  ctx.arc(42, -16, 2.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f2c89b';
  ctx.beginPath();
  ctx.arc(50, -8, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawOven(ctx, x, y, scale, t, rolling) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  const wob = rolling ? Math.sin(t * 9) * 4 : 0;
  ctx.rotate(wob * 0.02);
  ctx.fillStyle = '#3d3d3d';
  roundRect(ctx, -42, -40, 84, 76, 8);
  ctx.fill();
  ctx.fillStyle = '#e8e8e8';
  roundRect(ctx, -34, -32, 68, 30, 5);
  ctx.fill();
  ctx.fillStyle = '#ff8c1a';
  if (x < 900) {
    const pulse = 1 + 0.05 * Math.sin(t * 8);
    ctx.save();
    ctx.translate(0, -17);
    ctx.scale(pulse, pulse);
    ctx.translate(0, 17);
    ctx.fillRect(-30, -28, 60, 22);
    ctx.restore();
  } else {
    ctx.fillRect(-30, -28, 60, 22);
  }
  ctx.fillStyle = '#ffd23f';
  ctx.beginPath();
  ctx.arc(-12, -17, 6, 0, Math.PI * 2);
  ctx.arc(12, -17, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#c1442e';
  ctx.fillRect(-34, 6, 68, 8);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 13px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('HOT', 0, 30);
  ctx.restore();
}

function drawKnife(ctx, x, y, scale, t) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  const sway = Math.sin(t * 3 + x * 0.01) * 5;
  ctx.strokeStyle = '#5d3a1a';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(0, -190);
  ctx.lineTo(0, -52);
  ctx.stroke();
  ctx.translate(sway, 0);
  ctx.fillStyle = '#dfe6ea';
  ctx.beginPath();
  ctx.moveTo(-6, -58);
  ctx.lineTo(6, -58);
  ctx.lineTo(14, 6);
  ctx.lineTo(0, 26);
  ctx.lineTo(-14, 6);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#7a4a21';
  roundRect(ctx, -8, -78, 16, 22, 4);
  ctx.fill();
  if (x < 900) {
    ctx.save();
    ctx.globalAlpha = 0.5 + 0.5 * Math.sin(t * 12);
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-9, -34);
    ctx.lineTo(9, 6);
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}

function drawFence(ctx, x, y, scale) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.fillStyle = '#8a5a2b';
  ctx.fillRect(-38, -34, 76, 8);
  ctx.fillRect(-38, -12, 76, 8);
  ctx.fillRect(-34, -44, 10, 78);
  ctx.fillRect(24, -44, 10, 78);
  ctx.fillStyle = '#6e3f1c';
  ctx.beginPath();
  ctx.moveTo(-34, -44);
  ctx.lineTo(-29, -54);
  ctx.lineTo(-24, -44);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(24, -44);
  ctx.lineTo(29, -54);
  ctx.lineTo(34, -44);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawPickup(ctx, kind, x, y, scale, t) {
  ctx.save();
  ctx.translate(x, y + Math.sin(t * 4 + x) * 4);
  ctx.scale(scale, scale);
  if (kind === 'corn') {
    ctx.fillStyle = '#ffd23f';
    ctx.beginPath();
    ctx.ellipse(0, 0, 12, 22, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e8b04b';
    for (let i = -1; i <= 1; i++) { ctx.fillRect(i * 7 - 1, -16, 2, 32); }
    ctx.fillStyle = '#4e9b47';
    ctx.beginPath();
    ctx.moveTo(-8, 14);
    ctx.lineTo(0, 30);
    ctx.lineTo(8, 14);
    ctx.closePath();
    ctx.fill();
  } else if (kind === 'feather') {
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.ellipse(0, 0, 10, 22, 0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#c1442e';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, -20);
    ctx.lineTo(4, 20);
    ctx.stroke();
  } else {
    ctx.fillStyle = '#c1442e';
    ctx.beginPath();
    ctx.arc(0, 0, 20, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e8b04b';
    ctx.beginPath();
    ctx.arc(0, -4, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#7a4a21';
    ctx.fillRect(-14, -2, 28, 4);
  }
  ctx.restore();
}

function drawScenery(ctx, zone, scroll, t, blend, prevZone) {
  const z = ZONES[zone];
  const b = (blend === undefined) ? 1 : blend;
  const pz = (prevZone === undefined || prevZone === zone) ? zone : prevZone;
  const be = easeInOut(Math.max(0, Math.min(1, b)));
  const skyColor = b >= 1 ? z.sky : lerpColor(ZONES[pz].sky, z.sky, be);
  const groundColor = b >= 1 ? z.ground : lerpColor(ZONES[pz].ground, z.ground, be);
  const sky = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  sky.addColorStop(0, skyColor);
  sky.addColorStop(0.55, '#f7d08a');
  sky.addColorStop(1, groundColor);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.fillStyle = '#fff3c4';
  ctx.beginPath();
  ctx.arc(1120, 110, 52, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  for (let i = 0; i < 4; i++) {
    const cx = ((i * 340 - scroll * 0.12) % 1500 + 1500) % 1500 - 100;
    ctx.beginPath();
    ctx.ellipse(cx, 90 + i * 26, 70, 20, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  for (let i = 0; i < 8; i++) {
    const tx = ((i * 210 - scroll * 0.3) % 1500 + 1500) % 1500 - 80;
    const top = 430 - (i % 3) * 14;
    ctx.fillStyle = '#6e3f1c';
    ctx.fillRect(tx + 12, top + 34, 10, 500 - top - 34);
    ctx.fillStyle = ['#c1442e', '#d97b2f', '#e8b04b'][i % 3];
    ctx.beginPath();
    ctx.arc(tx + 17, top + 12, 30, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(tx - 4, top + 26, 20, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(tx + 38, top + 26, 20, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = groundColor;
  ctx.fillRect(0, GROUND_TOP, VIEW_W, VIEW_H - GROUND_TOP);
  ctx.fillStyle = 'rgba(0,0,0,0.12)';
  for (const y of LANE_Y) ctx.fillRect(0, y + 34, VIEW_W, 6);
  ctx.fillStyle = '#e8b04b';
  for (let i = 0; i < 40; i++) {
    const lx = ((i * 97 - scroll) % 1400 + 1400) % 1400 - 60;
    const ly = GROUND_TOP + 20 + ((i * 53) % 260);
    ctx.fillRect(lx, ly, 10, 5);
  }
  if (zone === 1) {
    ctx.save();
    ctx.globalAlpha = b;
    ctx.fillStyle = '#a33327';
    ctx.fillRect(980, 330, 220, 170);
    ctx.fillStyle = '#7a241c';
    ctx.beginPath();
    ctx.moveTo(960, 330);
    ctx.lineTo(1090, 240);
    ctx.lineTo(1220, 330);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#f7d08a';
    ctx.fillRect(1050, 420, 80, 80);
    ctx.restore();
  }
  if (zone === 2) {
    ctx.save();
    ctx.globalAlpha = b;
    ctx.fillStyle = '#2f5d23';
    for (let i = 0; i < 5; i++) {
      const tx = 900 + i * 80;
      ctx.beginPath();
      ctx.moveTo(tx, 500);
      ctx.lineTo(tx + 30, 500);
      ctx.lineTo(tx + 15, 380);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }
}

export function drawWorld(ctx, game, t) {
  const zone = game.world.zone;
  drawScenery(ctx, zone, game.world.scroll, t, game.world.zoneBlend, game.world.prevZone);
  for (const p of game.world.pickups) {
    drawPickup(ctx, p.kind, p.x, LANE_Y[p.lane] - 10, LANE_SCALE[p.lane], t);
  }
  for (const o of game.world.obstacles) {
    const y = LANE_Y[o.lane];
    const s = LANE_SCALE[o.lane];
    if (o.kind === 'oven') drawOven(ctx, o.x, y + 34, s, t, false);
    if (o.kind === 'knife') drawKnife(ctx, o.x, y + 40, s, t);
    if (o.kind === 'fence') drawFence(ctx, o.x, y + 34, s);
  }
  if (game.world.rollingOven) {
    const ro = game.world.rollingOven;
    const lane = Math.max(0, Math.min(2, Math.round(ro.lane)));
    drawOven(ctx, ro.x, LANE_Y[lane] + 34, LANE_SCALE[lane], t, true);
    ctx.save();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#c1442e';
    ctx.font = 'bold 30px sans-serif';
    ctx.fillText('!', ro.x, LANE_Y[lane] - 52);
    ctx.beginPath();
    const cy = LANE_Y[lane] - 34;
    if (ro.dir >= 0) {
      ctx.moveTo(ro.x - 8, cy - 8);
      ctx.lineTo(ro.x + 10, cy);
      ctx.lineTo(ro.x - 8, cy + 8);
    } else {
      ctx.moveTo(ro.x + 8, cy - 8);
      ctx.lineTo(ro.x - 10, cy);
      ctx.lineTo(ro.x + 8, cy + 8);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  if (game.world.dog) {
    const d = game.world.dog;
    drawDog(ctx, d.x, LANE_Y[d.lane] + 30, LANE_SCALE[d.lane], t);
  }
  const farmerX = TURKEY_X - game.world.farmerGap;
  if (game.phase !== 'title') {
    drawFarmer(ctx, farmerX, LANE_Y[game.turkey.lane] + 30, LANE_SCALE[game.turkey.lane], t, game.world.farmerGap);
  }
  const blink = game.turkey.invuln > 0 && Math.floor(t * 12) % 2 === 0;
  if (!blink) {
    const jumpH = game.turkey.jumpY;
    drawTurkey(ctx, TURKEY_X, game.turkey.laneY + 30 - jumpH, game.turkey.laneScale, t, game.turkey.sliding, jumpH > 4, game.turkey, game.turkey.lean);
  }
  if (game.shield) {
    ctx.strokeStyle = 'rgba(255,210,63,0.9)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(TURKEY_X, game.turkey.laneY - 6 - game.turkey.jumpY, 62, 0, Math.PI * 2);
    ctx.stroke();
  }
  for (const p of game.particles) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    ctx.restore();
  }
}

export { drawTurkey, drawFarmer, drawOven, drawKnife };
