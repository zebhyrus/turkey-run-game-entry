// Low-poly 3D models for Turkey Run v3 obstacles, pickups, farmer and dog.
// All primitives (box / cone / cylinder), shared geometries and materials
// where possible to keep draw calls low. Each factory returns a Group with
// a `userData.tick(t, dt, state)` hook for its own animation (run cycle,
// rolling spin, glint pulse, bob) so the renderer just positions the group.
//
// Telegraphs (3D equivalents of the v2 ones):
// - knife: blade emissive glints white at 2 Hz once the knife is close.
// - static oven: orange heat glow pulses.
// - rolling oven: a floating "!" sprite + a chevron cone pointing its drift.

// The factories receive THREE as a parameter; helpers below use the
// module-level alias set by each factory call.
let T = null;

function lambert(color, extra) {
  return new T.MeshLambertMaterial({ color, ...(extra || {}) });
}
function box(w, h, d, m) { return new T.Mesh(new T.BoxGeometry(w, h, d), m); }
function cyl(rt, rb, h, m, seg) {
  return new T.Mesh(new T.CylinderGeometry(rt, rb, h, seg || 6), m);
}

export function buildFarmer(THREE) {
  T = THREE;
  const g = new THREE.Group();
  const blue = lambert(0x2e5fa3), red = lambert(0xb03a2e), skin = lambert(0xe8b88a);
  const straw = lambert(0xe0c060);
  const legs = new THREE.Mesh(new THREE.BoxGeometry(0.85, 1.0, 0.5), blue);
  legs.position.y = 0.5;
  const torso = box(1.0, 0.9, 0.55, red);
  torso.position.y = 1.45;
  const overalls = box(0.9, 0.7, 0.6, blue);
  overalls.position.y = 1.15;
  const head = box(0.55, 0.55, 0.55, skin);
  head.position.y = 2.2;
  const hatTop = cyl(0.32, 0.32, 0.25, straw, 8);
  hatTop.position.y = 2.55;
  const brim = cyl(0.55, 0.55, 0.06, straw, 8);
  brim.position.y = 2.45;
  const armGeo = new THREE.BoxGeometry(0.22, 0.85, 0.22);
  const armL = new THREE.Mesh(armGeo, red);
  armL.position.set(-0.62, 1.5, 0);
  const armR = new THREE.Mesh(armGeo, red);
  armR.position.set(0.62, 1.5, 0);
  g.add(legs, torso, overalls, head, hatTop, brim, armL, armR);
  g.userData.tick = (t, dt, s) => {
    const ph = (s && s.runPhase) || t * 10;
    armL.rotation.x = Math.sin(ph) * 0.7;
    armR.rotation.x = -Math.sin(ph) * 0.7;
    legs.rotation.x = Math.sin(ph) * 0.25;
    g.position.y = Math.abs(Math.sin(ph)) * 0.08;
  };
  return g;
}

export function buildDog(THREE) {
  T = THREE;
  const g = new THREE.Group();
  const brown = lambert(0x7a4a21), dark = lambert(0x4a2c12);
  const body = box(1.5, 0.6, 0.55, brown);
  body.position.y = 0.75;
  const head = box(0.55, 0.5, 0.5, brown);
  head.position.set(0.9, 1.0, 0);
  const snout = box(0.35, 0.25, 0.3, dark);
  snout.position.set(1.25, 0.9, 0);
  const earGeo = new THREE.ConeGeometry(0.14, 0.35, 4);
  const earL = new THREE.Mesh(earGeo, dark);
  earL.position.set(0.8, 1.35, 0.18);
  const earR = new THREE.Mesh(earGeo, dark);
  earR.position.set(0.8, 1.35, -0.18);
  const tail = box(0.5, 0.12, 0.12, dark);
  tail.position.set(-0.9, 1.0, 0);
  tail.rotation.z = 0.5;
  const collar = box(0.12, 0.14, 0.58, lambert(0xc0392b));
  collar.position.set(0.62, 0.95, 0);
  g.add(body, head, snout, earL, earR, tail, collar);
  const legGeo = new THREE.BoxGeometry(0.16, 0.55, 0.16);
  const legs = [];
  for (const [x, z] of [[0.55, 0.18], [0.55, -0.18], [-0.55, 0.18], [-0.55, -0.18]]) {
    const leg = new THREE.Mesh(legGeo, dark);
    leg.position.set(x, 0.28, z);
    g.add(leg);
    legs.push(leg);
  }
  g.userData.tick = (t, dt, s) => {
    const ph = (s && s.runPhase) || t * 14;
    legs[0].rotation.x = Math.sin(ph) * 0.7;
    legs[3].rotation.x = Math.sin(ph) * 0.7;
    legs[1].rotation.x = -Math.sin(ph) * 0.7;
    legs[2].rotation.x = -Math.sin(ph) * 0.7;
    body.position.y = 0.75 + Math.abs(Math.sin(ph)) * 0.06;
  };
  return g;
}

