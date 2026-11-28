// Main: game state, loop, collisions, scoring and endings.
import { VIEW_W, VIEW_H, TURKEY_X, LANE_Y, LANE_SCALE, ESCAPE_METERS, START_LIVES, START_STAMINA, JUMP_VELOCITY, GRAVITY, SLIDE_TIME, HIT_INVULN, STAMINA_DRAIN, STAMINA_REGEN, FARMER_CATCH_GAP, zoneFor } from './config.js';
import { makeRandom } from './random.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { createWorld } from './world.js';
import { createAdapter3D } from './adapter3d.js';
import { drawHud, drawTitle, drawEnd, drawPaused, loadBestScore, saveBestScore } from './hud.js';
import { sceneFromUrl, stageScene } from './shots.js';

// Cubic-bezier solver (Newton iteration). easeOut is cubic-bezier(0.23, 1, 0.32, 1),
// easeInOut is cubic-bezier(0.77, 0, 0.175, 1), both from the animation audit.
function cubicBezier(p, x1, y1, x2, y2) {
  if (p <= 0) return 0;
  if (p >= 1) return 1;
  let u = p;
  for (let i = 0; i < 5; i++) {
    const x = 3 * (1 - u) * (1 - u) * u * x1 + 3 * (1 - u) * u * u * x2 + u * u * u;
    const dx = 3 * (1 - u) * (1 - u) * x1 + 6 * (1 - u) * u * (x2 - x1) + 3 * u * u * (1 - x2);
    if (Math.abs(dx) < 1e-6) break;
    u = Math.max(0, Math.min(1, u - (x - p) / dx));
  }
  return 3 * (1 - u) * (1 - u) * u * y1 + 3 * (1 - u) * u * u * y2 + u * u * u;
}
function easeOut(p) { return cubicBezier(p, 0.23, 1, 0.32, 1); }
function easeInOut(p) { return cubicBezier(p, 0.77, 0, 0.175, 1); }

const REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const adapter3d = createAdapter3D();
const statusEl = document.getElementById('status');
const audio = createAudio();
const seed = 20261128;

export const game = {
  phase: 'title',
  ending: null,
  time: 0,
  score: 0,
  // v3.2: best score, loaded once at boot from localStorage key
  // 'turkey-run-best'. Score only; scoring itself is untouched.
  bestScore: loadBestScore(),
  isNewBest: false,
  lives: START_LIVES,
  stamina: START_STAMINA,
  combo: 0,
  corn: 0,
  knivesDodged: 0,
  shield: false,
  sprinting: false,
  flash: 0,
  shake: 0,
  particles: [],
  dustT: 0,
  endT: 0,
  muted: false,
  banner: null,
  staged: false,
  turkey: { lane: 1, jumpV: 0, jumpY: 0, slideT: 0, slideOutT: 0, invuln: 0, sliding: false, crouchT: 0, landT: 0, settleT: 0, pendingJump: false, laneY: 636, laneScale: 1.0, laneT: 1, fromY: 636, fromScale: 1.0, lean: 0 },
  world: null,
  worldApi: null,
};

const worldApi = createWorld(makeRandom(seed));
game.world = worldApi.world;
game.worldApi = worldApi;

function showBanner(text, sub, color) {
  game.banner = { text, sub: sub || '', color: color || '#ffd23f', time: 2.2 };
}

// Particles are transform/opacity only, capped at 60 live (oldest dropped).
function addParticle(p) {
  game.particles.push(p);
  if (game.particles.length > 60) game.particles.shift();
}

function spawnDust(x, y, n, life) {
  for (let i = 0; i < n; i++) {
    addParticle({ x, y, vx: (Math.random() < 0.5 ? -1 : 1) * (40 + Math.random() * 50), vy: -20 - Math.random() * 40, life, maxLife: life, size: 3 + Math.random() * 3, color: '#c98a3d', kind: 'dust' });
  }
}

