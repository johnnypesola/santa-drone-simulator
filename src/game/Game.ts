// The first four draw textures from the same row of random numbers, so their order decides how the game looks.
import '../models/train';
import '../graphics/trees';
import '../graphics/snow';
import { createSky } from '../graphics/sky';
import { TUNE } from '../config';
import { freezeAudio, playMusic, startAudio } from '../audio/audioEngine';
import { soundEffects } from '../audio/soundEffects';
import { byId } from '../core/dom';
import { clamp } from '../core/math';
import { reducedMotion } from '../core/motion';
import { pickRandom, randomBetween } from '../core/random';
import { Particles } from '../graphics/Particles';
import { Viewport } from '../graphics/Viewport';
import { Controls } from '../input/Controls';
import { bindPlayerInput } from '../input/bindPlayerInput';
import { Fishing } from '../minigames/Fishing';
import { IceHole } from '../minigames/IceHole';
import { Sauna } from '../minigames/Sauna';
import { ShootingRange } from '../minigames/ShootingRange';
import { RadioChatter } from '../radio/RadioChatter';
import { BigMap } from '../ui/BigMap';
import { Hud } from '../ui/Hud';
import { Messages } from '../ui/Messages';
import { ScreenMood } from '../ui/ScreenMood';
import { SecretMenu } from '../ui/SecretMenu';
import { showRadioLine } from '../ui/radioLine';
import { World } from '../world/World';
import { pickChimneys } from '../world/chimneys';
import { NORTH_POLE } from '../world/cities';
import { fromLatLon, latitudeOf } from '../world/geo';
import { groundHeight } from '../world/terrain';
import { ChaseCamera } from './ChaseCamera';
import { Collisions } from './Collisions';
import { Deliveries } from './Deliveries';
import { Epilogue } from './Epilogue';
import { Flight } from './Flight';
import { GameState } from './GameState';
import { Injuries } from './Injuries';
import { Magic } from './Magic';
import { type MinigameSet, MinigameVisits } from './MinigameVisits';
import { Sleigh } from './Sleigh';
import { Surroundings } from './Surroundings';
import { Throttle } from './Throttle';
import { Wind } from './Wind';
import { letItSnow, smokeFromCabins } from './ambience';
import { skipTo } from './shortcuts';
import type { Mood } from '../audio/Band';
import type { GameContext } from './GameContext';
import type * as THREE from 'three';

/** Just north of Rovaniemi. */
const START = fromLatLon(66.62, 25.75);
/** The longest step that the game takes at once, in metres and in seconds. */
const LONGEST_MOVE = 2.2;
const LONGEST_FRAME = 0.05;

/** Builds all parts of the game and connects them, and decides what happens in each frame. */
export class Game {
  readonly state = new GameState();
  readonly messages = new Messages();
  readonly throttle = new Throttle(this.state, this.messages);

  // The order matters from here on: the parts share one row of random numbers.
  readonly viewport = new Viewport();
  private readonly scene = this.viewport.scene;
  private readonly sky = createSky(this.scene, 35, 310);
  readonly world = new World(this.scene);
  readonly puffs = new Particles(this.scene);
  readonly sleigh = new Sleigh(this.scene, this.state, this.puffs);
  readonly wind = new Wind(this.scene, this.state);
  readonly injuries = new Injuries(this.state, this.sleigh, this.puffs, this.messages);
  readonly deliveries = new Deliveries(
    this.scene,
    this.state,
    this.sleigh,
    this.puffs,
    this.messages,
    this.wind.gale,
    (left) => this.presentDelivered(left),
  );
  readonly chatter = new RadioChatter(showRadioLine);
  private readonly context = this.createContext();
  private minigames!: MinigameSet;
  readonly surroundings = new Surroundings(
    this.state,
    this.scene,
    this.world,
    this.puffs,
    this.context,
    () => {
      this.minigames = this.createMinigames();
      return Object.values(this.minigames);
    },
  );
  readonly epilogue = new Epilogue(
    this.scene,
    this.viewport.camera,
    this.state,
    this.sleigh,
    this.world,
    this.puffs,
    this.sky,
  );
  private readonly mood = new ScreenMood(this.state);

