// World: spawning, zones, the chasing farmer, the guard dog and pickups.
import { ZONES, SPAWN_EVERY, LANE_Y, zoneFor } from './config.js';
import { pick, range, chance } from './random.js';

export function createWorld(rand) {
  const world = {
    distance: 0,
    speed: ZONES[0].speed,
    zone: 0,
    spawnTimer: 0.6,
    obstacles: [],
    pickups: [],
    farmerGap: 150,
    farmerCatch: 0,
    dogTimer: 9,
    dog: null,
    rollingOven: null,
    scroll: 0,
  };

  function spawnPattern() {
    const z = world.zone;
    const kinds = ['oven', 'knife', 'fence', 'oven', 'knife'];
    if (z >= 1) kinds.push('oven', 'fence', 'knife');
    if (z >= 2) kinds.push('oven', 'knife', 'fence', 'rolling');
    const kind = pick(rand, kinds);
    const lane = Math.floor(rand() * 3);
    const x = 1380;
    if (kind === 'rolling') {
      world.rollingOven = { x, lane, vx: 120, dir: 1, w: 86, h: 74 };
      return;
    }
    const size = { oven: [84, 78], knife: [70, 110], fence: [76, 64] }[kind];
    world.obstacles.push({ kind, x, lane, w: size[0], h: size[1], passed: false, bob: rand() * 6 });
    if (chance(rand, 0.45)) {
      const other = (lane + 1 + Math.floor(rand() * 2)) % 3;
      const kind2 = pick(rand, ['oven', 'knife', 'fence']);
      const size2 = { oven: [84, 78], knife: [70, 110], fence: [76, 64] }[kind2];
      world.obstacles.push({ kind: kind2, x: x + range(rand, 120, 220), lane: other, w: size2[0], h: size2[1], passed: false, bob: rand() * 6 });
    }
    if (chance(rand, 0.5)) {
      const pl = Math.floor(rand() * 3);
      const pkind = pick(rand, ['corn', 'corn', 'corn', 'feather', 'pie']);
      world.pickups.push({ kind: pkind, x: x + range(rand, 40, 260), lane: pl, taken: false, bob: rand() * 6 });
    }
  }

  function update(dt, sprinting) {
    const z = zoneFor(world.distance);
    if (z !== world.zone) {
      world.zone = z;
      world.dogTimer = 6;
    }
    world.speed = ZONES[z].speed * (sprinting ? 1.6 : 1);
    world.distance += (world.speed * dt) / 26;
    world.scroll += world.speed * dt;
    world.spawnTimer -= dt;
    if (world.spawnTimer <= 0) {
      spawnPattern();
      world.spawnTimer = SPAWN_EVERY[z] * range(rand, 0.85, 1.2);
    }
    for (const o of world.obstacles) o.x -= world.speed * dt;
    for (const p of world.pickups) p.x -= world.speed * dt;
    world.obstacles = world.obstacles.filter((o) => o.x > -160);
    world.pickups = world.pickups.filter((p) => p.x > -80);
    if (world.rollingOven) {
      const ro = world.rollingOven;
      ro.x -= (world.speed + ro.vx) * dt;
      ro.lane += ro.dir * dt * 0.9;
      if (ro.lane > 2.4) { ro.lane = 2.4; ro.dir = -1; }
      if (ro.lane < -0.4) { ro.lane = -0.4; ro.dir = 1; }
      if (ro.x < -160) world.rollingOven = null;
    }
    world.dogTimer -= dt;
    if (world.dogTimer <= 0 && !world.dog) {
      world.dog = { x: 1380, lane: Math.floor(rand() * 3), w: 92, h: 58, passed: false };
      world.dogTimer = range(rand, 11, 16);
    }
    if (world.dog) {
      world.dog.x -= (world.speed + 150) * dt;
      if (world.dog.x < -160) world.dog = null;
    }
    const target = sprinting ? 2.2 : 0.3;
    world.farmerGap += (world.speed * target - world.speed * 0.42) * dt * 0.06;
    world.farmerGap = Math.max(4, Math.min(260, world.farmerGap));
  }

  function farmerHit() {
    world.farmerGap = Math.max(10, world.farmerGap - 52);
  }

  function reset() {
    world.distance = 0;
    world.speed = ZONES[0].speed;
    world.zone = 0;
    world.spawnTimer = 0.6;
    world.obstacles = [];
    world.pickups = [];
    world.farmerGap = 150;
    world.dogTimer = 9;
    world.dog = null;
    world.rollingOven = null;
    world.scroll = 0;
  }

  return { world, update, reset, farmerHit, laneY: (lane) => LANE_Y[lane] };
}
