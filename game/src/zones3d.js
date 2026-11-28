// 3D arena dressing for Turkey Run v3: ground, sky, and the three zones.
// Farmyard (0-500m): warm tan grass, fences, hay. Barn (500-1000m): darker
// earth, red barn, hay bales. Forest Edge (1000-1500m): dark green, pines.
// Ground scrolls by recycling a set of strips/tufts by distance travelled,
// so speed reads while the turkey stays at z = 0. Zone colours crossfade
// over 600 ms, the same timing as v2. No shadows: flat warm lighting.

const ZONE_STYLE = [
  // v3.1 polish: the v3 palette was all one warm tan family (pale cream
  // sky, tan ground, tan fog), so the scene washed out and the white
  // clouds vanished against the sky. Each zone now gets a sky that
  // contrasts its ground: soft blue over the farmyard, golden afternoon
  // over the barn, pale green over the forest. Fog stays warm at the
  // horizon so the ground-to-sky blend still reads as autumn haze.
  { name: 'Farmyard', ground: 0xbf9a58, groundFar: 0xb89355, sky: 0x8ec8e8, fog: 0xe8d3a8, tree: 0x6f9e3e },
  { name: 'Barn', ground: 0xa87f4e, groundFar: 0x966f42, sky: 0xf2a35e, fog: 0xe8b878, tree: 0x5d8a34 },
  { name: 'Forest Edge', ground: 0x6f8f4f, groundFar: 0x5d7d42, sky: 0xa9c98b, fog: 0xaec98a, tree: 0x3f7031 },
];