  readonly chaseCamera = new ChaseCamera(this.viewport.camera, this.state);
  readonly magic = new Magic(this.state, this.sleigh, this.puffs, this.messages, this.chatter);
  readonly collisions = new Collisions(
    this.state,
    this.sleigh,
    this.world,
    this.puffs,
    this.messages,
    this.injuries,
    this.surroundings,
  );
  readonly hud = new Hud(this.state, this.surroundings, this.wind, this.messages, this.viewport);
  readonly map = new BigMap(
    this.state,
    this.surroundings,
    () => {
      this.pause(false);
      this.controls.releaseKeys();
    },
    (x, z) => this.goTo(x, z),
  );
  readonly controls = new Controls(
    this.viewport.canvas,
    () => this.state.running && !this.state.paused && this.state.mode !== 'stop' && !this.map.isOpen,
  );
  readonly secretMenu = new SecretMenu(
    (open) => this.secretMenuToggled(open),
    (destination) => skipTo(this, destination),
  );
  readonly flight = new Flight(this);
  readonly visits = new MinigameVisits(this.minigames, { ...this, camera: this.viewport.camera });

  private readonly hudScreen = byId('hud');
  private readonly pausedScreen = byId('paused');
  private readonly endScreen = byId('end');
  /** The time of the last frame, in milliseconds. */
  private lastFrame = 0;
  /** For tests: stops the clock, so that they can call step and draw themselves. */
  held = false;

  constructor() {
    bindPlayerInput(this);
    this.begin();
  }

  // --- Starting and stopping ---

  /** The game that runs behind the title does not count, so this starts a new one. */
  start() {
    this.startFlying();
    this.begin();
  }
  playAgain() {
    this.hudScreen.hidden = false;
    this.begin();
  }
  /** Leaves the title, without starting a new game. */
  startFlying() {
    byId('title').hidden = true;
    this.hudScreen.hidden = false;
    this.state.running = true;
    startAudio();
  }

  /** A new game, with new addresses. */
  begin() {
    const { state } = this;
    this.wind.reset();
    state.reset(state.running ? pickChimneys(TUNE.presents, START) : []);
    this.endScreen.hidden = true;
    if (state.running) {
      this.messages.say(`${TUNE.presents} presents. Nobody is coming to help`);
    }
    this.sleigh.reset();
    this.world.reset();
    this.puffs.clear();
    this.deliveries.reset();
    this.surroundings.reset(START);
    this.epilogue.reset();
    this.chatter.reset();
    this.collisions.reset();
    this.visits.reset(START, NORTH_POLE);
    state.yaw = -Math.PI / 2 + 0.12;
    this.surroundings.course.clear();
    this.goTo(START.x, START.z);
    this.surroundings.planLeg();
  }

  /** Moves the sleigh somewhere else at once. */
  goTo(x: number, z: number, { keepPlan = false } = {}) {
    const { state, surroundings } = this;
    state.pos.set(x, groundHeight(x, z) + 34, z);
    if (surroundings.course.plan.length && !keepPlan) {
      surroundings.planLeg();
    }
    state.pitch = state.roll = 0;
    state.speed = TUNE.cruise * state.pace;
    this.sleigh.place();
    this.chaseCamera.snap();
    this.hud.forgetPlace();
  }

  pause(paused: boolean) {
    const { state } = this;
    if (paused && !state.flying && state.mode !== 'stop') {
      return;
    }
    state.paused = paused;
    freezeAudio(paused);
    this.pausedScreen.hidden = !paused;
    if (paused) {
      byId('resume').focus();
    }
  }

