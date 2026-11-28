// Shots: deterministic staged scenes for screenshots, driven by ?scene= or ?shot=.
import { ZONES, LANE_Y, LANE_SCALE } from './config.js';

export function sceneFromUrl() {
  const q = new URLSearchParams(window.location.search);
  return q.get('scene') || q.get('shot') || '';
}

export function stageScene(game, name) {
  const w = game.world;
  if (name === 'title' || name === 'start') {
    game.phase = 'title';
    game.time = 0.4;
    w.farmerGap = 240;
    return;
  }
  if (name === 'run' || name === 'play') {
    game.phase = 'run';
    game.time = 3.2;
    w.distance = 212;
    w.zone = 0;
    w.farmerGap = 70;
    game.score = 2840;
    game.combo = 4;
    game.corn = 5;
    game.knivesDodged = 6;
    game.stamina = 62;
    game.lives = 3;
    game.turkey.lane = 1;
    game.turkey.laneY = LANE_Y[1];
    game.turkey.laneScale = LANE_SCALE[1];
    game.turkey.jumpY = 0;
    w.obstacles = [
      { kind: 'oven', x: 620, lane: 1, w: 84, h: 78, passed: false, bob: 1 },
      { kind: 'knife', x: 830, lane: 1, w: 70, h: 110, passed: false, bob: 2 },
      { kind: 'fence', x: 1010, lane: 2, w: 76, h: 64, passed: false, bob: 0 },
      { kind: 'oven', x: 1150, lane: 0, w: 84, h: 78, passed: false, bob: 3 },
    ];
    w.pickups = [
      { kind: 'corn', x: 520, lane: 1, taken: false, bob: 1 },
      { kind: 'corn', x: 740, lane: 0, taken: false, bob: 2 },
      { kind: 'pie', x: 950, lane: 1, taken: false, bob: 0 },
    ];
    game.banner = { text: 'GOBBLE DASH! x4', sub: 'CLOSE CALL! The farmer is right behind you', color: '#ffd23f', time: 99 };
    return;
  }
  if (name === 'run2' || name === 'barn' || name === 'mission') {
    game.phase = 'run';
    game.time = 6.8;
    w.distance = 742;
    w.zone = 1;
    w.farmerGap = 88;
    game.score = 9210;
    game.combo = 7;
    game.corn = 8;
    game.knivesDodged = 11;
    game.stamina = 88;
    game.lives = 2;
    game.shield = true;
    game.turkey.lane = 0;
    game.turkey.laneY = LANE_Y[0];
    game.turkey.laneScale = LANE_SCALE[0];
    game.turkey.jumpY = 34;
    w.obstacles = [
      { kind: 'knife', x: 560, lane: 0, w: 70, h: 110, passed: false, bob: 1 },
      { kind: 'oven', x: 780, lane: 2, w: 84, h: 78, passed: false, bob: 2 },
      { kind: 'fence', x: 980, lane: 0, w: 76, h: 64, passed: false, bob: 0 },
    ];
    w.rollingOven = { x: 1120, lane: 1, vx: 120, dir: 1, w: 86, h: 74 };
    w.dog = { x: 680, lane: 1, w: 92, h: 58, passed: false };
    w.pickups = [
      { kind: 'feather', x: 500, lane: 0, taken: false, bob: 1 },
      { kind: 'corn', x: 880, lane: 1, taken: false, bob: 2 },
    ];
    game.banner = { text: 'ZONE 2: THE BARN!', sub: 'The guard dog is loose and the oven is rolling', color: '#ffd23f', time: 99 };
    return;
  }
  if (name === 'end' || name === 'escaped' || name === 'win') {
    game.phase = 'end';
    game.ending = 'escaped';
    game.time = 2.0;
    w.distance = 1500;
    w.zone = 2;
    w.farmerGap = 260;
    game.score = 18460;
    game.combo = 9;
    game.corn = 12;
    game.knivesDodged = 14;
    // v3.2: staged end screen shows the new-best badge and the best line,
    // same numbers as the staged run (18460 beats any stored best here).
    game.bestScore = 18460;
    game.isNewBest = true;
    game.lives = 2;
    game.stamina = 41;
    w.obstacles = [];
    w.pickups = [];
    w.dog = null;
    w.rollingOven = null;
    return;
  }
  if (name === 'caught') {
    game.phase = 'end';
    game.ending = 'caught';
    game.time = 2.0;
    w.distance = 633;
    w.zone = 1;
    game.score = 7120;
    game.lives = 0;
    return;
  }
}

export function zoneSky(zone) {
  return ZONES[zone].sky;
}
