// HUD: score, distance, feathers, stamina, zone, goals, combo and banners.
import { VIEW_W, VIEW_H, ZONES, GOALS, ESCAPE_METERS } from './config.js';

// v3.2: persistent best score. One key, score only (never distance).
// Stored as a plain integer string; a missing / corrupt value reads as 0.
export const BEST_SCORE_KEY = 'turkey-run-best';
export function loadBestScore() {
  try {
    const raw = window.localStorage.getItem(BEST_SCORE_KEY);
    const n = raw === null ? 0 : parseInt(raw, 10);
    return Number.isFinite(n) && n > 0 ? n : 0;
  } catch {
    return 0;
  }
}
export function saveBestScore(value) {
  try {
    window.localStorage.setItem(BEST_SCORE_KEY, String(Math.max(0, Math.floor(value))));
  } catch {
    // Private mode / storage denied: the run still ends normally,
    // the best score just does not persist. Never throw from the HUD.
  }
}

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

function popScale(et, delayMs) {
  const p = Math.max(0, Math.min(1, (et - delayMs / 1000) / 0.2));
  return 0.96 + 0.04 * easeOut(p);
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(43,26,18,0.82)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,210,63,0.5)';
  ctx.lineWidth = 2;
  ctx.stroke();
}

function feather(ctx, x, y, alive) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = alive ? '#e8b04b' : 'rgba(120,90,60,0.55)';
  ctx.beginPath();
  ctx.ellipse(0, 0, 9, 16, 0.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = alive ? '#c1442e' : '#5d3a1a';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, -14);
  ctx.lineTo(3, 14);
  ctx.stroke();
  ctx.restore();
}

