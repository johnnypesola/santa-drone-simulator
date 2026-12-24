import * as THREE from 'three';
import { TUNE, WEATHER } from '../config';
import { setWind } from '../audio/audioEngine';
import { soundEffects } from '../audio/soundEffects';
import { clamp } from '../core/math';
import { randomBetween } from '../core/random';
import { NORTH_POLE } from '../world/cities';
import { WORLD_EDGE } from '../world/geo';
import { groundHeight } from '../world/terrain';
import { windAtHeight } from './Wind';
import type { Particles } from '../graphics/Particles';
import type { Controls } from '../input/Controls';
import type { Messages } from '../ui/Messages';
import type { Collisions } from './Collisions';
import type { GameState } from './GameState';
import type { Injuries } from './Injuries';
import type { Magic } from './Magic';
import type { Sleigh } from './Sleigh';
import type { Surroundings } from './Surroundings';
import type { Throttle } from './Throttle';
import type { Wind } from './Wind';

interface FlightParts {
  state: GameState;
  sleigh: Sleigh;
  puffs: Particles;
  messages: Messages;
  controls: Controls;
  throttle: Throttle;
  magic: Magic;
  wind: Wind;
  injuries: Injuries;
  collisions: Collisions;
  surroundings: Surroundings;
}

/** Moves the sleigh: steering, speed, wind, and what happens when it touches the ground. */
export class Flight {
  /** Which way the sleigh really turns, after the wishes of the player and the injuries. */
  steer = 0;
  /** Metres above the ground. */
  height = 0;
  private readonly point = new THREE.Vector3();

  constructor(private readonly parts: FlightParts) {}

  /** Returns how the flight ended, if it did. */
  tick(dt: number): 'crashed' | 'home' | null {
    const { state, sleigh, controls, magic, injuries, collisions } = this.parts;
    let [steer, climb] = this.readControls();

    magic.tickTurbo(state.flying && controls.turbo, dt);
    if (state.flying) {
      state.clock += dt;
      magic.refillNearPole(dt);
    }
    this.height = state.pos.y - groundHeight(state.pos.x, state.pos.z);
    if (this.height > TUNE.ceiling && climb > 0) {
      climb = 0;
    }
    state.steer = steer;
    [steer, climb] = injuries.hinder(steer, climb, dt);
    this.steer = steer;
    this.updateTension(dt);
    this.turn(steer, climb, dt);
    this.drift(dt);
    sleigh.place();
    state.pos.addScaledVector(state.dir, state.speed * dt);
    if (this.touchGround(dt)) {
      return 'crashed';
    }
    sleigh.place();
    if (state.flying) {
      collisions.check();
      if (state.headingHome && state.distanceTo(NORTH_POLE) < 110) {
        this.land();
        return 'home';
      }
    }
    return null;
  }

  /** Down on the snow, level. */
  land() {
    const { state, sleigh } = this.parts;
    state.pos.y = groundHeight(state.pos.x, state.pos.z) + 0.3;
    state.pitch = state.roll = 0;
    sleigh.place();
    soundEffects.win();
  }

  private readControls(): [steer: number, climb: number] {
    const { state, controls, messages } = this.parts;
    const { pos, dir } = state;
    if (state.mode === 'falling') {
      controls.centerStick();
      return [0.8, -1];
    }
    if (!state.running) {
      // behind the title, the sleigh wanders about on its own
      const ahead = groundHeight(pos.x + dir.x * 40, pos.z + dir.z * 40);
      return [Math.sin(state.time * 0.25) * 0.35, clamp((ahead + 24 - pos.y) * 0.05, -0.6, 0.6)];
    }
    const { x0, x1, z0, z1 } = WORLD_EDGE;
    if (pos.x < x0 || pos.x > x1 || pos.z < z0 || pos.z > z1) {
      if (messages.isQuiet(0.5)) {
        messages.say('Rudolf refuses to go any further and turns back');
      }
      const turn = Math.atan2(pos.z, -pos.x) - state.yaw;
      return [clamp(-Math.atan2(Math.sin(turn), Math.cos(turn)) * 2, -1, 1), controls.climb];
    }
    return [controls.steer, controls.climb];
  }

  /** The music follows the danger, slowly. */
  private updateTension(dt: number) {
    const { state, surroundings } = this.parts;
    const danger = state.flying ? clamp(surroundings.danger, 0, 1) : 0;
    state.tension += (danger - state.tension) * Math.min(1, dt * 0.8);
  }