function resetRun() {
  worldApi.reset();
  game.phase = 'run';
  game.ending = null;
  game.score = 0;
  game.lives = START_LIVES;
  game.stamina = START_STAMINA;
  game.combo = 0;
  game.corn = 0;
  game.knivesDodged = 0;
  game.shield = false;
  game.sprinting = false;
  game.flash = 0;
  game.shake = 0;
  game.particles = [];
  game.dustT = 0;
  game.endT = 0;
  game.banner = null;
  game.isNewBest = false;
  game.bestScore = loadBestScore();
  game.turkey = { lane: 1, jumpV: 0, jumpY: 0, slideT: 0, slideOutT: 0, invuln: 0, sliding: false, crouchT: 0, landT: 0, settleT: 0, pendingJump: false, laneY: 636, laneScale: 1.0, laneT: 1, fromY: 636, fromScale: 1.0, lean: 0 };
  audio.setMusicLevel(0.5);
  statusEl.textContent = 'Run started. Escape 1500 meters.';
}

function endRun(ending) {
  game.phase = 'end';
  game.ending = ending;
  game.endT = 0;
  audio.setMusicLevel(0.25);
  if (ending === 'escaped') {
    game.score += 5000;
    showBanner('ESCAPED!', '', '#4e9b47');
    audio.escaped();
    statusEl.textContent = 'Escaped! Final score ' + Math.floor(game.score);
  } else {
    showBanner('CAUGHT!', '', '#c1442e');
    audio.caught();
    statusEl.textContent = 'Caught! Final score ' + Math.floor(game.score);
  }
  // v3.2: best score, decided AFTER the escape bonus above is added so
  // the compared number is the final score. Strictly greater only: a tie
  // is not a new best. Scoring, zones, spawns and fairness untouched.
  const finalScore = Math.floor(game.score);
  if (finalScore > game.bestScore) {
    game.bestScore = finalScore;
    game.isNewBest = true;
    saveBestScore(finalScore);
  } else {
    game.isNewBest = false;
  }
}

function takeHit(kind) {
  const t = game.turkey;
  if (t.invuln > 0 || game.phase !== 'run') return;
  if (game.shield) {
    game.shield = false;
    t.invuln = HIT_INVULN;
    showBanner('SHIELD SAVED YOU!', 'The pie took the hit', '#ffd23f');
    audio.shield();
    return;
  }
  game.lives -= 1;
  game.combo = 0;
  game.flash = 1;
  game.shake = REDUCED ? 0 : 1;
  if (!REDUCED) {
    const colors = ['#fff', '#c1442e', '#e8b04b'];
    for (let i = 0; i < 12; i++) {
      addParticle({ x: TURKEY_X, y: t.laneY + 10, vx: (Math.random() * 2 - 1) * 160, vy: -40 - Math.random() * 100, life: 0.7, maxLife: 0.7, size: 4 + Math.random() * 3, color: colors[i % 3], kind: 'feather' });
    }
  }
  t.invuln = HIT_INVULN;
  worldApi.farmerHit();
  audio.hit();
  const label = { oven: 'OUCH! THE OVEN GOT YOU', knife: 'OUCH! THE CARVING KNIFE GOT YOU', fence: 'OUCH! THE FENCE GOT YOU', dog: 'OUCH! THE GUARD DOG GOT YOU' }[kind] || 'OUCH!';
  showBanner(label, game.lives > 0 ? game.lives + ' feathers left. Keep running!' : 'No feathers left', '#ff6b4a');
  statusEl.textContent = label;
  if (game.lives <= 0) endRun('caught');
}