export function drawHud(ctx, game) {
  const w = game.world;
  panel(ctx, 16, 14, 330, 108);
  ctx.fillStyle = '#ffd23f';
  ctx.font = 'bold 15px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('SCORE', 32, 38);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 40px sans-serif';
  ctx.fillText(String(Math.floor(game.score)), 32, 78);
  ctx.fillStyle = '#ffd23f';
  ctx.font = 'bold 15px sans-serif';
  ctx.fillText('DISTANCE', 32, 106);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText(Math.floor(w.distance) + ' m', 130, 106);

  panel(ctx, 362, 14, 250, 108);
  ctx.fillStyle = '#ffd23f';
  ctx.font = 'bold 15px sans-serif';
  ctx.fillText('LIVES', 378, 38);
  for (let i = 0; i < 3; i++) feather(ctx, 396 + i * 34, 62, i < game.lives);
  ctx.fillStyle = '#ffd23f';
  ctx.font = 'bold 15px sans-serif';
  ctx.fillText('SPRINT', 378, 100);
  ctx.fillStyle = '#4a2f14';
  ctx.fillRect(452, 88, 140, 14);
  ctx.fillStyle = game.stamina > 25 ? '#4e9b47' : '#c1442e';
  ctx.fillRect(452, 88, 140 * Math.max(0, game.stamina / 100), 14);

  panel(ctx, 628, 14, 250, 108);
  ctx.fillStyle = '#ffd23f';
  ctx.font = 'bold 15px sans-serif';
  ctx.fillText('ZONE', 644, 38);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 24px sans-serif';
  ctx.fillText(ZONES[w.zone].name + '  ' + (w.zone + 1) + '/3', 644, 70);
  ctx.fillStyle = '#ffd23f';
  ctx.font = 'bold 15px sans-serif';
  ctx.fillText('FARMER GAP', 644, 100);
  ctx.fillStyle = '#4a2f14';
  ctx.fillRect(760, 88, 100, 14);
  ctx.fillStyle = w.farmerGap > 60 ? '#4e9b47' : '#c1442e';
  ctx.fillRect(760, 88, 100 * Math.max(0, w.farmerGap / 260), 14);

  panel(ctx, 894, 14, 370, 108);
  ctx.fillStyle = '#ffd23f';
  ctx.font = 'bold 15px sans-serif';
  ctx.fillText('ESCAPE GOALS', 910, 38);
  const done = goalDone(game);
  GOALS.forEach((g, i) => {
    const y = 62 + i * 20;
    ctx.fillStyle = done[i] ? '#4e9b47' : '#fff';
    ctx.font = 'bold 15px sans-serif';
    ctx.fillText((done[i] ? '✓ ' : '○ ') + g.label, 910, y);
  });

  panel(ctx, 16, 134, 360, 52);
  ctx.fillStyle = '#ffd23f';
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText('COMBO x' + game.combo, 32, 168);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 16px sans-serif';
  ctx.fillText('CORN ' + game.corn + '   KNIVES ' + game.knivesDodged, 200, 168);
  ctx.fillStyle = game.muted ? '#c1442e' : '#4e9b47';
  ctx.font = 'bold 18px sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText((game.muted ? 'MUSIC OFF' : 'MUSIC ON') + '  ·  M', 1264, 168);
  ctx.textAlign = 'left';

  ctx.fillStyle = 'rgba(43,26,18,0.82)';
  ctx.beginPath();
  ctx.roundRect(280, 748, 720, 38, 10);
  ctx.fill();
  ctx.fillStyle = '#ffe9a8';
  ctx.font = 'bold 17px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('A D lanes   W jump   S slide   SPACE sprint   CLICK jump   ENTER start   M sound', 640, 773);
  ctx.textAlign = 'left';

  // v3.3: no banner in the end phase. drawEnd draws the big ESCAPED! /
  // CAUGHT! title at y 260, and this banner sits at y 300, so for the
  // banner's 2.2 s lifetime the end text showed twice on a live end
  // screen (pre-existing since v2: endRun shows a banner and drawHud
  // drew banners in every phase). The end title carries the text, so
  // the banner is skipped here only — mid-run banners are untouched,
  // and a zone banner still alive at the moment of death is hidden
  // too. No score, zone, spawn or fairness code touched.
  if (game.banner && game.banner.time > 0 && game.phase !== 'end') {
    const a = Math.min(1, game.banner.time * 2);
    const age = 2.2 - game.banner.time;
    const p = game.banner.time > 2.2 ? 1 : Math.min(1, age / 0.2);
    const scale = 0.94 + 0.06 * easeOut(p);
    ctx.save();
    ctx.globalAlpha = a;
    ctx.translate(VIEW_W / 2, 300);
    ctx.scale(scale, scale);
    ctx.font = 'bold 52px sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 8;
    ctx.strokeStyle = '#2b1a12';
    ctx.strokeText(game.banner.text, 0, 0);
    ctx.fillStyle = game.banner.color || '#ffd23f';
    ctx.fillText(game.banner.text, 0, 0);
    if (game.banner.sub) {
      ctx.font = 'bold 24px sans-serif';
      ctx.lineWidth = 6;
      ctx.strokeText(game.banner.sub, 0, 40);
      ctx.fillStyle = '#fff';
      ctx.fillText(game.banner.sub, 0, 40);
    }
    ctx.restore();
    ctx.textAlign = 'left';
  }
  if (game.flash > 0) {
    ctx.fillStyle = 'rgba(193,68,46,' + Math.min(0.45, 0.4 * easeOut(game.flash)) + ')';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }
}

export function goalDone(game) {
  return [
    game.world.distance >= 500,
    game.knivesDodged >= 10,
    game.corn >= 8,
  ];
}

