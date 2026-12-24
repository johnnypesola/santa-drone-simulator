import * as THREE from 'three';
import { byId } from '../core/dom';
import { randomBetween } from '../core/random';
import { groundHeight, isLake, isSea } from '../world/terrain';
import { cityAt } from '../world/cities';
import type { GameContext } from '../game/GameContext';
import type { World } from '../world/World';
import type { Particles } from '../graphics/Particles';
import type { CameraView, GroundPoint, ToPixel } from '../core/types';

/** A place on the map where the player can stop for a minigame. */
export interface Spot extends GroundPoint {
  y: number;
  /** Which way the building faces. */
  a: number;
  used?: boolean;
  /** The trees around it have been cleared. */
  cut?: boolean;
}

export interface MinigameOptions {
  /** Which legs of the route get a stop, and how far along each of them it is. */
  legs: [leg: number, fraction: number][];
  /** The stop is on a lake. */
  onIce?: boolean;
  /** The building has a smoking chimney. */
  smoke?: boolean;
  /** How close the sleigh has to fly. */
  reach: number;
  hint: string;
  /** The id of the minigame's own part of the screen. */
  ui: string;
  /** Builds what stands at the stop. */
  model: () => THREE.Group;
}

const takenSpots: Spot[] = [];

export const clearSpots = () => {
  takenSpots.length = 0;
}; // no two stops on top of each other

export abstract class Minigame {
  scene: THREE.Scene;
  world: World;
  puffs: Particles;
  api: GameContext;
  o: MinigameOptions;
  spots: Spot[];
  huts: THREE.Group[];
  on: boolean;
  over: number;
  t: number;
  room: THREE.Group;
  ui: HTMLElement;
  told = false;
  spot: Spot | null = null;
  /** Where the minigame writes what happens. */
  abstract line: HTMLElement;

  constructor(scene: THREE.Scene, world: World, puffs: Particles, api: GameContext, o: MinigameOptions) {
    this.scene = scene;
    this.world = world;
    this.puffs = puffs;
    this.api = api;
    this.o = o;
    this.spots = [];
    this.huts = o.legs.map(() => {
      const m = o.model();
      m.visible = false;
      scene.add(m);
      return m;
    });
    this.on = false;
    this.over = 0;
    this.t = 0;
    const g = (this.room = new THREE.Group());
    g.visible = false;
    g.position.y = 700;
    scene.add(g);
    this.ui = byId(o.ui);
  }
  /** One step of the game. Returns 'done' when it is over. */
  abstract tick(dt: number): string;
  /** Where the camera is. */
  abstract view(portrait: boolean): CameraView;
  /** Draws the stop on a map. */
  abstract mark(ctx: CanvasRenderingContext2D, x: number, y: number, unit: number, used: boolean): void;