function collectPickup(p) {
  p.taken = true;
  if (!REDUCED) {
    for (let i = 0; i < 6; i++) {
      addParticle({ x: p.x, y: LANE_Y[p.lane] - 10, vx: (Math.random() * 2 - 1) * 50, vy: (Math.random() * 2 - 1) * 50, life: 0.4, maxLife: 0.4, size: 3 + Math.random() * 3, color: '#ffd23f', kind: 'sparkle' });
    }
  } else {
    for (let i = 0; i < 6; i++) {
      addParticle({ x: p.x, y: LANE_Y[p.lane] - 10, vx: 0, vy: 0, life: 0.4, maxLife: 0.4, size: 3 + Math.random() * 3, color: '#ffd23f', kind: 'sparkle' });
    }
  }
  if (p.kind === 'corn') {
    game.corn += 1;
    game.score += 50;
    game.combo += 1;
    audio.corn();
    if (game.corn === 8) showBanner('CORN COLLECTOR!', '8 corn collected', '#ffd23f');
  } else if (p.kind === 'feather') {
    game.stamina = 100;
    game.score += 40;
    audio.feather();
    showBanner('FEATHER BURST!', 'Sprint fully refilled', '#ffd23f');
  } else {
    game.shield = true;
    game.score += 40;
    audio.shield();
    showBanner('PIE SHIELD!', 'One free hit, keep running', '#ffd23f');
  }
}

function obstacleHit(o) {
  const t = game.turkey;
  if (o.lane !== t.lane) return false;
  const dx = Math.abs(o.x - TURKEY_X);
  if (o.kind === 'knife') return dx < 55 && !t.sliding;
  if (o.kind === 'oven') return dx < 62 && t.jumpY < 45;
  if (o.kind === 'fence') return dx < 56 && t.jumpY < 30;
  return dx < 60 && t.jumpY < 30;
}