export function drawTitle(ctx, game) {
  // v3.2: overlay 0.45 brown -> 0.25 cool dark. The brown 0.45 overlay was
  // what turned the white clouds grey-beige in 1-title.png (clouds are
  // already pure-white MeshBasicMaterial, fog: false, so the overlay was
  // the whole cause). A cooler, lighter overlay keeps the clouds near
  // white; the title texts gain a dark stroke below so they stay readable
  // against the brighter sky and track.
  ctx.fillStyle = 'rgba(30,32,48,0.25)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const floatY = reduced ? 0 : Math.sin(game.time * 1.6) * 6;
  ctx.save();
  ctx.fillStyle = '#fff';
  for (let i = 0; i < 3; i++) {
    const fx = reduced ? 200 + i * 430 : (game.time * 20 + i * 430) % 1400 - 60;
    const fy = reduced ? 180 + i * 120 : 180 + i * 120 + Math.sin(game.time * 1.1 + i * 2.1) * 14;
    ctx.globalAlpha = 0.5;
    ctx.beginPath();
    ctx.ellipse(fx, fy, 9, 16, 0.4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  ctx.fillStyle = '#ffd23f';
  ctx.font = 'bold 26px sans-serif';
  ctx.textAlign = 'center';
  ctx.lineWidth = 5;
  ctx.strokeStyle = '#2b1a12';
  ctx.strokeText('THANKSGIVING IS COMING AND YOU ARE THE MAIN COURSE', 640, 150);
  ctx.fillText('THANKSGIVING IS COMING AND YOU ARE THE MAIN COURSE', 640, 150);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 110px sans-serif';
  ctx.lineWidth = 10;
  ctx.strokeStyle = '#2b1a12';
  ctx.strokeText('TURKEY RUN', 640, 270 + floatY);
  ctx.fillText('TURKEY RUN', 640, 270 + floatY);
  ctx.fillStyle = '#ffe9a8';
  ctx.font = 'bold 30px sans-serif';
  ctx.lineWidth = 5;
  ctx.strokeText('Outrun the farmer. Dodge the oven and the carving knife.', 640, 320 + floatY);
  ctx.fillText('Outrun the farmer. Dodge the oven and the carving knife.', 640, 320 + floatY);
  ctx.fillStyle = '#2b1a12';
  ctx.beginPath();
  ctx.roundRect(380, 360 + floatY, 520, 64, 14);
  ctx.fill();
  ctx.fillStyle = '#ffd23f';
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText('3 ZONES · 3 POWER UPS · 2 ENDINGS', 640, 400 + floatY);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 22px sans-serif';
  ctx.lineWidth = 5;
  ctx.strokeStyle = '#2b1a12';
  ctx.strokeText('Farmyard · Barn · Forest Edge', 640, 460);
  ctx.fillText('Farmyard · Barn · Forest Edge', 640, 460);
  ctx.strokeText('Farmer · Guard dog · Rolling oven', 640, 494);
  ctx.fillText('Farmer · Guard dog · Rolling oven', 640, 494);
  ctx.strokeText('Corn · Feather sprint · Pie shield', 640, 528);
  ctx.fillText('Corn · Feather sprint · Pie shield', 640, 528);
  const pulse = 0.6 + Math.sin(game.time * 4) * 0.4;
  ctx.globalAlpha = pulse;
  ctx.fillStyle = '#ffd23f';
  ctx.font = 'bold 34px sans-serif';
  // v3.1: 610 -> 690, legend 660 -> 730. The title turkey is bigger now
  // (closer chase camera) and sat behind the PRESS ENTER line in v3;
  // the line moves below it instead of across it.
  ctx.lineWidth = 6;
  ctx.strokeStyle = '#2b1a12';
  ctx.strokeText('PRESS ENTER OR CLICK TO START', 640, 690);
  ctx.fillText('PRESS ENTER OR CLICK TO START', 640, 690);
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#ffe9a8';
  ctx.font = 'bold 18px sans-serif';
  ctx.lineWidth = 4;
  ctx.strokeText('A D lanes   W jump   S slide   SPACE sprint   CLICK jump', 640, 730);
  ctx.fillText('A D lanes   W jump   S slide   SPACE sprint   CLICK jump', 640, 730);
  // v3.2: best score, bottom centre below the legend so it never covers
  // the turkey or PRESS ENTER. 24px bold with a dark stroke stays
  // readable on the light track on a small phone screen.
  const best = (typeof game.bestScore === 'number') ? game.bestScore : loadBestScore();
  ctx.fillStyle = '#ffd23f';
  ctx.font = 'bold 24px sans-serif';
  ctx.lineWidth = 5;
  ctx.strokeStyle = '#2b1a12';
  ctx.strokeText('★ SKOR TERTINGGI: ' + best, 640, 768);
  ctx.fillText('★ SKOR TERTINGGI: ' + best, 640, 768);
  ctx.textAlign = 'left';
}

export function drawEnd(ctx, game) {
  ctx.fillStyle = 'rgba(43,26,18,0.72)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const won = game.ending === 'escaped';
  const et = (typeof game.endT === 'number') ? game.endT : 9;
  ctx.textAlign = 'center';
  ctx.save();
  ctx.translate(640, 260);
  ctx.scale(popScale(et, 0), popScale(et, 0));
  ctx.fillStyle = won ? '#4e9b47' : '#c1442e';
  ctx.font = 'bold 96px sans-serif';
  ctx.lineWidth = 10;
  ctx.strokeStyle = '#2b1a12';
  ctx.strokeText(won ? 'ESCAPED!' : 'CAUGHT!', 0, 0);
  ctx.fillText(won ? 'ESCAPED!' : 'CAUGHT!', 0, 0);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 28px sans-serif';
  ctx.fillText(won ? 'The turkey made it past the Forest Edge. Dinner is cancelled.' : 'The farmer got his Thanksgiving dinner after all.', 0, 60);
  ctx.restore();
  // v3.2: best score on the end screen. The badge is a gold pill above
  // the panel; the best line sits inside the panel under the run stats.
  // game.bestScore / game.isNewBest are set by endRun in main.js (live
  // runs) and by stageScene in shots.js (the staged end screenshot).
  // Never recompute "new best" here from score vs storage: the staged
  // scene must not claim a record it did not earn, and a live run that
  // merely ties the best must not show the badge.
  const best = (typeof game.bestScore === 'number') ? game.bestScore : loadBestScore();
  const isNewBest = !!game.isNewBest;
  if (isNewBest) {
    ctx.save();
    ctx.translate(640, 352);
    ctx.scale(popScale(et, 80), popScale(et, 80));
    ctx.fillStyle = '#ffd23f';
    ctx.beginPath();
    ctx.roundRect(-190, -20, 380, 40, 20);
    ctx.fill();
    ctx.fillStyle = '#2b1a12';
    ctx.font = 'bold 22px sans-serif';
    ctx.fillText('★ SKOR TERTINGGI BARU! ★', 0, 8);
    ctx.restore();
  }
  ctx.save();
  ctx.translate(640, 475);
  ctx.scale(popScale(et, 80), popScale(et, 80));
  panel(ctx, -200, -95, 400, 230);
  ctx.fillStyle = '#ffd23f';
  ctx.font = 'bold 18px sans-serif';
  ctx.fillText('FINAL SCORE', 0, -63);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 56px sans-serif';
  ctx.fillText(String(Math.floor(game.score)), 0, -3);
  ctx.fillStyle = '#ffe9a8';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText(Math.floor(game.world.distance) + ' m   ·   ' + game.corn + ' corn   ·   ' + game.knivesDodged + ' knives dodged', 0, 45);
  ctx.fillStyle = '#ffd23f';
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText('SKOR TERTINGGI: ' + best, 0, 82);
  ctx.restore();
  ctx.save();
  ctx.translate(640, 645);
  ctx.scale(popScale(et, 160), popScale(et, 160));
  ctx.fillStyle = '#2b1a12';
  ctx.beginPath();
  ctx.roundRect(-160, -32, 320, 64, 14);
  ctx.fill();
  ctx.fillStyle = '#ffd23f';
  ctx.font = 'bold 28px sans-serif';
  ctx.fillText('RESTART', 0, 10);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText('Press ENTER or click RESTART to run again', 0, 68);
  ctx.restore();
  ctx.textAlign = 'left';
}

export function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(43,26,18,0.6)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 64px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('PAUSED', 640, 400);
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText('Press P to keep running', 640, 450);
  ctx.textAlign = 'left';
}