export function buildOven(THREE, rolling) {
  T = THREE;
  const g = new THREE.Group();
  const iron = lambert(0x3a3f44);
  const door = box(0.9, 0.7, 0.1, lambert(0x22262a));
  door.position.set(0, 0.75, 0.46);
  const glowMat = new THREE.MeshBasicMaterial({ color: 0xff7b24 });
  const glow = box(0.6, 0.12, 0.06, glowMat);
  glow.position.set(0, 0.75, 0.52);
  const body = box(1.3, 1.3, 0.9, iron);
  body.position.y = 0.85;
  const chimney = cyl(0.12, 0.16, 0.7, lambert(0x22262a));
  chimney.position.set(0.35, 1.8, -0.1);
  g.add(body, door, glow, chimney);
  if (rolling) {
    const wheelGeo = new THREE.CylinderGeometry(0.34, 0.34, 0.16, 10);
    const wheelMat = lambert(0x1c1e20);
    const wheels = [];
    for (const [x, z] of [[-0.5, 0.5], [0.5, 0.5], [-0.5, -0.5], [0.5, -0.5]]) {
      const w = new THREE.Mesh(wheelGeo, wheelMat);
      w.rotation.x = Math.PI / 2;
      w.position.set(x, 0.34, z);
      g.add(w);
      wheels.push(w);
    }
    g.userData.tick = (t, dt, s) => {
      for (const w of wheels) w.rotation.z += dt * 9;
      glowMat.color.setHex(0xff7b24);
    };
  } else {
    // Static oven: heat glow pulses (telegraph).
    g.userData.tick = (t) => {
      const k = 0.55 + 0.45 * Math.sin(t * 4);
      glowMat.color.setHex(0xff7b24).multiplyScalar(0.6 + 0.6 * k);
    };
  }
  return g;
}

export function buildKnife(THREE) {
  T = THREE;
  const g = new THREE.Group();
  const line = cyl(0.02, 0.02, 2.2, lambert(0xdddddd), 4);
  line.position.y = 2.6;
  const bladeMat = new THREE.MeshLambertMaterial({ color: 0xc8ccd2, emissive: 0x000000 });
  const blade = box(0.16, 1.5, 0.5, bladeMat);
  blade.position.y = 0.85;
  const handle = box(0.2, 0.5, 0.3, lambert(0x4a2c12));
  handle.position.y = 1.85;
  g.add(line, blade, handle);
  // Glint: white emissive flash at 2 Hz once the knife is close (near).
  g.userData.tick = (t, dt, s) => {
    const near = s && s.near;
    const on = near && Math.sin(t * Math.PI * 4) > 0.6;
    bladeMat.emissive.setHex(on ? 0xffffff : 0x000000);
    g.rotation.z = Math.sin(t * 1.3) * 0.05;
  };
  return g;
}

export function buildFence(THREE) {
  T = THREE;
  const g = new THREE.Group();
  const wood = lambert(0x7a5230);
  for (const x of [-1.4, 1.4]) {
    const post = box(0.22, 1.3, 0.22, wood);
    post.position.set(x, 0.65, 0);
    g.add(post);
  }
  for (const y of [0.55, 1.0]) {
    const rail = box(3.0, 0.14, 0.12, wood);
    rail.position.set(0, y, 0);
    g.add(rail);
  }
  return g;
}

export function buildCorn(THREE) {
  T = THREE;
  const g = new THREE.Group();
  const cob = cyl(0.22, 0.22, 0.9, lambert(0xf1c40f), 8);
  cob.rotation.z = Math.PI / 2;
  cob.position.y = 1.0;
  const huskMat = lambert(0x4e9a3d);
  for (const s of [-1, 1]) {
    const husk = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.7, 4), huskMat);
    husk.rotation.z = s * 2.2;
    husk.position.set(s * 0.35, 0.85, 0);
    g.add(husk);
  }
  g.add(cob);
  g.userData.tick = (t) => { g.rotation.y = t * 1.2; g.position.y = Math.sin(t * 2.5) * 0.08; };
  return g;
}

export function buildFeatherPickup(THREE) {
  T = THREE;
  const g = new THREE.Group();
  const f = new THREE.Mesh(new THREE.ConeGeometry(0.3, 1.0, 4), lambert(0xffffff));
  f.rotation.x = Math.PI;
  f.position.y = 1.1;
  g.add(f);
  g.userData.tick = (t) => { g.rotation.y = t * 1.5; g.position.y = Math.sin(t * 2.0) * 0.12; };
  return g;
}

export function buildPie(THREE) {
  T = THREE;
  const g = new THREE.Group();
  const crust = cyl(0.55, 0.55, 0.22, lambert(0xd9a441), 10);
  crust.position.y = 1.0;
  const filling = cyl(0.45, 0.45, 0.08, lambert(0xc0392b), 10);
  filling.position.y = 1.12;
  g.add(crust, filling);
  g.userData.tick = (t) => { g.rotation.y = t * 1.0; g.position.y = Math.sin(t * 2.2) * 0.08; };
  return g;
}

// Rolling-oven telegraph: floating "!" + drift chevron, shown above the oven.
export function buildRollingWarn(THREE) {
  T = THREE;
  const g = new THREE.Group();
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ffdd33';
  ctx.font = 'bold 52px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('!', 32, 34);
  const tex = new THREE.CanvasTexture(canvas);
  const bang = new THREE.Mesh(
    new THREE.PlaneGeometry(1.1, 1.1),
    new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false })
  );
  bang.position.y = 2.6;
  const chev = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.7, 4), lambert(0xffdd33));
  chev.rotation.x = Math.PI / 2;
  chev.position.set(0, 2.0, 0.9);
  g.add(bang, chev);
  g.userData.tick = (t, dt, s) => {
    bang.lookAt(s && s.cameraPos ? s.cameraPos : new THREE.Vector3(0, 2, 12));
    bang.position.y = 2.6 + Math.sin(t * 5) * 0.12;
    chev.rotation.z = (s && s.driftDir === -1 ? Math.PI : 0);
  };
  return g;
}
