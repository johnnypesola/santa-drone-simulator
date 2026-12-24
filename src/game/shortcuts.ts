import { soundEffects } from '../audio/soundEffects';
import { CITIES, NORTH_POLE } from '../world/cities';
import { HELIPADS } from '../world/placement';
import { groundHeight } from '../world/terrain';
import type { Destination } from '../ui/SecretMenu';
import type { Game } from './Game';

const NOTHING_LEFT = {
  sauna: 'You have used up every sauna',
  hole: 'You have used up every ice hole',
  fishing: 'You have emptied every fishing hole',
  range: 'The elves have no presents left to throw',
};

/** What the secret menu does. Works from anywhere, also from the title and the endings. */
export function skipTo(game: Game, destination: Destination) {
  const { state, visits } = game;
  game.startFlying();
  game.pause(false);
  if (state.mode === 'stop') {
    visits.giveUp();
  }
  if (!state.flying) {
    game.begin();
  }
  switch (destination) {
    case 'dead':
      return skipToCrash(game);
    case 'won':
      return skipToHappyEnding(game);
    case 'home':
      return skipToTripHome(game);
    case 'storm':
    case 'twister':
      return skipToWeather(game, destination);
    case 'cave':
    case 'bridge':
      return skipToPassage(game, destination);
    case 'sky':
      return skipToSkyscraper(game);
    default:
      return skipToMinigame(game, destination);
  }
}

function skipToCrash(game: Game) {
  const { state, sleigh, epilogue } = game;
  state.lastHit ||= 'Hit by a missile from a submarine';
  state.pos.y = groundHeight(state.pos.x, state.pos.z);
  sleigh.place();
  soundEffects.crash();
  game.finish(false);
  epilogue.hurry(3.6);
}

function deliverEverything({ state, deliveries }: Game) {
  for (const chimney of state.chimneys) {
    chimney.done = true;
  }
  deliveries.clearThrown();
  deliveries.markChimneys();
}

function skipToHappyEnding(game: Game) {
  deliverEverything(game);
  game.goTo(NORTH_POLE.x, NORTH_POLE.z + 60);
  game.flight.land();
  game.finish(true);
  game.epilogue.hurry(2);
}

function skipToTripHome(game: Game) {
  const { state, surroundings, messages } = game;
  deliverEverything(game);
  state.magic = 100;
  surroundings.goHome();
  surroundings.planLeg();
  messages.say('All presents delivered. Now get home alive');
}

function skipToWeather({ state, surroundings, chaseCamera }: Game, kind: 'storm' | 'twister') {
  const { weather } = surroundings;
  const { pos, goal } = state;
  const angle = Math.atan2(-(goal.z - pos.z), goal.x - pos.x);
  const x = pos.x + Math.cos(angle) * 420;
  const z = pos.z - Math.sin(angle) * 420;
  weather.storms = [];
  weather.twisters = [];
  if (kind === 'storm') {
    weather.storms.push({ x, z, r: 260, side: 1, a: -angle, d: 0, told: false });
  } else {
    const across = { nx: Math.sin(angle), nz: Math.cos(angle) };
    weather.twisters.push({ cx: x, cz: z, x, y: 0, z, ...across, b: 0, t: 0, d: 0, told: false });
  }
  state.yaw = angle;
  chaseCamera.snapBehind();
}

function skipToPassage(game: Game, kind: 'cave' | 'bridge') {
  const { state, surroundings, sleigh, chaseCamera, messages } = game;
  const { passages, course, weather } = surroundings;
  const { pos } = state;
  const find = () => passages.all.find((passage) => passage.type === kind && !passage.used);
  if (!find()) {
    // none on this leg, so look on the way to the big cities as well
    passages.reset();
    course.plan = course.plan.filter(({ type }) => type !== 'cave' && type !== 'bridge');
    for (const target of [state.goal, ...CITIES.filter((city) => city.r > 90)]) {
      passages.leg(pos, target, surroundings.occupied(), kind);
      if (find()) {
        break;
      }
    }
  }
  const passage = find();
  if (!passage) {
    messages.say('Nothing like that around here');
    return;
  }
  const gate = passages.gate(passage, kind === 'cave' ? 300 : 230);
  weather.storms = [];
  game.goTo(gate.x, gate.z, { keepPlan: true });
  pos.y = Math.max(groundHeight(pos.x, pos.z) + 14, gate.y);
  state.yaw = gate.yaw;
  sleigh.place();
  chaseCamera.snap();
}

/** To the tallest helipad of the nearest city that has any. */
function skipToSkyscraper(game: Game) {
  const { state, sleigh, chaseCamera } = game;
  const nearest = HELIPADS.reduce((a, b) => (state.distanceTo(b) < state.distanceTo(a) ? b : a));
  const tallest = HELIPADS.filter(({ city }) => city === nearest.city).reduce((a, b) =>
    b.top > a.top ? b : a,
  );
  game.goTo(tallest.x - 170, tallest.z);
  state.pos.y = tallest.top + 14;
  state.yaw = 0;
  sleigh.place();
  chaseCamera.snap();
}

function skipToMinigame(game: Game, name: keyof typeof NOTHING_LEFT) {
  const { visits, messages } = game;
  const minigame = visits.byName[name];
  const spot = minigame.spots.find(({ used }) => !used);
  if (!spot) {
    messages.say(NOTHING_LEFT[name]);
    return;
  }
  game.goTo(spot.x, spot.z);
  visits.enter(minigame, spot);
}
