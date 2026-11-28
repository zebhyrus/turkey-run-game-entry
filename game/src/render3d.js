// 3D renderer for Turkey Run v3: chase camera, scene graph, obstacle /
// pickup pooling, particle pool, camera shake, zone dressing driver.
//
// The 2D simulation stays authoritative. Each frame the adapter hands this
// module a plain `view` object (see below); this module only places models.
// No game rule lives here, so scores, fairness and endings cannot drift.
//
// view = {
//   time, dt, distancePx, zone, sprint (0..1), reducedMotion,
//   turkey: { x, y, scaleX, scaleY, lean, slideAmount, wingPhase, flapAmp,
//             tailLag, runPhase, speedNorm, idle, hitFlash, shield },
//   turkeyXPx,                 // 2D x of the turkey, for the px -> z map
//   farmer: { gapPx, runPhase } | null,
//   dog: { xPx, lane, runPhase } | null,
//   obstacles: [{ kind, xPx, lane, near, driftDir }],
//   pickups: [{ kind, xPx, lane }],
//   particles: [{ xPx, yPx, lane, color, size }],   // capped at 60 by caller
//   shake: { x, y },           // 2D camera shake in px
// }
// Mapping: K = 0.045 world units per px; forward is -Z, so an obstacle at
// 2D x maps to z = -(xPx - turkeyXPx) * K; lanes map to x = (lane - 1) * 3.2.

import * as THREE from 'three';
import { buildTurkey } from './turkey3d.js';
import { buildZones } from './zones3d.js';
import {
  buildFarmer, buildDog, buildOven, buildKnife, buildFence,
  buildCorn, buildFeatherPickup, buildPie, buildRollingWarn,
} from './obstacles3d.js';

const K = 0.045;
const LANE_X = 3.2;
const PX = (xPx, turkeyXPx) => -(xPx - turkeyXPx) * K;

const OBSTACLE_BUILDERS = {
  oven: (t) => buildOven(t, false),
  rollingOven: (t) => buildOven(t, true),
  knife: buildKnife,
  fence: buildFence,
};
const PICKUP_BUILDERS = {
  corn: buildCorn,
  feather: buildFeatherPickup,
  pie: buildPie,
};

