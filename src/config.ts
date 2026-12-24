/** From and to: the game picks a number in between. */
export type Range = readonly [from: number, to: number];

/** For what is harder on the trip home than on the way out. */
const bothWays = (wayOut: Range, tripHome: Range): readonly Range[] => [wayOut, tripHome];

export const HAZARDS = {
  // [on the way out, on the trip home]
  geeseEvery: bothWays([15, 25], [7, 12]),
  flock: [7, 11],
  witchFirst: [60, 130],
  witchEvery: [110, 200],
  witchHome: [15, 40],
  witches: [2, 3], // witches: how many may have turned up in the whole game by the end of each part
  swoops: [2, 2],
  swoopSpeed: [60, 68],
  strikeEvery: bothWays([1.8, 3.2], [1, 1.9]),
  storms: 10,
} as const;

export const AURORA = {
  half: 95,
  tall: 50,
  base: 66,
  wide: 15,
  rate: 11,
  hold: 36,
  gap: [1500, 2300],
} as const; // hold: how much magic one curtain has to give

export const STORM_FRONT = { half: 430, deep: 105, gap: 26 } as const;

export const POWER_LINE = { half: 450, step: 90, low: 25, high: 33 } as const;

export const MAST_HEIGHT = 150;

export const FISHING = {
  goal: 6,
  wait: [0.8, 2],
  bite: 2,
  junk: 0.25,
  reel: 36,
  up: [18, 85],
  junkUp: 8,
  ease: 140,
  surge: [0.45, 0.65],
  calm: [1.3, 2],
  back: 0,
} as const;

// Numbers worth playing with
export const TUNE = {
  presents: 6,
  startMagic: 70,
  turboCost: 7,
  repairCost: 28,
  missCost: 5,
  giftMagic: 100 / 3,
  refill: 18,
  bleed: 0.0022,
  catchRadius: 10,
  wind: 8,
  windHome: 12,
  cruise: 34,
  turbo: 82,
  turn: 1.15,
  climb: 0.62,
  ceiling: 130,
  pixels: 270,
} as const;

// overall flying speed, chosen by the player; missiles, jets, witches and the UFO keep up with it
export const PACE = { min: 0.7, max: 3, step: 0.1, hold: 0.9 } as const;

export const ICE_HOLE = {
  rounds: 3,
  beat: [2.3, 2, 1.75],
  after: 0.35,
  perfect: 0.15,
  good: 0.34,
  nerve: [22, 15],
  calm: [6, 3],
  miss: 13,
  toast: 35,
  turbo: 20,
} as const;

export const MILITARY = {
  // pairs are [way out, trip home]
  high: 48,
  low: 22, // above `high` radar sees you, below `low` you are hidden
  climbRate: [0.05, 0.075],
  beamRate: [0.22, 0.3],
  calmDown: 0.03,
  gift: 0.3,
  homeStart: 0.9,
  jets: [1, 2],
  passes: [2, 2],
  jetRest: [45, 26],
  jetSpeed: 105,
  jetLock: 2.3,
  samReach: 320,
  samLock: [2.8, 2.1],
  samReload: [8, 5.5],
  samGap: [900, 620],
  drones: [2, 3],
  droneFirst: 48,
  droneEvery: bothWays([55, 85], [24, 36]),
  droneSpeed: 46,
  droneTurn: [0.06, 0.22],
  subs: [1, 2],
  subReach: 250,
  sats: [1, 2],
  satReach: 95,
  missile: { speed: 86, turn: 0.95, life: 7, blind: 1 },
  dmgMissile: 0.32,
  dmgDrone: 0.34,
} as const;

export const ODDITIES = {
  // pairs are [way out, trip home]
  balloonGap: bothWays([620, 900], [430, 650]),
  bunch: bothWays([1, 3], [2, 4]),
  height: [30, 58],
  burnEvery: [3, 6.5],
  burn: 1.1,
  dmgBalloon: 0.18,
  ufos: [1, 2],
  ufoFirst: [110, 190],
  ufoHome: [35, 70],
  ufoTime: 20,
  ufoSpeed: 47,
  ufoPull: 1.1,
  beam: 13,
  lift: 13,
  drain: 4,
  recharge: 3.5,
  alert: 0.07, // ufos: how many may have come in the whole game by the end of each part
} as const;

export const CAVE = {
  half: 115,
  wide: 15,
  tall: 24,
  mouth: 7,
  bend: 22,
  hill: 80,
  foot: 88,
  magic: 20,
  dmg: 0.13,
} as const;

export const BRIDGE = { over: 27, wide: 5.5, tower: 46, magic: 10, dmg: 0.2, reach: 260 } as const;

export const SAUNA = {
  goal: 666,
  start: 80,
  zone: 0.2,
  best: 74,
  fine: 50,
  near: 16,
  miss: -14,
  cool: [2, 0.008],
  period: [1.9, 1.05],
  rest: 0.75,
  blessed: 20,
  reach: 30,
} as const;

export const SHOOTING = {
  goal: 10,
  reload: 0.75,
  spread: 0.085,
  gravity: 8,
  up: [11, 13.8],
  gap: 0.55,
  quiet: 30,
} as const;

export const TRAFFIC = {
  first: 22,
  every: bothWays([34, 55], [20, 32]),
  speed: 50,
  half: 34,
  span: 32,
  dmg: 0.38,
} as const;

export const WEATHER = {
  // pairs are [way out, trip home]
  chance: [0.55, 1],
  r: [190, 300],
  edge: 95,
  far: 88,
  wind: [17, 21],
  gust: 7,
  yaw: 0.009,
  drift: 3,
  twisters: [0.4, 2],
  pull: 170,
  suck: [21, 25],
  swirl: 15,
  core: 13,
  hold: 1.7,
  damage: [0.16, 0.24],
  walk: 8,
  rest: 7,
} as const;
