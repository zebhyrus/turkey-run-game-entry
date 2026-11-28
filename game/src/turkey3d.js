// Low-poly 3D turkey for Turkey Run v3. Built from boxes, cones and
// cylinders only, flat warm lighting. No v2 code is read or reused here:
// this module only builds a model and poses it from a plain visual state.
//
// Visual state passed to update(s, dt, t):
//   x, y        turkey position in world units (y = jump height)
//   scaleX/Y    squash & stretch from the game (jump/land/slide)
//   lean        roll into a lane change, radians
//   slideAmount 0..1, how deep the slide pose is
//   wingPhase   flap phase (radians); flapAmp 0..1
//   tailLag     follow-through lag of the tail fan, radians
//   runPhase    leg cycle phase; speedNorm 0..1 run intensity
//   idle        true on the title screen (breathing + look-around)
//   hitFlash    0..1, red flash right after a hit
//   shield      true while the pie shield is active

export function buildTurkey(THREE) {
  const mat = (color) => new THREE.MeshLambertMaterial({ color });
  const brown = mat(0x8a5a2b);
  const darkBrown = mat(0x6b4423);
  const cream = mat(0xf2e3c2);
  const red = mat(0xc0392b);
  const orange = mat(0xe67e22);
  const yellow = mat(0xf1c40f);

  const g = new THREE.Group();

  // Body: a squashed box reads chunkier than a sphere at low poly.
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.0, 1.35), brown);
  body.position.y = 1.05;
  g.add(body);
  // Back saddle: a darker feather layer on the back. The chase camera now
  // sees the turkey from behind (rotation.y = PI below), so the back needs
  // its own read instead of a flat brown box. Child of the body so it
  // follows the slide pitch and the run bob.
  const saddle = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.26, 0.72), darkBrown);
  saddle.position.set(0, 0.42, -0.32);
  saddle.rotation.x = -0.18;
  body.add(saddle);
  const chest = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.7, 0.5), cream);
  chest.position.set(0, 0.95, 0.55);
  g.add(chest);

  // Head group so idle look-around only moves the head.
  const headG = new THREE.Group();
  headG.position.set(0, 1.85, 0.45);
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 0.5), red);
  headG.add(head);
  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.5, 4), orange);
  beak.rotation.x = Math.PI / 2;
  beak.position.set(0, -0.05, 0.45);
  headG.add(beak);
  const wattle = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.3, 0.1), red);
  wattle.position.set(0, -0.32, 0.28);
  headG.add(wattle);
  const eyeGeo = new THREE.BoxGeometry(0.08, 0.08, 0.08);
  const eyeL = new THREE.Mesh(eyeGeo, darkBrown);
  eyeL.position.set(-0.26, 0.08, 0.1);
  const eyeR = new THREE.Mesh(eyeGeo, darkBrown);
  eyeR.position.set(0.26, 0.08, 0.1);
  headG.add(eyeL, eyeR);
  g.add(headG);

  // Tail fan: 5 flattened boxes, fanned. Follow-through lags this group.
  // Slightly larger and wider than v3: the chase camera now sees the
  // turkey from behind, so the fan is the turkey's signature from the back.
  const tailG = new THREE.Group();
  tailG.position.set(0, 1.15, -0.7);
  const tailGeo = new THREE.BoxGeometry(0.38, 1.3, 0.08);
  const tailMats = [darkBrown, brown, darkBrown, brown, darkBrown];
  const tails = [];
  for (let i = -2; i <= 2; i++) {
    const f = new THREE.Mesh(tailGeo, tailMats[i + 2]);
    f.position.set(i * 0.34, 0.5, -i * i * 0.04);
    f.rotation.z = -i * 0.36;
    f.rotation.x = -0.25;
    tailG.add(f);
    tails.push(f);
  }
  g.add(tailG);

  // Wings: flattened boxes pivoted at the shoulder so they can flap.
  const wingGeo = new THREE.BoxGeometry(0.18, 0.75, 0.9);
  const wingL = new THREE.Group();
  wingL.position.set(-0.6, 1.25, 0.1);
  const wingLM = new THREE.Mesh(wingGeo, darkBrown);
  wingLM.position.set(-0.25, -0.2, 0);
  wingL.add(wingLM);
  const wingR = new THREE.Group();
  wingR.position.set(0.6, 1.25, 0.1);
  const wingRM = new THREE.Mesh(wingGeo, darkBrown);
  wingRM.position.set(0.25, -0.2, 0);
  wingR.add(wingRM);
  g.add(wingL, wingR);

  // Legs + feet.
  const legGeo = new THREE.CylinderGeometry(0.07, 0.07, 0.6, 6);
  const legL = new THREE.Mesh(legGeo, orange);
  legL.position.set(-0.28, 0.3, 0.1);
  const legR = new THREE.Mesh(legGeo, orange);
  legR.position.set(0.28, 0.3, 0.1);
  const footGeo = new THREE.BoxGeometry(0.34, 0.08, 0.42);
  const footL = new THREE.Mesh(footGeo, yellow);
  footL.position.set(-0.28, 0.04, 0.18);
  const footR = new THREE.Mesh(footGeo, yellow);
  footR.position.set(0.28, 0.04, 0.18);
  g.add(legL, legR, footL, footR);

  // Pie shield ring, hidden unless shield is active.
  const shield = new THREE.Mesh(
    new THREE.TorusGeometry(1.35, 0.09, 8, 24),
    new THREE.MeshLambertMaterial({ color: 0xffd76a, transparent: true, opacity: 0.85 })
  );
  shield.rotation.x = Math.PI / 2;
  shield.position.y = 1.0;
  shield.visible = false;
  g.add(shield);

  // Hit flash: a red shell that fades in on hitFlash.
  const flashMat = new THREE.MeshBasicMaterial({
    color: 0xff2222, transparent: true, opacity: 0, depthWrite: false,
  });
  const flash = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.15, 1.5), flashMat);
  flash.position.y = 1.05;
  g.add(flash);

  const api = {
    group: g,
    update(s, dt, t) {
      g.position.set(s.x || 0, s.y || 0, 0);
      // Squash & stretch: scale about the feet (group origin is at ground).
      g.scale.set(s.scaleX || 1, s.scaleY || 1, s.scaleX || 1);
      // Face AWAY from the chase camera: forward is -Z (down the track).
      // The model is built facing +Z (beak at +0.45, tail at -0.7), so a
      // 180 deg Y turn puts the tail fan toward the player, as the user
      // asked 2026-11-28 (v3 showed the beak and face). Lean is negated:
      // the Y flip mirrors a Z roll in world space, and negating it keeps
      // the world lean direction the same as v3 for a given lane change.
      // All other poses are in the model's local frame, so they rotate
      // with it and stay correct (slide pitch, leg swing, tail lag).
      g.rotation.y = Math.PI;
      g.rotation.z = -(s.lean || 0);
      // Slide pose: pitch the body forward and drop it low.
      const sl = s.slideAmount || 0;
      body.rotation.x = sl * 0.9;
      body.position.y = 1.05 - sl * 0.45;
      headG.position.y = 1.85 - sl * 0.55;
      headG.position.z = 0.45 + sl * 0.35;
      // Run cycle: legs swing, body bobs, wings flap.
      const run = s.speedNorm == null ? 1 : s.speedNorm;
      const ph = s.runPhase || 0;
      const swing = Math.sin(ph) * 0.55 * run;
      legL.rotation.x = swing;
      legR.rotation.x = -swing;
      footL.position.z = 0.18 + Math.max(0, Math.sin(ph)) * 0.15;
      footR.position.z = 0.18 + Math.max(0, Math.sin(ph + Math.PI)) * 0.15;
      const bob = Math.abs(Math.sin(ph)) * 0.09 * run;
      body.position.y += bob;
      chest.position.y = 0.95 + bob;
      // Wing flap: sin(t * 14) * 0.55, same rhythm as v2.
      const flap = Math.sin(s.wingPhase || 0) * 0.55 * (s.flapAmp == null ? 1 : s.flapAmp);
      wingL.rotation.z = 0.25 + flap;
      wingR.rotation.z = -0.25 - flap;
      // Follow-through: tail lags the body.
      tailG.rotation.x = s.tailLag || 0;
      // Idle animation on the title screen: breathing + look-around.
      if (s.idle) {
        const breathe = Math.sin(t * 2.2) * 0.03;
        body.scale.y = 1 + breathe;
        headG.rotation.y = Math.sin(t * 0.7) * 0.45;
        headG.rotation.x = Math.sin(t * 1.1) * 0.08;
        wingL.rotation.z = 0.15 + Math.sin(t * 2.2) * 0.05;
        wingR.rotation.z = -0.15 - Math.sin(t * 2.2) * 0.05;
      } else {
        body.scale.y = 1;
        headG.rotation.y = 0;
        headG.rotation.x = 0;
      }
      shield.visible = !!s.shield;
      if (shield.visible) shield.rotation.z = t * 1.5;
      flashMat.opacity = (s.hitFlash || 0) * 0.55;
    },
  };
  return api;
}