  private turn(steer: number, climb: number, dt: number) {
    const { state, controls, throttle, injuries } = this.parts;
    state.roll += (steer * 0.75 - state.roll) * Math.min(1, dt * 4.5);
    state.pitch += (climb * TUNE.climb - state.pitch) * Math.min(1, dt * 3.2);
    if (state.flying) {
      for (const direction of controls.throttleKeys.values()) {
        throttle.hold(direction, dt);
      }
    }
    throttle.tick(dt);
    state.yaw -= ((TUNE.turn * state.roll) / 0.75) * dt;
    const wanted = (state.turbo ? TUNE.turbo : TUNE.cruise) * state.pace * injuries.stamina - state.pitch * 9;
    const eagerness = state.turbo ? 2.4 : throttle.justChanged ? 3 : 1.3;
    state.speed += (wanted - state.speed) * Math.min(1, dt * eagerness);
  }

  /** The wind pushes the sleigh sideways, and turns it a little into the wind. */
  private drift(dt: number) {
    const { state, wind, surroundings } = this.parts;
    const { weather, passages } = surroundings;
    const { gale } = wind;
    wind.blow(dt, surroundings);
    wind.drawStreaks(dt);
    if (passages.inside) {
      wind.hide();
    }
    const loudness = (passages.inside ? 0.15 : 1) * Math.min(2, wind.strength / 14 + weather.near * 0.6);
    setWind(state.running ? loudness : 0);

    const push = windAtHeight(this.height) * dt * (passages.inside ? 0.08 : 1);
    const { yaw } = state;
    state.pos.x += gale.x * push;
    state.pos.z += gale.z * push;
    const across = gale.x * -Math.sin(yaw) - gale.z * Math.cos(yaw);
    state.yaw += across * (0.0035 + WEATHER.yaw * weather.thick) * push;
  }

  /** Skis on snow: a gentle touch slides, a dive hurts. Returns true if this was the last of it. */
  private touchGround(dt: number) {
    const { state, injuries, puffs } = this.parts;
    const { pos, dir, yaw } = state;
    /** The height of the ground, a distance in front of the sleigh or behind it. */
    const groundAt = (forward: number) =>
      groundHeight(pos.x + Math.cos(yaw) * forward, pos.z - Math.sin(yaw) * forward);
    const floor = Math.max(0, groundAt(-4.6), groundAt(0), groundAt(4.4)) + 0.15;
    if (pos.y >= floor) {
      return false;
    }
    const slope = Math.max(0, (groundAt(7) - groundAt(-3)) / 10);
    const impact = (slope * Math.cos(state.pitch) - dir.y) * state.speed;
    pos.y = floor;
    if (state.mode === 'falling') {
      this.crash();
      return true;
    }
    if (state.flying && state.safe <= 0 && impact > 8) {
      const isHillside = slope > 0.2;
      injuries.hurt(
        impact > 13 ? 'reindeer' : 'runners',
        clamp(impact / 55, 0.1, 0.4),
        isHillside ? 'Hit the hillside' : 'Hard landing',
      );
      if (isHillside) {
        state.pitch = Math.max(state.pitch, 0.45);
        state.speed *= 0.6;
      }
      state.safe = 0.6;
      puffs.burst(pos, 60, 15, 1.2, 0.9, 0.2, ['#a9b5ba', '#8d999f', '#c3ccd0'], 16);
    }
    const slopeAngle = Math.atan(slope);
    if (state.pitch < slopeAngle) {
      state.pitch += (slopeAngle - state.pitch) * Math.min(1, dt * 8);
    }
    if (state.pitch < 0) {
      state.pitch *= Math.max(0, 1 - dt * 12);
    }
    this.sprayFromSkis();
    return false;
  }

  private sprayFromSkis() {
    const { x, y, z } = this.parts.sleigh.toWorld(this.point, -5, 0, 0);
    for (let ski = 0; ski < 2; ski++) {
      this.parts.puffs.add(
        x + randomBetween(-1, 1),
        y + 0.1,
        z + randomBetween(-1, 1),
        randomBetween(-2, 2),
        randomBetween(2, 5),
        randomBetween(-2, 2),
        0.7,
        0.4,
        0.1,
        '#a9b5ba',
        12,
      );
    }
  }

  private crash() {
    const { state, sleigh, puffs } = this.parts;
    const { pos } = state;
    state.pitch = 0;
    state.roll = 0;
    sleigh.train.sled.rotation.x = 0.75;
    pos.y -= 0.3;
    sleigh.place();
    state.shake = 0;
    soundEffects.crash();
    puffs.burst(pos, 200, 24, 2.4, 1.6, 0.3, ['#fff', '#dcebf2', '#ffb040', '#2a3036', '#a81c1c'], 13);
  }
}
