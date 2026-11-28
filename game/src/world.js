// World: spawning, zones, the chasing farmer, the guard dog and pickups.
import { ZONES, SPAWN_EVERY, LANE_Y, TURKEY_X, SPRINT_MULT, zoneFor } from './config.js';
import { pick, range, chance } from './random.js';

export function createWorld(rand) {
  const world = {
    distance: 0,
    speed: ZONES[0].speed,
    zone: 0,
    zoneBlend: 1,
    prevZone: 0,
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

  // Same-lane fairness: a new threat must arrive at least ~0.9 s after the
  // previous threat in its lane (a jump cycle is 0.09 s crouch + 0.647 s air),
  // otherwise two threats land inside one jump and the pair is unpassable.
  // The killer case is cross-pattern: pattern N's second obstacle sits
  // 260-340 px ahead, so when pattern N+1 spawns the two can sit ~60 px
  // apart in one lane. Blocked lanes fall through to another lane, or the
  // pattern is skipped when all three lanes are blocked.
  function laneBlocked(lane, xNew, minGap) {
    const lo = xNew - minGap;
    const hi = xNew + minGap;
    if (world.obstacles.some((o) => o.lane === lane && o.x >= lo && o.x <= hi)) return true;
    if (world.dog && world.dog.lane === lane && world.dog.x >= lo && world.dog.x <= hi) return true;
    if (world.rollingOven) {
      const roLane = Math.max(0, Math.min(2, Math.round(world.rollingOven.lane)));
      if (roLane === lane && world.rollingOven.x >= lo && world.rollingOven.x <= hi) return true;
    }
    return false;
  }

  // v3: gaps are measured in TIME at the fastest speed the player can
  // reach (zone cruise speed x sprint multiplier), not at the speed at
  // spawn time. v2 measured at cruise speed, so a player who started
  // sprinting after a pair spawned compressed the time gap to ~0.56 s and
  // could no longer double-jump it. Same-lane threats stay >= 0.9 s apart
  // and pair gaps stay >= ~0.55 s apart even at full sprint.
  function maxSpeed() {
    return ZONES[world.zone].speed * SPRINT_MULT;
  }

  // True when a threat arriving at tNew (seconds from now) in this lane is
  // at least 0.9 s away from every live threat in the lane, except jump-kind
  // threats arriving within 0.15 s, which a single jump clears.
  function arrivalSafe(lane, tNew) {
    const sp = maxSpeed();
    for (const o of world.obstacles) {
      if (o.lane !== lane) continue;
      const gap = Math.abs((o.x - TURKEY_X) / sp - tNew);
      if (o.kind === 'knife' ? gap < 0.9 : (gap > 0.15 && gap < 0.9)) return false;
    }
    return true;
  }

  function pickFairLane(lanes, xNew, minGap) {
    const shuffled = lanes.slice().sort(() => rand() - 0.5);
    for (const l of shuffled) if (!laneBlocked(l, xNew, minGap)) return l;
    return -1;
  }

  function spawnPattern() {
    const z = world.zone;
    const kinds = ['oven', 'knife', 'fence', 'oven', 'knife'];
    if (z >= 1) kinds.push('oven', 'fence', 'knife');
    if (z >= 2) kinds.push('oven', 'knife', 'fence', 'rolling');
    const kind = pick(rand, kinds);
    const minGap = maxSpeed() * 0.9;
    const x = 1380;
    if (kind === 'rolling') {
      const tRo = 1130 / (maxSpeed() + 120);
      const lanes = [0, 1, 2].sort(() => rand() - 0.5);
      let roLane = -1;
      for (const l of lanes) {
        if (threatInWindow(l)) continue;
        if (laneBlocked(l, x, minGap)) continue;
        if (!arrivalSafe(l, tRo)) continue;
        if (world.dog && world.dog.lane === l) {
          const gap = Math.abs((world.dog.x - TURKEY_X) / (maxSpeed() + 150) - tRo);
          if (gap > 0.15 && gap < 0.9) continue;
        }
        roLane = l;
        break;
      }
      if (roLane < 0) return;
      world.rollingOven = { x, lane: roLane, vx: 120, dir: 1, w: 86, h: 74, warned: false };
      return;
    }
    const lane = pickFairLane([0, 1, 2], x, minGap);
    if (lane < 0) return;
    const size = { oven: [84, 78], knife: [70, 110], fence: [76, 64] }[kind];
    world.obstacles.push({ kind, x, lane, w: size[0], h: size[1], passed: false, bob: rand() * 6, warned: false });
    if (chance(rand, 0.45)) {
      const other = (lane + 1 + Math.floor(rand() * 2)) % 3;
      const kind2 = pick(rand, ['oven', 'knife', 'fence']);
      const size2 = { oven: [84, 78], knife: [70, 110], fence: [76, 64] }[kind2];
      // Pair gap in time at sprint speed: at least ~0.55 s even sprinting,
      // and never below the v2 pixel floors (300 with a knife, else 260).
      const minGap2 = Math.max((kind === 'knife' || kind2 === 'knife') ? 300 : 260, 0.55 * maxSpeed());
      const x2 = x + range(rand, minGap2, minGap2 + 80);
      let lane2 = -1;
      if (!laneBlocked(other, x2, minGap)) lane2 = other;
      else {
        const third = 3 - lane - other;
        if (!laneBlocked(third, x2, minGap)) lane2 = third;
      }
      if (lane2 >= 0) {
        world.obstacles.push({ kind: kind2, x: x2, lane: lane2, w: size2[0], h: size2[1], passed: false, bob: rand() * 6, warned: false });
      }
    }
    if (chance(rand, 0.5)) {
      const pickupX = x + range(rand, 40, 260);
      const freeLanes = [0, 1, 2].filter((pl) => !world.obstacles.some((o) => o.lane === pl && Math.abs(o.x - pickupX) < 200));
      if (freeLanes.length > 0) {
        const pl = freeLanes[Math.floor(rand() * freeLanes.length)];
        const pkind = pick(rand, ['corn', 'corn', 'corn', 'feather', 'pie']);
        world.pickups.push({ kind: pkind, x: pickupX, lane: pl, taken: false, bob: rand() * 6 });
      }
    }
  }

  // True when a live threat already occupies this lane inside the window
  // the turkey is about to cross, so a new threat must not spawn there.
  function threatInWindow(lane) {
    const lo = TURKEY_X - 100;
    const hi = TURKEY_X + 420;
    if (world.obstacles.some((o) => o.lane === lane && o.x >= lo && o.x <= hi)) return true;
    if (world.dog && world.dog.lane === lane && world.dog.x >= lo && world.dog.x <= hi) return true;
    if (world.rollingOven) {
      const roLane = Math.max(0, Math.min(2, Math.round(world.rollingOven.lane)));
      if (roLane === lane && world.rollingOven.x >= lo && world.rollingOven.x <= hi) return true;
    }
    return false;
  }

  function update(dt, sprinting) {
    const z = zoneFor(world.distance);
    if (z !== world.zone) {
      world.prevZone = world.zone;
      world.zone = z;
      world.zoneBlend = 0;
      world.dogTimer = 6;
    }
    if (world.zoneBlend < 1) world.zoneBlend = Math.min(1, world.zoneBlend + dt / 0.6);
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
      const tDog = 1130 / (maxSpeed() + 150);
      const lanes = [0, 1, 2].sort(() => rand() - 0.5);
      let dogLane = -1;
      for (const l of lanes) {
        if (threatInWindow(l)) continue;
        if (!arrivalSafe(l, tDog)) continue;
        if (world.rollingOven) {
          const roLane = Math.max(0, Math.min(2, Math.round(world.rollingOven.lane)));
          if (roLane === l) {
            const gap = Math.abs((world.rollingOven.x - TURKEY_X) / (maxSpeed() + 120) - tDog);
            if (gap > 0.15 && gap < 0.9) continue;
          }
        }
        dogLane = l;
        break;
      }
      if (dogLane < 0) {
        world.dogTimer = 1.5;
      } else {
        world.dog = { x: 1380, lane: dogLane, w: 92, h: 58, passed: false };
        world.dogTimer = range(rand, 11, 16);
      }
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
    world.zoneBlend = 1;
    world.prevZone = 0;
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