export function buildZones(THREE, scene) {
  const lambert = (color) => new THREE.MeshLambertMaterial({ color });

  // Sky: big gradient dome is overkill; a solid background colour plus fog
  // and drifting cloud slabs gives the same read for far fewer draw calls.
  scene.background = new THREE.Color(ZONE_STYLE[0].sky);
  scene.fog = new THREE.Fog(ZONE_STYLE[0].fog, 30, 95);

  // Ground: one wide plane, colour crossfaded per zone. Unlit
  // MeshBasicMaterial: the ground covers most of the screen, and Lambert
  // lighting per fragment there is the biggest raster cost (in SwiftShader
  // it cost ~10x frame time). Flat colour + fog keeps the low-poly look.
  const groundMat = new THREE.MeshBasicMaterial({ color: ZONE_STYLE[0].ground });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(90, 130), groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.position.z = -45;
  scene.add(ground);

  // Centre lane strip: a slightly lighter dirt track the turkey runs on.
  const trackMat = new THREE.MeshBasicMaterial({ color: 0xd8b878 });
  const track = new THREE.Mesh(new THREE.PlaneGeometry(11.5, 130), trackMat);
  track.rotation.x = -Math.PI / 2;
  track.position.set(0, 0.02, -45);
  scene.add(track);

  // Scrolling ground detail: tufts + pebbles recycled by distance.
  // 32, down from 42 in v3: the hills and blob shadows added in v3.1
  // take the freed draw calls, and 32 tufts still cover the ground.
  const tuftGeo = new THREE.ConeGeometry(0.22, 0.55, 4);
  const tuftMat = lambert(0x8a9a3c);
  const tufts = [];
  for (let i = 0; i < 32; i++) {
    const tuft = new THREE.Mesh(tuftGeo, tuftMat);
    tuft.position.set((Math.random() - 0.5) * 70, 0.25, -Math.random() * 110);
    if (Math.abs(tuft.position.x) < 6.5) tuft.position.x += Math.sign(tuft.position.x || 1) * 8;
    tuft.rotation.y = Math.random() * Math.PI;
    tuft.userData.baseZ = tuft.position.z;
    scene.add(tuft);
    tufts.push(tuft);
  }

  // Side fences: posts recycled the same way, rails are long static boxes.
  const postGeo = new THREE.BoxGeometry(0.22, 1.1, 0.22);
  const postMat = lambert(0x7a5230);
  const posts = [];
  for (let i = 0; i < 26; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const post = new THREE.Mesh(postGeo, postMat);
    post.position.set(side * 7.2, 0.55, -Math.floor(i / 2) * 9 - 4);
    post.userData.baseZ = post.position.z;
    scene.add(post);
    posts.push(post);
  }
  const railGeo = new THREE.BoxGeometry(0.12, 0.12, 130);
  for (const side of [-1, 1]) {
    for (const y of [0.55, 0.95]) {
      const rail = new THREE.Mesh(railGeo, postMat);
      rail.position.set(side * 7.2, y, -45);
      scene.add(rail);
    }
  }

  // Trees: trunk + cone canopy, shared geometry, per-zone tint via material.
  const trunkGeo = new THREE.CylinderGeometry(0.22, 0.3, 1.4, 6);
  const trunkMat = lambert(0x6b4423);
  const canopyGeo = new THREE.ConeGeometry(1.5, 3.2, 7);
  const canopyMat = lambert(ZONE_STYLE[0].tree);
  const trees = [];
  for (let i = 0; i < 14; i++) {
    const tree = new THREE.Group();
    const trunk = new THREE.Mesh(trunkGeo, trunkMat);
    trunk.position.y = 0.7;
    const canopy = new THREE.Mesh(canopyGeo, canopyMat);
    canopy.position.y = 2.8;
    tree.add(trunk, canopy);
    const side = i % 2 === 0 ? -1 : 1;
    tree.position.set(side * (11 + Math.random() * 14), 0, -Math.random() * 110);
    tree.userData.baseZ = tree.position.z;
    // v3.1: bigger (0.8-1.7 -> 1.0-2.0) so the trees read as trees
    // instead of small cones lost against the horizon.
    tree.scale.setScalar(1.0 + Math.random() * 1.0);
    scene.add(tree);
    trees.push(tree);
  }

  // Distant hills: three wide flat cones on the horizon, one shared
  // geometry + material (+3 draw calls). Static — they are far enough
  // that scrolling would be invisible — and fog-tinted so they sit
  // behind the trees instead of competing with them.
  const hillGeo = new THREE.ConeGeometry(1, 1, 7);
  const hillMat = lambert(0x7d9b52);
  for (const [hx, hz, hs] of [[-26, -82, 26], [2, -92, 34], [28, -80, 24]]) {
    const hill = new THREE.Mesh(hillGeo, hillMat);
    hill.scale.set(hs, hs * 0.22, hs * 0.45);
    hill.position.set(hx, 0, hz);
    scene.add(hill);
  }

  // Barn (zone 1 dressing): red box + prism roof, parked at the side.
  const barn = new THREE.Group();
  const barnBody = new THREE.Mesh(new THREE.BoxGeometry(7, 4.5, 5), lambert(0xa83226));
  barnBody.position.y = 2.25;
  const roofGeo = new THREE.CylinderGeometry(2.6, 2.6, 5.2, 3, 1);
  const roof = new THREE.Mesh(roofGeo, lambert(0x5d3a1a));
  roof.rotation.z = Math.PI / 2;
  roof.rotation.y = Math.PI / 2;
  roof.scale.set(1, 1, 0.72);
  roof.position.y = 4.5;
  const door = new THREE.Mesh(new THREE.BoxGeometry(2.2, 2.8, 0.15), lambert(0x7a5230));
  door.position.set(0, 1.4, 2.55);
  barn.add(barnBody, roof, door);
  barn.position.set(-13, 0, -38);
  barn.visible = false;
  scene.add(barn);

  // Hay bales: squashed cylinders, Farmyard + Barn.
  const hayMat = lambert(0xd9b64a);
  const hayGeo = new THREE.CylinderGeometry(1.0, 1.0, 1.4, 8);
  const hays = [];
  for (let i = 0; i < 4; i++) {
    const hay = new THREE.Mesh(hayGeo, hayMat);
    hay.rotation.z = Math.PI / 2;
    hay.position.set(i % 2 === 0 ? -10.5 : 10.5, 1.0, -18 - i * 16);
    scene.add(hay);
    hays.push(hay);
  }

  // Clouds: unlit white, like the flight game (Lambert clouds came out
  // dark grey under the warm fog). Fog still tints them pale at distance.
  // v3.1: fog: false — fog was tinting them grey-beige against the new
  // blue sky; white clouds need to stay white to read.
  const cloudMat = new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false });
  const cloudGeo = new THREE.BoxGeometry(6, 1.2, 2.5);
  const clouds = [];
  for (let i = 0; i < 5; i++) {
    const cloud = new THREE.Group();
    const a = new THREE.Mesh(cloudGeo, cloudMat);
    const b = new THREE.Mesh(cloudGeo, cloudMat);
    b.scale.setScalar(0.6);
    b.position.set(2.5, 0.5, 0.4);
    cloud.add(a, b);
    // v3.1: lower (16-22 -> 12-17) and bigger (x1.3) so the clouds
    // actually read in the frame; against the new blue Farmyard sky
    // the white finally has something to stand out from.
    cloud.scale.setScalar(1.3);
    cloud.position.set((Math.random() - 0.5) * 70, 12 + Math.random() * 5, -30 - Math.random() * 60);
    scene.add(cloud);
    clouds.push(cloud);
  }

  let zone = 0;
  let blend = null; // {from, to, t, dur}
  const cur = { ground: new THREE.Color(ZONE_STYLE[0].ground), sky: new THREE.Color(ZONE_STYLE[0].sky), fog: new THREE.Color(ZONE_STYLE[0].fog), tree: new THREE.Color(ZONE_STYLE[0].tree) };
  const tmp = new THREE.Color();

  function applyColors() {
    groundMat.color.copy(cur.ground);
    scene.background.copy(cur.sky);
    scene.fog.color.copy(cur.fog);
    canopyMat.color.copy(cur.tree);
  }

  return {
    zoneName: () => ZONE_STYLE[zone].name,
    setZone(next, instant) {
      if (next === zone || next < 0 || next > 2) return;
      if (instant) {
        zone = next;
        cur.ground.set(ZONE_STYLE[next].ground);
        cur.sky.set(ZONE_STYLE[next].sky);
        cur.fog.set(ZONE_STYLE[next].fog);
        cur.tree.set(ZONE_STYLE[next].tree);
        blend = null;
      } else {
        blend = { from: zone, to: next, t: 0, dur: 0.6 };
        zone = next;
      }
      barn.visible = next === 1;
      hays.forEach((h, i) => { h.visible = next !== 2 || i < 2; });
    },
    update(dt, t, distancePx, reducedMotion) {
      // Zone crossfade over 600 ms.
      if (blend) {
        blend.t += dt;
        const k = Math.min(1, blend.t / blend.dur);
        const a = ZONE_STYLE[blend.from], b = ZONE_STYLE[blend.to];
        cur.ground.set(a.ground).lerp(tmp.set(b.ground), k);
        cur.sky.set(a.sky).lerp(tmp.set(b.sky), k);
        cur.fog.set(a.fog).lerp(tmp.set(b.fog), k);
        cur.tree.set(a.tree).lerp(tmp.set(b.tree), k);
        applyColors();
        if (k >= 1) blend = null;
      }
      // Recycle scrolling detail by distance travelled (world units).
      // Each item keeps its base z; its live z is base + scroll, wrapped
      // into the visible span, so the pattern never drifts or jumps.
      const scroll = distancePx * 0.045;
      const span = 110;
      const wrap = (z, s) => -((((-z) % s) + s) % s);
      for (const tuft of tufts) tuft.position.z = wrap(tuft.userData.baseZ + scroll, span);
      for (const post of posts) post.position.z = wrap(post.userData.baseZ + scroll, 117);
      for (const tree of trees) tree.position.z = wrap(tree.userData.baseZ + scroll, span);
      if (!reducedMotion) {
        for (const cloud of clouds) {
          cloud.position.x += dt * 0.4;
          if (cloud.position.x > 45) cloud.position.x = -45;
        }
      }
    },
  };
}