export function createRenderer3D(canvas) {
  // No MSAA: in SwiftShader (and on low-end phone GPUs) 4x MSAA on a
  // full-screen canvas multiplies fragment cost ~4x; the chunky low-poly
  // look does not need it. Keep the pixel-ratio cap from the flight game.
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
  const scene = new THREE.Scene();

  const camera = new THREE.PerspectiveCamera(55, 1, 0.1, 220);
  const camBase = new THREE.Vector3(0, 7.0, 11.5);
  const lookBase = new THREE.Vector3(0, 1.2, -14);

  // Flat warm lighting: hemisphere + one directional, no shadow maps.
  scene.add(new THREE.HemisphereLight(0xfff2d8, 0x8a7a5a, 0.95));
  const sun = new THREE.DirectionalLight(0xffe8b0, 1.15);
  sun.position.set(12, 22, 8);
  scene.add(sun);

  const zones = buildZones(THREE, scene);
  const turkey = buildTurkey(THREE);
  scene.add(turkey.group);
  const farmer = buildFarmer(THREE);
  scene.add(farmer);
  const dog = buildDog(THREE);
  scene.add(dog);

  // Pools: one live group per visible obstacle / pickup, reused by kind.
  const pools = new Map(); // kind -> [hidden groups]
  const live = new Map(); // id -> group
  function acquire(kind, builders) {
    const pool = pools.get(kind) || [];
    pools.set(kind, pool);
    const g = pool.pop() || builders[kind](THREE);
    g.visible = true;
    scene.add(g);
    return g;
  }
  function release(id, group, kind) {
    group.visible = false;
    scene.remove(group);
    const pool = pools.get(kind) || [];
    pool.push(group);
    pools.set(kind, pool);
    live.delete(id);
  }

  // Particle pool: 60 small boxes, driven by the caller's particle list.
  const particleGeo = new THREE.BoxGeometry(0.22, 0.22, 0.22);
  const particleMats = {};
  const particles = [];
  for (let i = 0; i < 60; i++) {
    const m = new THREE.Mesh(particleGeo, new THREE.MeshBasicMaterial({ color: 0xffffff }));
    m.visible = false;
    scene.add(m);
    particles.push(m);
  }
  function particleMat(color) {
    if (!particleMats[color]) {
      particleMats[color] = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9 });
    }
    return particleMats[color];
  }

  // Rolling-oven warning marker, one shared instance.
  const warn = buildRollingWarn(THREE);
  warn.visible = false;
  scene.add(warn);

  let lastZone = -1;
  // Snap the camera to its chase position at once: starting at the origin
  // would make the turkey unreadably small for the first frames (the same
  // bug the flight game fixed with a scene snap).
  const camPos = new THREE.Vector3().copy(camBase);
  const lookAt = new THREE.Vector3();
  const camTarget = new THREE.Vector3();

  function resize() {
    const w = canvas.clientWidth || window.innerWidth;
    const h = canvas.clientHeight || window.innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  resize();
  window.addEventListener('resize', resize);

  function update(view, dt) {
    const t = view.time || 0;
    const tx = view.turkeyXPx || 0;
    const tk = view.turkey;

    if (view.zone !== lastZone) {
      zones.setZone(view.zone, view.reducedMotion || lastZone < 0);
      lastZone = view.zone;
    }
    zones.update(dt, t, view.distancePx || 0, !!view.reducedMotion);

    turkey.update(tk, dt, t);

    // Farmer: chases from behind, but offset to the side of the turkey.
    // Dead-centre behind the turkey he would stand between the chase
    // camera and the turkey and hide it entirely at a close gap. He runs
    // on the opposite side from the turkey's lane, and past gap 200 he is
    // too far back to see, so he is hidden instead of looming at the lens.
    if (view.farmer && view.farmer.gapPx <= 200) {
      farmer.visible = true;
      const fx = (tk.x || 0) >= 0 ? (tk.x || 0) - 4.2 : (tk.x || 0) + 4.2;
      farmer.position.set(Math.max(-5.5, Math.min(5.5, fx)), 0, Math.min(view.farmer.gapPx * K, 10.5));
      farmer.userData.tick(t, dt, { runPhase: view.farmer.runPhase });
    } else {
      farmer.visible = false;
    }

    // Guard dog: runs in its lane at its 2D x.
    if (view.dog) {
      dog.visible = true;
      dog.position.set((view.dog.lane - 1) * LANE_X, 0, PX(view.dog.xPx, tx));
      dog.userData.tick(t, dt, { runPhase: view.dog.runPhase });
    } else {
      dog.visible = false;
    }

    // Obstacles: sync the live set to the view list by index id.
    const seen = new Set();
    let rolling = null;
    (view.obstacles || []).forEach((o, i) => {
      const id = `o${i}`;
      seen.add(id);
      let g = live.get(id);
      if (!g || g.userData.kind !== o.kind) {
        if (g) release(id, g, g.userData.kind);
        g = acquire(o.kind, OBSTACLE_BUILDERS);
        g.userData.kind = o.kind;
        live.set(id, g);
      }
      g.position.set((o.lane - 1) * LANE_X, 0, PX(o.xPx, tx));
      if (o.kind === 'knife') g.position.y = 0.4;
      if (g.userData.tick) g.userData.tick(t, dt, { near: o.near });
      if (o.kind === 'rollingOven') rolling = { g, driftDir: o.driftDir };
    });
    for (const [id, g] of [...live.entries()]) {
      if (id.startsWith('o') && !seen.has(id)) release(id, g, g.userData.kind);
    }

    // Rolling-oven telegraph marker follows the rolling oven.
    if (rolling) {
      warn.visible = true;
      warn.position.copy(rolling.g.position);
      warn.userData.tick(t, dt, { driftDir: rolling.driftDir, cameraPos: camera.position });
    } else {
      warn.visible = false;
    }

    // Pickups: same pool pattern, ids p<i>.
    const seenP = new Set();
    (view.pickups || []).forEach((p, i) => {
      const id = `p${i}`;
      seenP.add(id);
      let g = live.get(id);
      if (!g || g.userData.kind !== p.kind) {
        if (g) release(id, g, g.userData.kind);
        g = acquire(p.kind, PICKUP_BUILDERS);
        g.userData.kind = p.kind;
        live.set(id, g);
      }
      g.position.set((p.lane - 1) * LANE_X, 0, PX(p.xPx, tx));
      if (g.userData.tick) g.userData.tick(t, dt, {});
    });
    for (const [id, g] of [...live.entries()]) {
      if (id.startsWith('p') && !seenP.has(id)) release(id, g, g.userData.kind);
    }

    // Particles: mirror the caller's list 1:1, capped at the pool size.
    const plist = view.particles || [];
    for (let i = 0; i < particles.length; i++) {
      const m = particles[i];
      if (i < plist.length) {
        const p = plist[i];
        m.visible = true;
        m.material = particleMat(p.color || 0xffffff);
        m.position.set((p.lane - 1) * LANE_X, (p.yPx || 0) * K + 0.4, PX(p.xPx, tx));
        const s = (p.size || 1) * 0.5;
        m.scale.setScalar(Math.max(0.3, s));
      } else {
        m.visible = false;
      }
    }

    // Chase camera: behind and above the turkey, eased toward its target.
    // Sprint widens the FOV a touch (55 -> 62), like the flight game's boost.
    const targetFov = 55 + (view.sprint || 0) * 7;
    if (Math.abs(camera.fov - targetFov) > 0.05) {
      camera.fov += (targetFov - camera.fov) * Math.min(1, dt * 6);
      camera.updateProjectionMatrix();
    }
    camTarget.set(
      (tk.x || 0) * 0.55 + camBase.x,
      camBase.y + (tk.y || 0) * 0.35,
      camBase.z
    );
    const lag = 1 - Math.exp(-dt * 7);
    camPos.lerp(camTarget, lag);
    camera.position.copy(camPos);
    // Camera shake is world-only: HUD (a separate 2D canvas) never moves.
    const sh = view.shake || { x: 0, y: 0 };
    camera.position.x += (sh.x || 0) * K * 0.6;
    camera.position.y += (sh.y || 0) * K * 0.6;
    lookAt.set((tk.x || 0) * 0.8, 1.2 + (tk.y || 0) * 0.4, lookBase.z);
    camera.lookAt(lookAt);

    renderer.render(scene, camera);
  }

  return {
    update,
    resize,
    stats: () => ({
      calls: renderer.info.render.calls,
      triangles: renderer.info.render.triangles,
    }),
  };
}
