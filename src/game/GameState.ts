import * as THREE from 'three';
import { TUNE } from '../config';
import { reducedMotion } from '../core/motion';
import { type DamageZone, forEachZone } from '../models/wireframe';
import { NORTH_POLE } from '../world/cities';
import type { GroundPoint } from '../core/types';
import type { Chimney } from '../world/chimneys';

/**
 * title: the game flies by itself behind the menu. fly: the player flies. falling: shot down, not on the ground yet.
 * stop: inside a minigame. dead and won: the ending.
 */
export type Mode = 'title' | 'fly' | 'falling' | 'stop' | 'dead' | 'won';

/** Everything that changes during a game and that more than one part of the game needs to know. */
export class GameState {
  mode: Mode = 'title';
  /** False until the player has pressed the start button. */
  running = false;
  paused = false;

  /** Seconds of play since the page was opened, for animations. */
  time = 0;
  /** Seconds flown in this game. */
  clock = 0;

  // The sleigh. yaw is the way it points, pitch is nose up or down, roll is leaning into a turn.
  readonly pos = new THREE.Vector3();
  readonly dir = new THREE.Vector3();
  yaw = 0;
  pitch = 0;
  roll = 0;
  speed = 0;
  /** The throttle: 1 is normal speed. */
  pace = 1;
  /** Which way the player steers, from -1 to 1. */
  steer = 0;
  turbo = false;

  // The camera, and the point it looks at.
  readonly eye = new THREE.Vector3();
  readonly look = new THREE.Vector3();
  shake = 0;

  /** From 0, fine, to 1, gone. */
  readonly damage = forEachZone(() => 0);
  /** Seconds that a part still blinks after a hit. */
  readonly flash = forEachZone(() => 0);
  /** How close Santa is to going down, from 0 to 1. */
  worst = 0;
  /** Seconds until the next heartbeat. */
  heartbeat = 0;
  /** Seconds during which nothing else can hit the sleigh. */
  safe = 0;
  lastHit = '';
  damageTaken = 0;

  magic = 100;
  // Rewards from the minigames, in seconds: cannot be hurt, free turbo, air defence looks away.
  blessed = 0;
  freeTurbo = 0;
  quiet = 0;

  chimneys: Chimney[] = [];
  missed = 0;

  /** How tense the music is, from 0 to 1. */
  tension = 0;
  /** How black the screen is, from 0 to 1, on the way in and out of a minigame. */
  fade = 0;

  get flying() {
    return this.mode === 'fly';
  }
  /** The chimneys that still wait for a present. */
  get remaining() {
    return this.chimneys.filter((chimney) => !chimney.done);
  }
  /** Nothing left to deliver. */
  get headingHome() {
    return !this.remaining.length;
  }
  /** Where to fly now: the nearest chimney, or home when the sack is empty. */
  get goal() {
    const remaining = this.remaining;
    return remaining.length
      ? remaining.reduce((a, b) => (this.distanceTo(a) < this.distanceTo(b) ? a : b))
      : NORTH_POLE;
  }
  /** Close to the North Pole nothing new turns up. */
  get nearPole() {
    return this.distanceTo(NORTH_POLE) < 420;
  }
  /** Along the ground, whatever the height. */
  distanceTo(point: GroundPoint) {
    return Math.hypot(point.x - this.pos.x, point.z - this.pos.z);
  }
  get mostDamaged(): DamageZone {
    const zones = Object.keys(this.damage) as DamageZone[];
    return zones.reduce((a, b) => (this.damage[b] > this.damage[a] ? b : a));
  }
  repairAll() {
    for (const zone of Object.keys(this.damage) as DamageZone[]) {
      this.damage[zone] = 0;
    }
  }
  addMagic(amount: number) {
    this.magic = Math.min(100, this.magic + amount);
  }
  spendMagic(amount: number) {
    this.magic = Math.max(0, this.magic - amount);
  }
  /** Shakes the camera, unless the player prefers it still. */
  rattle(amount: number) {
    if (!reducedMotion.matches) {
      this.shake = Math.max(this.shake, amount);
    }
  }

  /** Back to the start of a game. */
  reset(chimneys: Chimney[]) {
    this.mode = this.running ? 'fly' : 'title';
    this.chimneys = chimneys;
    this.magic = TUNE.startMagic;
    this.clock = 0;
    this.worst = 0;
    this.heartbeat = 0;
    this.safe = 1;
    this.repairAll();
    for (const zone of Object.keys(this.flash) as DamageZone[]) {
      this.flash[zone] = 0;
    }
    this.lastHit = '';
    this.damageTaken = 0;
    this.missed = 0;
    this.blessed = 0;
    this.freeTurbo = 0;
    this.quiet = 0;
    this.fade = 0;
  }
}