  add<T extends THREE.Object3D>(m: T) {
    this.room.add(m);
    return m;
  }
  say(s: string) {
    this.line.textContent = s;
  }
  reset(route: GroundPoint[]) {
    this.leave();
    this.told = false;
    this.spots = [];
    for (const [index, fraction] of this.o.legs) {
      const from = route[index];
      const to = route[index + 1];
      if (to) {
        this.spots.push(this.place(from, to, fraction));
      }
    }
    this.huts.forEach((hut, index) => {
      const spot = this.spots[index];
      hut.visible = false;
      if (spot) {
        hut.position.set(spot.x, spot.y - 0.3, spot.z);
        hut.rotation.y = spot.a;
        hut.userData.beam.visible = true;
      }
    });
  }
  place(from: GroundPoint, to: GroundPoint, fraction: number): Spot {
    const dx = to.x - from.x;
    const dz = to.z - from.z;
    const L = Math.hypot(dx, dz) || 1;
    const ice = this.o.onIce;
    let best: Spot | null = null;
    let low = 1e9;
    for (let n = 0; n < (ice ? 620 : 260); n++) {
      const s = L * fraction + randomBetween(-1, 1) * Math.min(L * 0.22, 420);
      const o = randomBetween(-110, 110) * (ice ? 1 + n / 200 : 1);
      const x = from.x + (dx / L) * s - (dz / L) * o;
      const z = from.z + (dz / L) * s + (dx / L) * o;
      if (takenSpots.some((q) => Math.hypot(q.x - x, q.z - z) < 110)) {
        continue;
      }
      if (isSea(x, z) || (!ice && isLake(x, z)) || cityAt(x, z)) {
        continue;
      }
      const y = groundHeight(x, z);
      let hi = y;
      let lo = y;
      let lake = 40;
      let dry = ice && !isLake(x, z) ? 60 : 0;
      for (let q = 0; q < 8; q++) {
        const u = Math.cos(q * 0.785);
        const w = Math.sin(q * 0.785);
        const h = groundHeight(x + u * 12, z + w * 12);
        hi = Math.max(hi, h);
        lo = Math.min(lo, h);
        if (isLake(x + u * 34, z + w * 34)) {
          lake = 0;
        }
        if (ice && !isLake(x + u * 12, z + w * 12)) {
          dry += 4;
        }
      }
      if ([0, 12, -12].some((q) => this.world.hitHouse(x + q, y + 1, z))) {
        continue;
      }
      const score = lake + dry + (hi - lo) * (ice ? 9 : 5) + Math.abs(o) * 0.08;
      if (score < low) {
        low = score;
        best = { x, z, y: (hi + lo) / 2, a: randomBetween(0, 6.28) };
      }
    }
    best ||= {
      x: from.x + dx * fraction,
      z: from.z + dz * fraction,
      y: groundHeight(from.x + dx * fraction, from.z + dz * fraction),
      a: 0,
    };
    takenSpots.push(best);
    return best;
  }
  /** Shows the stops near the sleigh, and returns the one it has reached, if any. */
  look(dt: number): Spot | null {
    const { pos, gale } = this.api;
    let reached: Spot | null = null;
    for (const [i, spot] of this.spots.entries()) {
      const hut = this.huts[i];
      const distance = Math.hypot(spot.x - pos.x, spot.z - pos.z);
      hut.visible = distance < 720;
      if (!hut.visible) {
        continue;
      }
      if (!spot.cut && distance < 420) {
        spot.cut = true;
        this.world.clear(spot.x, spot.z, 20);
      }
      if (this.o.smoke && distance < 380) {
        this.smoke(spot, dt, gale);
      }
      if (spot.used) {
        continue;
      }
      if (distance < 300 && !this.told) {
        this.told = true;
        this.api.say(this.o.hint);
      }
      if (distance < this.o.reach && pos.y < spot.y + 95) {
        reached = spot;
      }
    }
    return reached;
  }
  draw(ctx: CanvasRenderingContext2D, toX: ToPixel, toY: ToPixel, large: boolean) {
    for (const spot of this.spots) {
      this.mark(ctx, toX(spot.x), toY(spot.z), large ? 1.5 : 1.15, !!spot.used);
    }
  }
  enter(spot: Spot) {
    this.on = true;
    this.spot = spot;
    this.t = 0;
    this.over = 0;
    this.room.visible = true;
    this.room.position.x = spot.x;
    this.room.position.z = spot.z;
    this.ui.hidden = false;
  }
  leave() {
    this.on = false;
    this.room.visible = false;
    this.ui.hidden = true;
  }
  /** Smoke from the chimney, for the stops that have one. */
  smoke(_spot: Spot, _dt: number, _gale: GroundPoint) {}
  /** True turns the music nasty. */
  tense() {
    return false;
  }
  // What the player does: the action button goes down and up, the pointer moves (from -1 to 1), the arrow keys.
  press() {}
  release() {}
  aim(_x: number, _y: number) {}
  steer(_x: number, _y: number, _dt: number) {}
}