function update(dt) {
  game.time += dt;
  if (game.banner && game.banner.time < 90) game.banner.time -= dt;
  if (game.flash > 0) game.flash -= dt * 1.4;
  if (game.shake > 0) game.shake = Math.max(0, game.shake - dt / 0.35);
  if (game.phase === 'end') game.endT += dt;
  if (game.phase !== 'run') return;
  const t = game.turkey;
  const w = game.world;
  if (t.invuln > 0) t.invuln -= dt;
  if (t.crouchT > 0) t.crouchT -= dt;
  if (t.landT > 0) { t.landT -= dt; if (t.landT <= 0) t.settleT = 0.16; }
  if (t.settleT > 0) t.settleT -= dt;
  if (t.slideOutT > 0) t.slideOutT -= dt;
  if (t.pendingJump && t.crouchT <= 0) { t.jumpV = JUMP_VELOCITY; t.pendingJump = false; }
  if (t.laneT < 1) {
    t.laneT = Math.min(1, t.laneT + dt / 0.18);
    const p = easeInOut(t.laneT);
    t.laneY = t.fromY + (LANE_Y[t.lane] - t.fromY) * p;
    t.laneScale = t.fromScale + (LANE_SCALE[t.lane] - t.fromScale) * p;
  }
  t.lean = (t.laneT < 1) ? (LANE_Y[t.lane] - t.fromY) * 0.0009 * (1 - easeInOut(t.laneT)) : 0;
  if (t.slideT > 0) {
    t.slideT -= dt;
    t.sliding = t.slideT > 0;
    if (!t.sliding && t.slideOutT <= 0) t.slideOutT = 0.16;
  } else t.sliding = false;
  const prevJumpY = t.jumpY;
  if (t.jumpV !== 0 || t.jumpY > 0) {
    t.jumpV -= GRAVITY * dt;
    t.jumpY += t.jumpV * dt;
    if (t.jumpY <= 0) {
      t.jumpY = 0; t.jumpV = 0;
      if (prevJumpY > 0) {
        t.landT = 0.12;
        if (!REDUCED) spawnDust(TURKEY_X, t.laneY + 70, 8, 0.45);
      }
    }
  }
  const wantSprint = game.sprinting && game.stamina > 0;
  if (wantSprint && !REDUCED) {
    game.dustT -= dt;
    if (game.dustT <= 0) { spawnDust(TURKEY_X, t.laneY + 70, 1, 0.35); game.dustT = 0.06; }
  }
  for (const p of game.particles) {
    p.life -= dt;
    if (p.kind === 'feather') p.vy += 300 * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
  }
  game.particles = game.particles.filter((p) => p.life > 0);
  if (wantSprint) game.stamina = Math.max(0, game.stamina - STAMINA_DRAIN * dt);
  else game.stamina = Math.min(100, game.stamina + STAMINA_REGEN * dt);
  const prevZone = w.zone;
  worldApi.update(dt, wantSprint);
  if (w.zone !== prevZone) {
    const names = ['ZONE 2: THE BARN!', 'ZONE 3: FOREST EDGE!'];
    showBanner(names[w.zone - 1], w.zone === 1 ? 'The guard dog is loose' : 'Almost free. The trees are close', '#ffd23f');
    audio.zone();
    if (REDUCED) w.zoneBlend = 1;
  }
  game.score += w.speed * dt * 0.35;
  for (const o of w.obstacles) {
    if (!o.passed && o.x < TURKEY_X - 90) {
      o.passed = true;
      game.combo += 1;
      game.score += o.kind === 'knife' ? 25 : 15;
      if (o.kind === 'knife') {
        game.knivesDodged += 1;
        audio.dodge();
        if (game.knivesDodged === 10) showBanner('KNIFE DODGER!', '10 knives dodged', '#ffd23f');
      }
    }
    if (obstacleHit(o)) takeHit(o.kind);
  }
  for (const o of w.obstacles) {
    if (o.warned !== true && o.kind === 'knife' && o.x < 900) { o.warned = true; audio.warn(); }
  }
  if (w.rollingOven && w.rollingOven.warned !== true && w.rollingOven.x < 900) {
    w.rollingOven.warned = true;
    audio.warn();
  }
  if (w.dog && !w.dog.passed) {
    if (w.dog.x < TURKEY_X - 90) { w.dog.passed = true; game.combo += 1; game.score += 30; }
    else if (w.dog.lane === t.lane && Math.abs(w.dog.x - TURKEY_X) < 62 && t.jumpY < 30) takeHit('dog');
  }
  if (w.rollingOven) {
    const ro = w.rollingOven;
    const lane = Math.max(0, Math.min(2, Math.round(ro.lane)));
    if (lane === t.lane && Math.abs(ro.x - TURKEY_X) < 62 && t.jumpY < 45) takeHit('oven');
  }
  for (const p of w.pickups) {
    if (!p.taken && p.lane === t.lane && Math.abs(p.x - TURKEY_X) < 48 && t.jumpY < 70) collectPickup(p);
  }
  w.pickups = w.pickups.filter((p) => !p.taken);
  if (game.combo >= 4 && game.combo % 4 === 0 && game.banner && game.banner.time <= 0) {
    showBanner('GOBBLE DASH! x' + game.combo, '', '#ffd23f');
    audio.gobble();
  }
  if (w.farmerGap <= FARMER_CATCH_GAP && game.phase === 'run') {
    showBanner('CAUGHT!', 'The farmer grabbed you', '#c1442e');
    endRun('caught');
    return;
  }
  if (w.distance >= ESCAPE_METERS) {
    endRun('escaped');
  }
}

function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.floor(VIEW_W * dpr);
  canvas.height = Math.floor(VIEW_H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function render() {
  ctx.clearRect(0, 0, VIEW_W, VIEW_H);
  if (game.phase === 'title') {
    adapter3d.update(game);
    drawTitle(ctx, game);
    return;
  }
  adapter3d.update(game);
  drawHud(ctx, game);
  if (game.phase === 'end') drawEnd(ctx, game);
  if (game.paused) drawPaused(ctx);
}

let last = performance.now();
let frames = 0;
function loop(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!game.staged && !game.paused) update(dt);
  else game.time += dt * 0.2;
  render();
  frames += 1;
  if (frames === 3) window.__shotReady = true;
  requestAnimationFrame(loop);
}

