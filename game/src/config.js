// Turkey Run tuning: every number the game balances on lives here.
export const VIEW_W = 1280;
export const VIEW_H = 800;
export const TURKEY_X = 250;
export const LANE_Y = [548, 636, 724];
export const LANE_SCALE = [0.86, 1.0, 1.14];
export const GROUND_TOP = 500;
export const ESCAPE_METERS = 1500;
export const START_LIVES = 3;
export const START_STAMINA = 100;

export const ZONES = [
  { name: 'Farmyard', from: 0, to: 500, speed: 265, sky: '#f7b267', ground: '#c98a3d', accent: '#8a5a2b' },
  { name: 'Barn', from: 500, to: 1000, speed: 315, sky: '#e8873a', ground: '#a8662a', accent: '#6e3f1c' },
  { name: 'Forest Edge', from: 1000, to: 1500, speed: 365, sky: '#d95f2b', ground: '#7d5a26', accent: '#4a2f14' },
];

export const GOALS = [
  { id: 'escape500', label: 'Escape 500m', target: 500 },
  { id: 'dodge10', label: 'Dodge 10 knives', target: 10 },
  { id: 'corn8', label: 'Collect 8 corn', target: 8 },
];

export const SPAWN_EVERY = [1.05, 0.88, 0.74];
export const FARMER_START_GAP = 150;
export const FARMER_CATCH_GAP = 6;
export const SPRINT_MULT = 1.6;
export const STAMINA_DRAIN = 34;
export const STAMINA_REGEN = 16;
export const JUMP_VELOCITY = 760;
export const GRAVITY = 2350;
export const SLIDE_TIME = 0.62;
export const HIT_INVULN = 1.4;

export function zoneFor(distance) {
  if (distance >= 1000) return 2;
  if (distance >= 500) return 1;
  return 0;
}

export function zoneName(distance) {
  return ZONES[zoneFor(distance)].name;
}
