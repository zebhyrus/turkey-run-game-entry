// Main: game state, loop, collisions, scoring and endings.
import { VIEW_W, VIEW_H, TURKEY_X, LANE_Y, ESCAPE_METERS, START_LIVES, START_STAMINA, JUMP_VELOCITY, GRAVITY, SLIDE_TIME, HIT_INVULN, STAMINA_DRAIN, STAMINA_REGEN, FARMER_CATCH_GAP, zoneFor } from './config.js';
import { makeRandom } from './random.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { createWorld } from './world.js';
import { drawWorld } from './render.js';
import { drawHud, drawTitle, drawEnd, drawPaused } from './hud.js';
import { sceneFromUrl, stageScene } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const audio = createAudio();
const seed = 20261128;

export const game = {
  phase: 'title',
  ending: null,
  time: 0,
  score: 0,
  lives: START_LIVES,
  stamina: START_STAMINA,
  combo: 0,
  corn: 0,
  knivesDodged: 0,
  shield: false,
  sprinting: false,
  flash: 0,
  banner: null,
  staged: false,
  turkey: { lane: 1, jumpV: 0, jumpY: 0, slideT: 0, invuln: 0, sliding: false },
  world: null,
  worldApi: null,
};

const worldApi = createWorld(makeRandom(seed));
game.world = worldApi.world;
game.worldApi = worldApi;

function showBanner(text, sub, color) {
  game.banner = { text, sub: sub || '', color: color || '#ffd23f', time: 2.2 };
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
  game.banner = null;
  game.turkey = { lane: 1, jumpV: 0, jumpY: 0, slideT: 0, invuln: 0, sliding: false };
  statusEl.textContent = 'Run started. Escape 1500 meters.';
}

function endRun(ending) {
  game.phase = 'end';
  game.ending = ending;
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
  if (game.phase !== 'run') return;
  const t = game.turkey;
  const w = game.world;
  if (t.invuln > 0) t.invuln -= dt;
  if (t.slideT > 0) { t.slideT -= dt; t.sliding = t.slideT > 0; } else t.sliding = false;
  if (t.jumpV !== 0 || t.jumpY > 0) {
    t.jumpV -= GRAVITY * dt;
    t.jumpY += t.jumpV * dt;
    if (t.jumpY <= 0) { t.jumpY = 0; t.jumpV = 0; }
  }
  const wantSprint = game.sprinting && game.stamina > 0;
  if (wantSprint) game.stamina = Math.max(0, game.stamina - STAMINA_DRAIN * dt);
  else game.stamina = Math.min(100, game.stamina + STAMINA_REGEN * dt);
  const prevZone = w.zone;
  worldApi.update(dt, wantSprint);
  if (w.zone !== prevZone) {
    const names = ['ZONE 2: THE BARN!', 'ZONE 3: FOREST EDGE!'];
    showBanner(names[w.zone - 1], w.zone === 1 ? 'The guard dog is loose' : 'Almost free. The trees are close', '#ffd23f');
    audio.zone();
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
    drawWorld(ctx, game, game.time);
    drawTitle(ctx, game);
    return;
  }
  drawWorld(ctx, game, game.time);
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

const input = createInput(canvas, {
  laneDown() { if (game.phase === 'run') game.turkey.lane = Math.min(2, game.turkey.lane + 1); },
  laneUp() { if (game.phase === 'run') game.turkey.lane = Math.max(0, game.turkey.lane - 1); },
  jump() {
    audio.unlock();
    if (game.phase === 'title') { resetRun(); return; }
    if (game.phase === 'end') return;
    const t = game.turkey;
    if (t.jumpY === 0 && t.jumpV === 0) { t.jumpV = JUMP_VELOCITY; audio.jump(); }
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
  mute(m) { audio.setMuted(m); },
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
    if (t.jumpY === 0 && t.jumpV === 0) { t.jumpV = JUMP_VELOCITY; audio.jump(); }
  },
});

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
requestAnimationFrame(loop);