  /** The flight is over, one way or the other. */
  finish(won: boolean) {
    const { surroundings } = this;
    this.epilogue.begin(won, surroundings.military.stats.missiles);
    surroundings.still();
    this.deliveries.hideAids();
    this.wind.hide();
    this.sleigh.updateHeadlights(surroundings.oddities.near);
  }

  private secretMenuToggled(open: boolean) {
    const { state } = this;
    if (state.mode === 'won' || state.mode === 'dead') {
      if (open) {
        this.endScreen.hidden = true;
      } else if (this.epilogue.hasReport) {
        this.endScreen.hidden = false;
      }
    }
    this.controls.releaseKeys();
    if (open) {
      this.map.close();
      this.pause(true);
    }
  }

  private presentDelivered(left: number) {
    const { surroundings } = this;
    this.chatter.gift();
    surroundings.military.delivered();
    if (!left) {
      surroundings.goHome();
    }
    surroundings.planLeg();
  }

  // --- Building ---

  private createMinigames(): MinigameSet {
    const { scene, world, puffs, sleigh, context } = this;
    const { head, train } = sleigh;
    return {
      sauna: new Sauna(scene, world, puffs, head, context),
      hole: new IceHole(scene, world, puffs, head, context),
      fishing: new Fishing(scene, world, puffs, head, train.deer[0], context),
      range: new ShootingRange(scene, world, puffs, head, this.viewport.camera, context),
    };
  }

  /** What hazards and minigames may know about the flight, and do to it. */
  private createContext(): GameContext {
    const { state, messages, injuries, wind } = this;
    return {
      pos: state.pos,
      dir: state.dir,
      eye: state.eye,
      gale: wind.gale,
      drift: wind.gale,
      model: this.sleigh.model,
      sfx: soundEffects,
      speed: () => state.speed,
      pace: () => state.pace,
      clock: () => state.clock,
      steer: () => state.steer,
      alive: () => state.flying,
      rock: (point) => !!this.surroundings.passages.hit(point),
      say: (text) => messages.say(text),
      radio: (text, who) => this.chatter.now(text, who),
      hurt: (zone, amount, why, sound) => {
        const sheltered = this.surroundings.passages.inside && why.includes('lightning');
        if (state.flying && state.safe <= 0 && !sheltered) {
          state.safe = 0.4;
          injuries.hurt(zone, amount, why, sound);
        }
      },
      tear: (dt) => injuries.tear(dt),
      knock: (side) => {
        state.yaw += side * randomBetween(0.2, 0.35);
        state.roll += side * 0.5;
        state.speed *= 0.8;
      },
      spin: (angle) => {
        state.yaw += angle;
        state.rattle(0.6);
      },
      grabbed: () => {
        if (state.flying) {
          messages.say('She has hold of the sleigh! Shake her off: left, right, left, right', 5);
        }
        return state.flying;
      },
      drain: (magic, suspicion) => {
        const { military } = this.surroundings;
        state.spendMagic(magic);
        military.alert = Math.min(1, military.alert + suspicion);
        state.rattle(0.22);
      },
      charge: (magic) => state.addMagic(magic),
    };
  }

  // --- Every frame ---

  /** Starts the clock. */
  run() {
    const frame = (now: number) => {
      requestAnimationFrame(frame);
      const dt = Math.min(LONGEST_FRAME, (now - this.lastFrame) / 1000 || 0);
      this.lastFrame = now;
      if (!this.held) {
        this.tick(dt);
      }
    };
    requestAnimationFrame(frame);
  }

  private tick(dt: number) {
    const { state } = this;
    const standingStill = state.paused || this.map.isOpen;
    if (!standingStill) {
      this.step(dt);
    }
    if (state.mode !== 'title' && !state.paused) {
      playMusic(this.musicalMood, state.tension);
    }
    this.draw(standingStill ? 0 : dt);
  }

