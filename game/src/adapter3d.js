// Adapter: translates the live 2D simulation state (main.js / world.js)
// into the plain `view` object the 3D renderer consumes. No game rule
// lives here either: it only reads positions, timers and flags and maps
// 2D pixels to the renderer's world units (K = 0.045 units per px).
//
// Mapping notes (verified against config.js / main.js / world.js):
// - Lane visual x comes from the tweened turkey.laneY (548/636/724):
//   x = (laneY - 636) / 88 * 3.2, so lane-change tweens come free and
//   lane 0 reads left, lane 2 reads right from the chase camera.
// - laneScale is deliberately NOT applied: in 2D the far lane is drawn
//   smaller, but in 3D all lanes sit at the same depth from the camera.
// - jumpY (px, apex ~123) -> world y = jumpY * 0.045 (~5.5 units).
// - Squash & stretch mirrors the v2 timers in main.js: crouch 90 ms
//   (1.12, 0.88), rising (0.92, 1.10), falling (1.06, 0.94), landing
//   120 ms (1.18, 0.82) then 160 ms settle back to 1.
// - Particles carry 2D canvas y; height above the ground is estimated
//   from the turkey's feet (laneY + 70), clamped to [0, 2.5] units.
// - Camera shake mirrors v2: up to 10 px horizontal / 8 px vertical,
//   decaying over 350 ms, world only (the HUD canvas never moves).

import { TURKEY_X, SLIDE_TIME } from './config.js';
import { createRenderer3D } from './render3d.js';

const K = 0.045;
const REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function hexColor(c) {
  let h = String(c).replace('#', '');
  if (h.length === 3) h = h.split('').map((ch) => ch + ch).join('');
  return parseInt(h, 16);
}

function easeOutCubic(p) {
  return 1 - Math.pow(1 - Math.max(0, Math.min(1, p)), 3);
}

export function createAdapter3D() {
  const canvas3d = document.getElementById('world3d');
  const renderer3d = createRenderer3D(canvas3d);
  let lastTime = null;

  function turkeyView(game) {
    const t = game.turkey;
    const w = game.world;
    let sx = 1, sy = 1;
    if (t.crouchT > 0) { sx = 1.12; sy = 0.88; }
    else if (t.jumpY > 0 || t.jumpV !== 0) {
      if (t.jumpV > 0) { sx = 0.92; sy = 1.10; }
      else { sx = 1.06; sy = 0.94; }
    } else if (t.landT > 0) { sx = 1.18; sy = 0.82; }
    else if (t.settleT > 0) {
      const k = t.settleT / 0.16;
      sx = 1 + 0.18 * k; sy = 1 - 0.18 * k;
    }
    let slideAmt = 0;
    if (t.sliding) slideAmt = Math.min(1, (SLIDE_TIME - t.slideT) / 0.1);
    else if (t.slideOutT > 0) slideAmt = t.slideOutT / 0.16;
    if (slideAmt > 0) { sy *= 1 - 0.3 * slideAmt; sx *= 1 + 0.12 * slideAmt; }
    const sprinting = game.sprinting && game.stamina > 0;
    return {
      x: ((t.laneY - 636) / 88) * 3.2,
      y: t.jumpY * K,
      scaleX: sx,
      scaleY: sy,
      lean: t.lean || 0,
      slideAmount: slideAmt,
      wingPhase: game.time * 14,
      flapAmp: 1,
      tailLag: Math.max(-0.12, Math.min(0.12, -t.jumpV * 0.00012)),
      runPhase: w.scroll * 0.05,
      speedNorm: game.phase === 'run' ? (sprinting ? 1.25 : 1) : 0,
      idle: game.phase === 'title',
      hitFlash: Math.max(0, game.flash),
      shield: game.shield,
    };
  }

  function update(game) {
    const now = game.time;
    const dt = lastTime === null ? 0.016 : Math.max(0, Math.min(0.05, now - lastTime));
    lastTime = now;
    const w = game.world;
    const t = game.turkey;
    const shakeAmp = REDUCED ? 0 : easeOutCubic(game.shake);
    const view = {
      time: game.time,
      dt,
      distancePx: w.scroll,
      zone: w.zone,
      sprint: game.sprinting && game.stamina > 0 ? 1 : 0,
      reducedMotion: REDUCED,
      turkey: turkeyView(game),
      turkeyXPx: TURKEY_X,
      farmer: game.phase === 'title' ? null : {
        gapPx: w.farmerGap,
        runPhase: game.time * 10,
      },
      dog: w.dog ? { xPx: w.dog.x, lane: w.dog.lane, runPhase: game.time * 14 } : null,
      obstacles: w.obstacles.map((o) => ({
        kind: o.kind, xPx: o.x, lane: o.lane, near: o.x < 900,
      })),
      pickups: w.pickups.filter((p) => !p.taken).map((p) => ({
        kind: p.kind, xPx: p.x, lane: p.lane,
      })),
      particles: game.particles.map((p) => ({
        xPx: p.x,
        yPx: 0,
        lane: t.lane,
        color: hexColor(p.color),
        size: (p.size || 4) / 4,
      })),
      shake: {
        x: (Math.random() * 2 - 1) * 10 * shakeAmp,
        y: (Math.random() * 2 - 1) * 8 * shakeAmp,
      },
    };
    // Rolling oven rides the obstacle list too (it is not in w.obstacles).
    if (w.rollingOven) {
      view.obstacles.push({
        kind: 'rollingOven',
        xPx: w.rollingOven.x,
        lane: Math.max(0, Math.min(2, Math.round(w.rollingOven.lane))),
        near: w.rollingOven.x < 900,
        driftDir: w.rollingOven.dir || 1,
      });
    }
    // Particle height: 2D y is a canvas coordinate; measure it from the
    // turkey's feet (laneY + 70) so dust sits on the ground and feather
    // bursts rise above the turkey. Clamped, this is a visual accent only.
    for (let i = 0; i < game.particles.length; i++) {
      const p = game.particles[i];
      const h = (t.laneY + 70 - p.y) * K * 0.5;
      view.particles[i].yPx = Math.max(0, Math.min(2.5, h)) / K;
    }
    renderer3d.update(view, dt);
  }

  return { update, stats: () => renderer3d.stats() };
}
