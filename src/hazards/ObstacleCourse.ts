import * as THREE from 'three';
import {
  createFrontMaterial,
  frontGeometry,
  lampGeometry,
  mastGeometry,
  pylonGeometry,
  warningLightMaterial,
} from './obstacleModels';
import { matteMaterial } from '../graphics/ps1';
import { MAST_HEIGHT, POWER_LINE, type Range, STORM_FRONT } from '../config';
import { randomBetween } from '../core/random';
import { groundHeight, isSea } from '../world/terrain';
import { cityAt } from '../world/cities';
import type { GameContext } from '../game/GameContext';
import type { World } from '../world/World';
import type { Particles } from '../graphics/Particles';
import type { Storms } from './Storms';
import type { GroundPoint } from '../core/types';
import type { Passage } from './passageGeometry';

interface ObstacleBase extends GroundPoint {
  /** Which way it runs, as an angle and as a direction. */
  a: number;
  cx: number;
  cz: number;
  told: boolean;
}

export interface StormFront extends ObstacleBase {
  type: 'front';
  /** Height of the underside. */
  base: number;
  /** Seconds until lightning strikes a sleigh inside the cloud. */
  hit: number;
}

export interface PowerLine extends ObstacleBase {
  type: 'line';
  /** The ground under each pylon. */
  tops: number[];
  /** Which side of the line the sleigh was on last. */
  side: number;
}

export interface MastGroup extends ObstacleBase {
  type: 'mast';
  at: [x: number, z: number][];
}

/** Everything that stands in the way on a leg. Caves and bridges are in the plan, but Passages looks after them. */
export type Obstacle = StormFront | PowerLine | MastGroup | Passage;

/** The model for an obstacle, used again for another one when the sleigh has passed. p is what it shows now. */
interface Slot<O, M extends THREE.Object3D = THREE.Group> {
  m: M;
  p: O | null;
}

interface FrontSlot extends Slot<
  StormFront,
  THREE.Mesh<THREE.BufferGeometry, ReturnType<typeof createFrontMaterial>>
> {
  flash: number;
}

interface LineSlot extends Slot<PowerLine> {
  pylons: THREE.Group[];
  cables: THREE.LineSegments;
}

interface MastSlot extends Slot<MastGroup> {
  masts: { m: THREE.Group; lamps: THREE.Mesh[] }[];
}

/** Distance between obstacles: way out, trip home. */
const OBSTACLE_GAP: Range[] = [
  [330, 470],
  [270, 380],
];

type Kind = 'front' | 'line' | 'mast';

/** A point d along an obstacle and w to the side of it. */
const pointAlong = (o: ObstacleBase, d: number, w: number): [x: number, z: number] => [
  o.x + o.cx * d - o.cz * w,
  o.z + o.cz * d + o.cx * w,
];

export class ObstacleCourse {
  scene: THREE.Scene;
  world: World;
  puffs: Particles;
  storms: Storms;
  api: GameContext;
  plan: Obstacle[];
  turbulence: number;
  inside: boolean;
  fronts: FrontSlot[];
  lines: LineSlot[];
  masts: MastSlot[];