  private get musicalMood(): Mood {
    const { state } = this;
    switch (state.mode) {
      case 'won':
      case 'dead':
        return state.mode;
      case 'stop':
        return this.visits.current?.tense() ? 'home' : 'safe';
      default:
        if (state.nearPole) {
          return 'safe';
        }
        return state.headingHome ? 'home' : 'explore';
    }
  }

  /** Moves the game forward. When flying fast, in several small steps, so as not to fly through anything. */
  step(dt: number) {
    const { state } = this;
    const { mode } = state;
    const distance = dt * Math.max(state.speed, 75 * state.pace);
    const count = state.flying ? clamp(Math.ceil(distance / LONGEST_MOVE), 1, 6) : 1;
    for (let i = 0; i < count && state.mode === mode; i++) {
      this.move(dt / count);
    }
  }

  private move(dt: number) {
    switch (this.state.mode) {
      case 'won':
      case 'dead':
        this.epilogue.tick(dt);
        break;
      case 'stop':
        this.visits.tick(dt);
        break;
      default:
        this.moveSleigh(dt);
    }
  }

  private moveSleigh(dt: number) {
    const { state, sleigh, surroundings, puffs, world, wind } = this;
    state.time += dt;
    state.safe -= dt;
    state.shake = Math.max(0, state.shake - dt * 1.6);

    const outcome = this.flight.tick(dt);
    if (outcome) {
      this.finish(outcome === 'home');
      return;
    }
    if (state.mode !== 'title') {
      this.deliveries.tick(dt);
      surroundings.tick(dt);
    }
    if (state.flying) {
      this.visits.watch(dt);
      this.magic.tickBlessing(dt);
    }
    sleigh.updateHeadlights(surroundings.oddities.near);
    if (state.flying) {
      this.talkOnRadio(dt);
    }

    sleigh.animate(dt, this.flight.steer);
    if (!reducedMotion.matches && !surroundings.passages.inside) {
      letItSnow(puffs, state, wind);
    }
    smokeFromCabins(puffs, world, state, wind, dt);
    puffs.tick(dt);
    world.update(state.pos, state.eye);
    sleigh.dropShadow();
    this.chaseCamera.follow(dt, (eye) => {
      if (state.flying) {
        surroundings.passages.keep(eye);
      }
    });
    if (state.mode === 'falling') {
      this.burnWhileFalling();
    }
    this.chaseCamera.apply();
    this.messages.tick(dt);
  }

  private talkOnRadio(dt: number) {
    const { state, chatter, surroundings } = this;
    chatter.home = state.headingHome;
    if (!state.nearPole) {
      if (state.worst > 0.7) {
        chatter.on('hurt', 120);
      }
      if (surroundings.military.alert > 0.3 && this.flight.height < 16) {
        chatter.on('low', 110);
      }
      if (surroundings.aurora.inside) {
        chatter.on('light', 90);
      }
    }
    chatter.tick(dt);
  }

  private readonly smokePoint = this.state.pos.clone();
  private burnWhileFalling() {
    for (let i = 0; i < 2; i++) {
      const { x, y, z }: THREE.Vector3 = this.sleigh.toWorld(
        this.smokePoint,
        randomBetween(-5, 4),
        randomBetween(0.5, 1.5),
        randomBetween(-0.6, 0.6),
      );
      this.puffs.add(x, y, z, 0, 3, 0, 1.8, 0.5, 1.8, pickRandom(['#2a3036', '#59636b', '#ffb040']));
    }
  }

  draw(dt: number) {
    const { state, viewport, surroundings } = this;
    if ((state.mode === 'dead' || state.mode === 'won') && surroundings.weather.dome.visible) {
      surroundings.weather.lift();
    }
    viewport.fit(this.puffs);
    this.mood.tick(dt);
    const northernNight = clamp((latitudeOf(state.pos.z) - 65.5) / 3, 0, 1);
    this.sky.tick(state.time, viewport.camera.position, northernNight);
    viewport.render();
    if (state.running) {
      this.hud.update(dt);
    }
  }
}