const hooks = {
  // Lane hooks: A / ArrowLeft / ◀ call laneDown, D / ArrowRight / ▶ call
  // laneUp (input.js + touch buttons). In the v2 2D view "down" meant a
  // larger laneY (a lower row on screen), so laneDown did lane + 1. In the
  // v3 3D chase view lane 0 is the LEFT column (adapter: x = (laneY - 636)
  // / 88 * 3.2), so that mapping put ◀ on the right side of the screen —
  // reported by the user 2026-11-28 after playing v3 on his phone. Fixed:
  // laneDown now moves toward lane 0 (screen left), laneUp toward lane 2
  // (screen right). Simulation rules untouched; only the direction sign.
  laneDown() { if (game.phase === 'run') { const t = game.turkey; t.lane = Math.max(0, t.lane - 1); t.fromY = t.laneY; t.fromScale = t.laneScale; t.laneT = 0; } },
  laneUp() { if (game.phase === 'run') { const t = game.turkey; t.lane = Math.min(2, t.lane + 1); t.fromY = t.laneY; t.fromScale = t.laneScale; t.laneT = 0; } },
  jump() {
    audio.unlock();
    if (game.phase === 'title') { resetRun(); return; }
    if (game.phase === 'end') return;
    const t = game.turkey;
    if (t.jumpY === 0 && t.jumpV === 0 && t.crouchT <= 0) { t.crouchT = 0.09; t.pendingJump = true; audio.jump(); }
  },
  slide() {
    if (game.phase !== 'run') return;
    const t = game.turkey;
    if (t.jumpY === 0) { t.slideT = SLIDE_TIME; t.sliding = true; }
  },
  sprint(on) { game.sprinting = on; },
  confirm() {
    audio.unlock();
    if (game.phase === 'title' || game.phase === 'end') resetRun();
  },
  mute(m) { game.muted = m; audio.setMuted(m); },
  pause(p) { game.paused = p; },
  restart() { if (game.phase === 'end' || game.phase === 'run') resetRun(); },
  click(x, y) {
    audio.unlock();
    const rect = canvas.getBoundingClientRect();
    const vx = (x - rect.left) * (VIEW_W / rect.width);
    const vy = (y - rect.top) * (VIEW_H / rect.height);
    if (game.phase === 'title') { resetRun(); return; }
    if (game.phase === 'end') {
      if (vx >= 480 && vx <= 800 && vy >= 580 && vy <= 644) resetRun();
      else resetRun();
      return;
    }
    const t = game.turkey;
    if (t.jumpY === 0 && t.jumpV === 0 && t.crouchT <= 0) { t.crouchT = 0.09; t.pendingJump = true; audio.jump(); }
  },
};
const input = createInput(canvas, hooks);

// Touch buttons (mobile): same hooks as the keyboard, feedback on pointerdown.
function touchBtn(id, down, up) {
  const el = document.getElementById(id);
  if (!el) return;
  el.addEventListener('pointerdown', (e) => { e.preventDefault(); down(); });
  if (up) {
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    el.addEventListener('pointerleave', up);
  }
}
touchBtn('btn-left', () => hooks.laneDown());
touchBtn('btn-right', () => hooks.laneUp());
touchBtn('btn-jump', () => hooks.jump());
touchBtn('btn-slide', () => hooks.slide());
touchBtn('btn-sprint', () => hooks.sprint(true), () => hooks.sprint(false));
if (new URLSearchParams(window.location.search).get('touch') === '1') document.body.classList.add('show-touch');

window.addEventListener('resize', resize);
resize();

const scene = sceneFromUrl();
if (scene) {
  game.staged = true;
  stageScene(game, scene);
  if (game.phase === 'run' || game.phase === 'end') {
    const w = game.world;
    w.speed = 300;
  }
}
window.__game = game;
window.__input = input;
window.__audio = audio;
window.__renderer3dStats = () => adapter3d.stats();
requestAnimationFrame(loop);