  constructor(scene: THREE.Scene, world: World, puffs: Particles, storms: Storms, api: GameContext) {
    this.scene = scene;
    this.world = world;
    this.puffs = puffs;
    this.storms = storms;
    this.api = api;
    this.plan = [];
    this.turbulence = 0;
    this.inside = false;
    const add = <T extends THREE.Object3D>(o: T) => {
      o.visible = false;
      scene.add(o);
      return o;
    };
    this.fronts = [0, 1, 2].map(() => ({
      m: add(new THREE.Mesh(frontGeometry, createFrontMaterial())),
      p: null,
      flash: 0,
    }));
    this.lines = [0, 1, 2].map(() => {
      const g = add(new THREE.Group());
      const pylons = Array.from({ length: 11 }, () => {
        const q = new THREE.Group();
        const l = new THREE.Mesh(lampGeometry, warningLightMaterial);
        l.position.y = 37;
        q.add(new THREE.Mesh(pylonGeometry, matteMaterial), l);
        g.add(q);
        return q;
      });
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(10 * 6 * 4 * 6), 3));
      const cables = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: '#7d888e' }));
      cables.frustumCulled = false;
      g.add(cables);
      return { m: g, pylons, cables, p: null };
    });
    this.masts = [0, 1, 2].map(() => {
      const g = add(new THREE.Group());
      const masts = Array.from({ length: 5 }, () => {
        const q = new THREE.Group();
        q.add(new THREE.Mesh(mastGeometry, matteMaterial));
        const lamps = [50, 100, MAST_HEIGHT + 1].map((y) => {
          const l = new THREE.Mesh(lampGeometry, warningLightMaterial);
          l.position.y = y;
          q.add(l);
          return l;
        });
        g.add(q);
        return { m: q, lamps };
      });
      return { m: g, masts, p: null };
    });
  }
  clear() {
    this.plan = [];
    for (const s of [...this.fronts, ...this.lines, ...this.masts]) {
      s.p = null;
      s.m.visible = false;
    }
    this.turbulence = 0;
  }
  // Lay out the leg from here to there. Nothing is placed within sight of either end.
  leg(from: GroundPoint, to: GroundPoint, home: number) {
    this.clear();
    const dx = to.x - from.x;
    const dz = to.z - from.z;
    const L = Math.hypot(dx, dz) || 1;
    const ux = dx / L;
    const uz = dz / L;
    let last: Kind = Math.random() < 0.5 ? 'front' : 'line';
    for (let s = 320 + Math.random() * 60; s < L - 220; s += randomBetween(...OBSTACLE_GAP[home ? 1 : 0])) {
      const order: Kind[] =
        last === 'front' ? ['line', 'mast', 'front'] : ['front', last === 'line' ? 'mast' : 'line'];
      if (Math.random() < 0.25) {
        order.reverse();
      }
      // look around a little for a spot that suits the obstacle whose turn it is
      let spot = this.survey(from, ux, uz, s, order);
      for (let n = 1; n < 5 && spot.type !== order[0]; n++) {
        spot = this.survey(from, ux, uz, s + n * 22, order);
      }
      s = spot.at;
      if (!spot.type) {
        continue;
      }
      last = spot.type;
      const { place } = spot;
      if (spot.type === 'front') {
        this.plan.push({ ...place, type: 'front', base: this.highest(place) + STORM_FRONT.gap, hit: 0.5 });
      } else if (spot.type === 'line') {
        this.plan.push({ ...place, type: 'line', tops: [], side: 0 });
      } else {
        const at: [number, number][] = [];
        for (let i = 0; i < 5; i++) {
          const [x, z] = pointAlong(place, (i - 2) * 95 + randomBetween(-30, 30), randomBetween(-60, 60));
          if (!isSea(x, z) && !cityAt(x, z)) {
            at.push([x, z]);
          }
        }
        if (at.length) {
          this.plan.push({ ...place, type: 'mast', at });
        }
      }
    }
  }
  /** Picks a place near a point on the leg, and the first kind of obstacle that fits there. */
  private survey(from: GroundPoint, ux: number, uz: number, at: number, order: Kind[]) {
    const off = randomBetween(-130, 130);
    const a = Math.atan2(ux, -uz) + randomBetween(-0.18, 0.18);
    const place: ObstacleBase = {
      x: from.x + ux * at - uz * off,
      z: from.z + uz * at + ux * off,
      a,
      cx: Math.cos(a),
      cz: Math.sin(a),
      told: false,
    };
    let hi = -1;
    let lo = 1e9;
    let wet = 0;
    let busy = false;
    for (let d = -400; d <= 400; d += 50) {
      for (const w of [-90, 0, 90]) {
        const [x, z] = pointAlong(place, d, w);
        const h = groundHeight(x, z);
        hi = Math.max(hi, h);
        lo = Math.min(lo, h);
        if (w === 0 && isSea(x, z)) {
          wet++;
        }
        if (Math.abs(d) < 260 && cityAt(x, z)) {
          busy = true;
        }
      }
    }
    const type = busy
      ? undefined
      : order.find((k) => (k === 'front' ? hi - lo < 54 : k === 'line' ? wet < 5 : wet < 9));
    return { place, type, at };
  }
  /** The highest ground under a storm front. */
  private highest(place: ObstacleBase) {
    let highest = -1;
    for (let d = -400; d <= 400; d += 50) {
      for (const w of [-90, 0, 90]) {
        highest = Math.max(highest, groundHeight(...pointAlong(place, d, w)));
      }
    }
    for (let d = -STORM_FRONT.half; d <= STORM_FRONT.half; d += 14) {
      for (let w = -STORM_FRONT.deep; w <= STORM_FRONT.deep; w += 15) {
        highest = Math.max(highest, groundHeight(...pointAlong(place, d, w)));
      }
    }
    return highest;
  }
  /** Where a point is, seen from an obstacle: how far along it, and how far to the side. */
  local(
    obstacle: Pick<Obstacle, 'x' | 'z' | 'cx' | 'cz'>,
    x: number,
    z: number,
  ): [along: number, across: number] {
    const dx = x - obstacle.x;
    const dz = z - obstacle.z;
    return [dx * obstacle.cx + dz * obstacle.cz, -dx * obstacle.cz + dz * obstacle.cx];
  }
  cableY(line: PowerLine, distance: number) {
    const scaled = (distance + POWER_LINE.half) / POWER_LINE.step;
    const span = Math.floor(scaled);
    const fraction = scaled - span;
    const towerGround = (index: number) => line.tops[Math.max(0, Math.min(10, index))];
    return (
      towerGround(span) +
      (towerGround(span + 1) - towerGround(span)) * fraction -
      12 * fraction * (1 - fraction)
    );
  }
  private showFront(slot: FrontSlot, front: StormFront) {
    slot.m.position.set(front.x, front.base, front.z);
    slot.m.rotation.y = -front.a;
    slot.flash = 0;
  }
  private showLine(slot: LineSlot, obstacle: PowerLine) {
    obstacle.tops = [];
    slot.pylons.forEach((q, i) => {
      const d = i * POWER_LINE.step - POWER_LINE.half;
      const x = obstacle.x + obstacle.cx * d;
      const z = obstacle.z + obstacle.cz * d;
      const y = groundHeight(x, z);
      q.position.set(x, y, z);
      q.rotation.y = -obstacle.a;
      obstacle.tops.push(y);
    });
    for (let d = -POWER_LINE.half; d <= POWER_LINE.half; d += 11) {
      this.world.clear(obstacle.x + obstacle.cx * d, obstacle.z + obstacle.cz * d, 13);
    }
    const A = slot.cables.geometry.attributes.position;
    let n = 0;
    for (const [side, h] of [
      [-7.5, POWER_LINE.low],
      [7.5, POWER_LINE.low],
      [-5, POWER_LINE.high],
      [5, POWER_LINE.high],
    ]) {
      for (let i = 0; i < 60; i++) {
        for (const e of [0, 1]) {
          const d = -POWER_LINE.half + (i + e) * 15;
          A.setXYZ(
            n++,
            obstacle.x + obstacle.cx * d - obstacle.cz * side,
            this.cableY(obstacle, d) + h,
            obstacle.z + obstacle.cz * d + obstacle.cx * side,
          );
        }
      }
    }
    A.needsUpdate = true;
  }
  private showMasts(slot: MastSlot, group: MastGroup) {
    slot.masts.forEach(({ m }, i) => {
      const at = group.at[i];
      m.visible = !!at;
      if (at) {
        m.position.set(at[0], groundHeight(...at), at[1]);
      }
    });
  }
  /** Finds the model for an obstacle, or a free one. Gives none when it is too far away, or all are in use. */
  private slotFor<O extends Obstacle, S extends Slot<O, THREE.Object3D>>(
    pool: S[],
    obstacle: O,
    distance: number,
    show: (slot: S, obstacle: O) => void,
  ): S | null {
    const slot = pool.find((q) => q.p === obstacle);
    if (distance > 950) {
      if (slot) {
        slot.p = null;
        slot.m.visible = false;
      }
      return null;
    }
    if (slot) {
      return slot;
    }
    const free = pool.find((q) => !q.p);
    if (!free) {
      return null;
    }
    free.p = obstacle;
    free.m.visible = true;
    show(free, obstacle);
    return free;
  }
  tick(dt: number) {
    const { pos, sfx } = this.api;
    this.turbulence = 0;
    this.inside = false;
    for (const obstacle of this.plan) {
      const distance = Math.hypot(obstacle.x - pos.x, obstacle.z - pos.z);
      if (obstacle.type === 'front') {
        const slot = this.slotFor(this.fronts, obstacle, distance, (s, o) => this.showFront(s, o));
        if (slot) {
          if (this.warn(obstacle, 'Storm front ahead. Get under it')) {
            sfx.thunder(0.35);
          }
          this.tickFront(slot, obstacle, distance, dt);
        }
      } else if (obstacle.type === 'line') {
        if (this.slotFor(this.lines, obstacle, distance, (s, o) => this.showLine(s, o))) {
          this.warn(obstacle, 'Power line ahead. Over it, or under');
          this.tickLine(obstacle);
        }
      } else if (obstacle.type === 'mast') {
        const slot = this.slotFor(this.masts, obstacle, distance, (s, o) => this.showMasts(s, o));
        if (slot) {
          this.warn(obstacle, 'Masts ahead');
          this.tickMasts(slot, obstacle);
        }
      }
    }
  }
  /** Tells the player once, when the sleigh is heading for the obstacle. */
  private warn(obstacle: ObstacleBase, text: string) {
    const { pos, dir, say } = this.api;
    const [along, across] = this.local(obstacle, pos.x, pos.z);
    const ahead =
      Math.abs(across) < 330 &&
      Math.sign(-across) === Math.sign(-dir.x * obstacle.cz + dir.z * obstacle.cx) &&
      Math.abs(along) < 420;
    if (!ahead || obstacle.told) {
      return false;
    }
    obstacle.told = true;
    say(text);
    return true;
  }
  private tickFront(slot: FrontSlot, obstacle: StormFront, distance: number, dt: number) {
    const { pos, say } = this.api;
    const [along, across] = this.local(obstacle, pos.x, pos.z);
    if (slot.flash > 0) {
      slot.flash -= dt;
    } else if (Math.random() < dt * 0.5) {
      slot.flash = 0.12;
    }
    const seen = Math.max(0, Math.min(1, (900 - distance) / 350));
    slot.m.material.color.setScalar(seen * 1.5);
    slot.m.material.emissiveIntensity = seen * (slot.flash > 0 ? 1.9 : 0.55);
    for (let i = 0; i < 3 && distance < 420; i++) {
      const spread = randomBetween(-STORM_FRONT.half, STORM_FRONT.half);
      const b = randomBetween(-80, 80);
      const x = obstacle.x + obstacle.cx * spread - obstacle.cz * b;
      const z = obstacle.z + obstacle.cz * spread + obstacle.cx * b;
      if (Math.hypot(x - pos.x, z - pos.z) < 260) {
        this.puffs.add(x, obstacle.base - 3, z, 0, -34, 0, 0.8, 0.8, 0.5, '#6d8092');
      }
    }
    if (Math.abs(along) < STORM_FRONT.half && Math.abs(across) < STORM_FRONT.deep) {
      const deep = pos.y > obstacle.base - 1;
      this.turbulence = deep ? 1 : 0.35;
      for (let i = 0; i < 2; i++) {
        this.puffs.add(
          pos.x + randomBetween(-40, 40),
          pos.y + randomBetween(4, 20),
          pos.z + randomBetween(-40, 40),
          0,
          -38,
          0,
          0.7,
          0.2,
          0.2,
          '#5f7080',
        );
      }
      if (deep) {
        this.inside = true;
        obstacle.hit -= dt;
        if (obstacle.hit < 0) {
          obstacle.hit = randomBetween(0.8, 1.3);
          slot.flash = 0.25;
          this.storms.strike(obstacle.base + 60, 0, 0.35);
          say('You are in the cloud. Get down!');
        }
      } else {
        obstacle.hit = 0.5;
      }
    }
  }
  private tickLine(obstacle: PowerLine) {
    const { pos, hurt } = this.api;
    const [along, across] = this.local(obstacle, pos.x, pos.z);
    const side = Math.sign(across) || 1;
    if (obstacle.side && side !== obstacle.side && Math.abs(along) < POWER_LINE.half) {
      const c = this.cableY(obstacle, along);
      if (pos.y + 2.4 > c + POWER_LINE.low - 1 && pos.y < c + POWER_LINE.high + 1) {
        hurt(Math.random() < 0.6 ? 'reindeer' : 'santa', 0.24, 'Flew into a power line', 'bolt');
        this.puffs.burst(pos, 60, 18, 0.9, 0.5, 0.1, ['#e8f4ff', '#9fc4ff', '#d9a24a'], 16);
      }
    }
    obstacle.side = side;
    if (Math.abs(across) < 5) {
      const k = Math.round((along + POWER_LINE.half) / POWER_LINE.step);
      const d2 = Math.abs(along - (k * POWER_LINE.step - POWER_LINE.half));
      if (d2 < 4 && k >= 0 && k < 11 && pos.y < obstacle.tops[k] + 37) {
        hurt('bow', 0.24, 'Hit a pylon');
      }
    }
  }
  private tickMasts(slot: MastSlot, obstacle: MastGroup) {
    const { pos, dir, hurt, clock } = this.api;
    const on = clock() % 1.4 < 0.8;
    slot.masts.forEach(({ m, lamps }, i) => {
      if (!obstacle.at[i]) {
        return;
      }
      lamps.forEach((l) => {
        l.visible = on;
      });
      const dx = obstacle.at[i][0] - pos.x;
      const dz = obstacle.at[i][1] - pos.z;
      const k = Math.max(-5, Math.min(5, dx * dir.x + dz * dir.z));
      if (pos.y < m.position.y + MAST_HEIGHT && Math.hypot(dx - dir.x * k, dz - dir.z * k) < 2.6) {
        hurt(k > -1.9 ? 'reindeer' : 'cabin', 0.28, 'Hit a mast');
      }
    });
  }
}
