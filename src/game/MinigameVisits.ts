import { ICE_HOLE, SAUNA, SHOOTING } from '../config';
import { setWind } from '../audio/audioEngine';
import { soundEffects } from '../audio/soundEffects';
import { byId } from '../core/dom';
import { clamp } from '../core/math';
import { type Minigame, type Spot, clearSpots } from '../minigames/Minigame';
import { groundHeight } from '../world/terrain';
import type { GroundPoint } from '../core/types';
import type { Particles } from '../graphics/Particles';
import type { Controls } from '../input/Controls';
import type { Messages } from '../ui/Messages';
import type { World } from '../world/World';
import type { ChaseCamera } from './ChaseCamera';
import type { GameState } from './GameState';
import type { Sleigh } from './Sleigh';
import type { Surroundings } from './Surroundings';
import type { Wind } from './Wind';
import type * as THREE from 'three';

/** The minigames, by the names that the secret menu uses. */
export interface MinigameSet {
  sauna: Minigame;
  hole: Minigame;
  fishing: Minigame;
  range: Minigame;
}

interface VisitParts {
  state: GameState;
  sleigh: Sleigh;
  puffs: Particles;
  messages: Messages;
  controls: Controls;
  wind: Wind;
  chaseCamera: ChaseCamera;
  surroundings: Surroundings;
  camera: THREE.PerspectiveCamera;
  world: World;
}

/** Nearest first, from the start and on to the end. */
function shortestRoute(start: GroundPoint, stops: GroundPoint[], end: GroundPoint) {
  const left = [...stops];
  const route = [start];
  while (left.length) {
    const from = route[route.length - 1];
    const distance = (stop: GroundPoint) => Math.hypot(stop.x - from.x, stop.z - from.z);
    left.sort((a, b) => distance(a) - distance(b));
    route.push(left.shift()!);
  }
  return [...route, end];
}

/** Flying into a minigame, playing it, and coming out again with a reward. The flight stands still meanwhile. */
export class MinigameVisits {
  readonly minigames: Minigame[];
  /** The minigame that is being played, or else the last one that was. */
  current: Minigame | null = null;
  /** Where the sleigh is about to go in. */
  private entrance: { minigame: Minigame; spot: Spot } | null = null;
  private readonly fade = byId('fade');
  private readonly hud = byId('hud');

  constructor(
    readonly byName: MinigameSet,
    private readonly parts: VisitParts,
  ) {
    this.minigames = Object.values(byName);
  }

  /** Puts out the stops along the way. */
  reset(start: GroundPoint, end: GroundPoint) {
    this.entrance = null;
    this.fade.style.opacity = '0';
    byId('heat').style.opacity = '0';
    const { chimneys } = this.parts.state;
    const route = chimneys.length ? shortestRoute(start, chimneys, end) : [];
    clearSpots();
    for (const minigame of this.minigames) {
      minigame.reset(route);
    }
  }

  /** While flying: finds out if the sleigh has reached a stop, and fades to black on the way in. */
  watch(dt: number) {
    const { state, surroundings } = this.parts;
    for (const minigame of this.minigames) {
      const spot = minigame.look(dt);
      if (spot && !surroundings.hazards.witches.holder && !this.entrance) {
        this.entrance = { minigame, spot };
      }
    }
    if (this.entrance) {
      state.fade += dt * 2.4;
      state.safe = Math.max(state.safe, 0.2);
      this.showFade(Math.min(1, state.fade));
      if (state.fade >= 1) {
        this.enter(this.entrance.minigame, this.entrance.spot);
      }
    } else if (state.fade > 0) {
      state.fade = Math.max(0, state.fade - dt * 1.6);
      this.showFade(state.fade);
    }
  }

  enter(minigame: Minigame, spot: Spot) {
    const { state, controls, puffs, wind, surroundings } = this.parts;
    this.current = minigame;
    this.entrance = null;
    surroundings.weather.lift();
    state.mode = 'stop';
    spot.used = true;
    controls.releaseKeys();
    controls.centerStick();
    puffs.clear();
    wind.hide();
    this.hud.hidden = true;
    setWind(0);
    minigame.enter(spot);
    state.fade = 1;
  }

  tick(dt: number) {
    const { state, controls, camera, puffs } = this.parts;
    const minigame = this.current!;
    state.time += dt;
    minigame.steer(controls.arrowsX, controls.arrowsY, dt);
    const finished = minigame.tick(dt);
    const [x, y, z, atX, atY, atZ] = minigame.view(camera.aspect < 1);
    const closing = minigame.over > 2.1;
    state.fade = clamp(state.fade + (closing ? dt * 2.4 : -dt * 2), 0, 1);
    this.showFade(state.fade);
    state.eye.set(x, y, z);
    camera.position.copy(state.eye);
    camera.up.set(0, 1, 0);
    camera.lookAt(atX, atY, atZ);
    puffs.tick(dt);
    if (finished) {
      this.leave();
      this.reward(minigame);
    }
  }

  /** The player has had enough. Too late once the minigame is over. */
  walkOut() {
    if (this.parts.state.mode === 'stop' && !this.current?.over) {
      this.giveUp();
    }
  }
  giveUp() {
    this.leave();
    this.parts.messages.say('Santa left before it got interesting');
  }

  private leave() {
    const { state, puffs, sleigh, chaseCamera } = this.parts;
    const { pos } = state;
    const minigame = this.current!;
    state.mode = 'fly';
    minigame.leave();
    this.hud.hidden = false;
    puffs.clear();
    const hut = minigame.huts[minigame.spots.indexOf(minigame.spot!)];
    hut.userData.beam.visible = false;
    pos.y = Math.max(pos.y, groundHeight(pos.x, pos.z) + 34);
    state.pitch = state.roll = 0;
    sleigh.place();
    chaseCamera.snap();
    state.fade = 1;
    state.safe = 2.5;
  }

  private reward(minigame: Minigame) {
    const { state, messages, surroundings } = this.parts;
    const { sauna, hole, fishing, range } = this.byName;
    switch (minigame) {
      case sauna:
        state.blessed = SAUNA.blessed;
        state.magic = 100;
        soundEffects.turbo();
        messages.say('666 degrees. Nothing can touch you for 20 seconds', 4);
        break;
      case hole:
        state.magic = 100;
        state.freeTurbo = ICE_HOLE.turbo;
        soundEffects.turbo();
        messages.say('The elf has gone home. Hold Shift for 20 seconds of free turbo', 4);
        break;
      case fishing:
        state.repairAll();
        soundEffects.full();
        messages.say('The reindeer ate all six. Everything is repaired', 4);
        break;
      case range:
        state.quiet = SHOOTING.quiet;
        surroundings.military.calm = true;
        for (const missile of surroundings.military.missiles) {
          missile.life = Math.min(missile.life, 0.1);
        }
        soundEffects.full();
        messages.say('Air defence saw that. They look the other way for 30 seconds', 4);
        break;
    }
  }

  private showFade(opacity: number) {
    this.fade.style.opacity = opacity.toFixed(2);
  }
}
