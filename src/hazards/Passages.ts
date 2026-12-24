import type * as THREE from 'three';
import { BRIDGE, CAVE } from '../config';
import { pickRandom, randomBetween } from '../core/random';
import {
  CAVE_SECTIONS,
  HALF_TURN,
  cableHeight,
  deckHeight,
  hillAt,
  roofAt,
  toLocal,
  toWorld,
  tunnelCenter,
  tunnelFloor,
  tunnelSize,
} from './passageGeometry';
import { groundHeight, isLake, isSea } from '../world/terrain';
import { cityAt } from '../world/cities';
import { clamp } from '../core/math';
import { buildCave } from './caveModel';
import { buildBridge } from './bridgeModel';
import { UNITS_PER_KM } from '../world/geo';
import type { GameContext } from '../game/GameContext';
import type { World } from '../world/World';
import type { Particles } from '../graphics/Particles';
import type { ObstacleCourse } from './ObstacleCourse';
import type { GroundPoint, ToPixel } from '../core/types';
import type { Axis, Bridge, Cave, Passage, Rock, TunnelAxis } from './passageGeometry';

/** A place on the map that a passage has to stay away from, and how far. */
export type KeepOut = readonly [x: number, z: number, distance: number];

type IsFree = (x: number, z: number, radius: number) => boolean;

/** What the sleigh flew into, and what is needed to push it back out. */
export type PassageHit = { why: string } & (
  | { kind: 'rock'; o: Cave; rock: Rock }
  | { kind: 'wall'; o: Cave; s: number; v: number; y: number; w: number }
  | { kind: 'mountain'; o: Cave; s: number; v: number; over: number; top: number }
  | { kind: 'deck'; o: Bridge; deck: number; below: boolean }
  | { kind: 'pillar'; o: Bridge; side: number }
  | { kind: 'cable'; o: Bridge }
);

export class Passages {
  scene: THREE.Scene;
  world: World;
  puffs: Particles;
  course: ObstacleCourse;
  api: GameContext;
  all: Passage[];
  /** The cave the sleigh is in. */
  inside: Cave | null;
  stats: { cave: number; bridge: number };
  told = false;

  constructor(scene: THREE.Scene, world: World, puffs: Particles, course: ObstacleCourse, api: GameContext) {
    this.scene = scene;
    this.world = world;
    this.puffs = puffs;
    this.course = course;
    this.api = api;
    this.all = [];
    this.inside = null;
    this.stats = { cave: 0, bridge: 0 };
  }
  reset() {
    for (const o of this.all) {
      this.drop(o);
    }
    this.all = [];
    this.inside = null;
    this.told = false;
    this.stats = { cave: 0, bridge: 0 };
  }
  drop(passage: Passage) {
    if (passage.g) {
      this.scene.remove(passage.g);
      passage.g.traverse((part) => (part as Partial<THREE.Mesh>).geometry?.dispose());
      passage.g = null;
    }
  }

  // keep: places that must stay free. One cave and one bridge for each leg that has room for them.
  leg(from: GroundPoint, to: GroundPoint, keep: KeepOut[], only?: 'cave' | 'bridge') {
    const p = this.api.pos;
    this.all = this.all.filter((o) => {
      const near = Math.hypot(o.x - p.x, o.z - p.z) < 330;
      if (!near) {
        this.drop(o);
      }
      return near;
    });
    const kept = this.all.length;
    if (this.inside && !this.all.includes(this.inside)) {
      this.inside = null;
    }
    const dx = to.x - from.x;
    const dz = to.z - from.z;
    const L = Math.hypot(dx, dz) || 1;
    const X = dx / L;
    const Z = dz / L;
    const free = (x: number, z: number, r: number) =>
      keep.every((k) => Math.hypot(k[0] - x, k[1] - z) > k[2] + r) &&
      this.all.every((o) => Math.hypot(o.x - x, o.z - z) > 330);
    if ((L > 700 && !kept) || only) {
      const kinds: Passage['type'][] = only
        ? [only]
        : Math.random() < 0.5
          ? ['cave', 'bridge']
          : ['bridge', 'cave'];
      for (const f of kinds) {
        const o = this[f](from, X, Z, L, free, only ? 5 : 1);
        if (o) {
          this.all.push(o);
        }
      }
    }
    for (const o of this.all) {
      this.course.plan = this.course.plan.filter(
        (q) =>
          q.type === 'cave' ||
          q.type === 'bridge' ||
          Math.abs(this.course.local(q, o.x, o.z)[1]) > (o.type === 'cave' ? 235 : 150) ||
          Math.abs(this.course.local(q, o.x, o.z)[0]) > 620,
      );
      this.course.plan.push(o);
    }
  }
  cave(from: GroundPoint, X: number, Z: number, L: number, free: IsFree, wide: number): Cave | null {
    const best: [score: number, axis: TunnelAxis][] = [];
    const T = CAVE.half;
    for (let n = 0; n < 160; n++) {
      const s = randomBetween(0.2, 0.8) * L;
      const u = randomBetween(-80, 80) * wide;
      const a = Math.atan2(Z, X) + randomBetween(-0.4, 0.4);
      const o: TunnelAxis = {
        x: from.x + X * s - Z * u,
        z: from.z + Z * s + X * u,
        tx: Math.cos(a),
        tz: Math.sin(a),
        bend: CAVE.bend * (Math.random() < 0.5 ? 1 : -1),
      };
      if (s < 330 || s > L - 330 || !free(o.x, o.z, 130)) {
        continue;
      }
      let bad = Math.abs(u) * 0.15;
      let prev: number | null = null;
      let lo = 1e9;
      let hi = -1e9;
      for (let q = -T - 75; q <= T + 75; q += 15) {
        const m = tunnelCenter(o, q);
        const [x, z] = toWorld(o, q, m);
        const h = groundHeight(x, z);
        if (isSea(x, z) || cityAt(x, z)) {
          bad = 1e9;
          break;
        }
        if (prev !== null) {
          bad += Math.max(0, Math.abs(h - prev) - 3) * 4;
        }
        prev = h;
        lo = Math.min(lo, h);
        hi = Math.max(hi, h);
        for (const e of [-13, 13]) {
          bad += Math.max(0, Math.abs(groundHeight(...toWorld(o, q, m + e)) - h) - 2) * 1.2;
        }
      }
      if (bad < 1e8) {
        best.push([bad + (hi - lo) * 0.6, o]);
      }
    }
    best.sort((a, b) => a[0] - b[0]);
    const axis = best
      .map((b) => b[1])
      .find((o) => {
        for (let q = -T - 80; q <= T + 80; q += 9) {
          for (const e of [-18, -9, 0, 9, 18]) {
            const [x, z] = toWorld(o, q, tunnelCenter(o, q) + e);
            if (this.world.hitHouse(x, groundHeight(x, z) + 1, z)) {
              return false;
            }
          }
        }
        return true;
      });
    if (!axis) {
      return null;
    }
    const floor = Array.from({ length: CAVE_SECTIONS }, (_, i) =>
      tunnelFloor(axis, ((i / (CAVE_SECTIONS - 1)) * 2 - 1) * T),
    );
    const o: Cave = {
      ...axis,
      type: 'cave',
      cx: -axis.tz,
      cz: axis.tx,
      g: null,
      floor,
      rocks: [],
      eyes: [],
      from: 0,
    };
    for (let i = 0; i < 5; i++) {
      const s = (i / 4 - 0.5) * 1.35 * T;
      const side = i % 2 ? 1 : -1;
      const u = tunnelCenter(o, s) + side * randomBetween(6, 9.5);
      const [x, z] = toWorld(o, s, u);
      const y = groundHeight(x, z);
      const down = i % 2 === 0;
      const r = randomBetween(1.2, 1.7);
      const len = randomBetween(8, 11);
      const top = this.floor(o, s) + roofAt(s, u - tunnelCenter(o, s));
      o.rocks.push({ x, z, r, len, down, y0: down ? top - len : y, y1: down ? top : y + len });
    }
    return o;
  }
  bridge(from: GroundPoint, X: number, Z: number, L: number, free: IsFree, wide: number): Bridge | null {
    let best: (Axis & Pick<Bridge, 'shore'>) | null = null;
    let least = 1e9;
    for (let s = 330; s < L - 300; s += 22) {
      for (let u = -100 * wide; u <= 100 * wide; u += 25) {
        for (const j of [-0.4, 0, 0.4]) {
          const x = from.x + X * s - Z * u;
          const z = from.z + Z * s + X * u;
          if (!isLake(x, z) || !free(x, z, 90)) {
            continue;
          }
          const a = Math.atan2(Z, X) + j;
          const o: Axis = { x, z, tx: Math.cos(a), tz: Math.sin(a) };
          const wet = (w: number, d: number) => isLake(...toWorld(o, d, w));
          if (!wet(0, 40) || !wet(0, -40)) {
            continue;
          }
          const e = [-1, 1].map((k) => {
            let w = 0;
            while (w < BRIDGE.reach && (wet(k * w, 0) || wet(k * (w + 16), 0))) {
              w += 12;
            }
            return w;
          });
          const shore = Math.max(...e);
          if (shore >= BRIDGE.reach || shore < 40) {
            continue;
          }
          let city = false;
          for (let w = -shore - 70; w <= shore + 70; w += 20) {
            const [a, b] = toWorld(o, 0, w);
            if (cityAt(a, b) || isSea(a, b) || !free(a, b, 20)) {
              city = true;
            }
          }
          const score = shore + Math.abs(e[0] - e[1]) * 0.5 + Math.abs(u) * 0.4 + randomBetween(0, 60);
          if (!city && score < least) {
            least = score;
            best = { ...o, shore };
          }
        }
      }
    }
    if (!best) {
      return null;
    }
    const o = best as Axis & Pick<Bridge, 'shore'>;
    const wet = groundHeight(o.x, o.z);
    const half = o.shore + 75;
    const post = clamp(o.shore * 0.55, 38, 66);
    let hi = wet;
    for (let w = -o.shore * 0.7; w <= o.shore * 0.7; w += 12) {
      hi = Math.max(hi, groundHeight(...toWorld(o, 0, w)));
    }
    const y = Math.max(wet, hi - 6) + BRIDGE.over;
    const ends = [-1, 1].map((k) => groundHeight(...toWorld(o, 0, k * half)) + 0.5);
    return {
      ...o,
      type: 'bridge',
      cx: -o.tz,
      cz: o.tx,
      g: null,
      half,
      post,
      y,
      ends,
      yaw: 0,
      cars: [],
      side: 0,
    };
  }
  floor(cave: Cave, along: number) {
    const scaled = clamp((along / CAVE.half + 1) / 2, 0, 1) * (CAVE_SECTIONS - 1);
    const section = Math.min(CAVE_SECTIONS - 2, Math.floor(scaled));
    return cave.floor[section] + (cave.floor[section + 1] - cave.floor[section]) * (scaled - section);
  }

  // What is at this point: null for thin air, or how to get away from it.
  hit(point: THREE.Vector3): PassageHit | null {
    for (const passage of this.all) {
      if (!passage.g) {
        continue;
      }
      const [along, across] = toLocal(passage, point.x, point.z);
      if (passage.type === 'cave') {
        if (Math.abs(along) > CAVE.half || Math.abs(across) > CAVE.foot + 12) {
          continue;
        }
        const center = tunnelCenter(passage, along);
        const floor = this.floor(passage, along);
        const top = hillAt(along, across - center * 0.4) + floor - 2;
        if (point.y > top) {
          continue;
        }
        const offset = across - center;
        const roof = roofAt(along, offset);
        if (Math.abs(offset) < tunnelSize(along)[0] && point.y < floor + roof) {
          for (const rock of passage.rocks) {
            if (
              point.y > rock.y0 &&
              point.y < rock.y1 &&
              Math.hypot(point.x - rock.x, point.z - rock.z) <
                rock.r * (rock.down ? (point.y - rock.y0) / rock.len : (rock.y1 - point.y) / rock.len) + 0.7
            ) {
              return { kind: 'rock', o: passage, why: 'Hit a dripstone', rock };
            }
          }
          continue;
        }
        return this.inside === passage
          ? {
              kind: 'wall',
              o: passage,
              why: 'Scraped the cave wall',
              s: along,
              v: offset,
              y: point.y - floor,
              w: tunnelSize(along)[0],
            }
          : {
              kind: 'mountain',
              o: passage,
              why: 'Hit a mountain',
              s: along,
              v: across - center * 0.4,
              over: top - point.y,
              top,
            };
      }
      const sideways = along;
      if (Math.abs(across) > passage.half || Math.abs(sideways) > 12) {
        continue;
      }
      const deck = deckHeight(passage, across);
      if (Math.abs(sideways) < BRIDGE.wide + 0.4 && point.y > deck - 1.6 && point.y < deck + 1.6) {
        return { kind: 'deck', o: passage, why: 'Hit a bridge', deck, below: point.y < deck };
      }
      if (
        Math.abs(Math.abs(across) - passage.post) < 2 &&
        Math.abs(Math.abs(sideways) - 7) < 2 &&
        point.y < passage.y + BRIDGE.tower
      ) {
        return {
          kind: 'pillar',
          o: passage,
          why: 'Hit a bridge tower',
          side: Math.sign(Math.abs(across) - passage.post) * Math.sign(across) || 1,
        };
      }
      for (let q = passage.post + 40; q < passage.shore + 10; q += 40) {
        if (Math.abs(Math.abs(across) - q) < 2 && Math.abs(sideways) < 4 && point.y < deck) {
          return {
            kind: 'pillar',
            o: passage,
            why: 'Hit a bridge pillar',
            side: Math.sign(Math.abs(across) - q) * Math.sign(across) || 1,
          };
        }
      }
      if (
        Math.abs(Math.abs(sideways) - 5.5) < 0.9 &&
        point.y > deck + 3 &&
        point.y < cableHeight(passage, across)
      ) {
        return { kind: 'cable', o: passage, why: 'Flew into a bridge cable' };
      }
    }
    return null;
  }
  // Keeps the camera out of the rock.
  keep(eye: THREE.Vector3) {
    for (const cave of this.all) {
      if (cave.type !== 'cave' || !cave.g) {
        continue;
      }
      const [along, across] = toLocal(cave, eye.x, eye.z);
      if (Math.abs(along) > CAVE.half || Math.abs(across) > CAVE.foot) {
        continue;
      }
      const center = tunnelCenter(cave, along);
      const floor = this.floor(cave, along);
      if (this.inside === cave) {
        const limit = tunnelSize(along)[0] - 2.5;
        const clamped = clamp(across - center, -limit, limit);
        if (clamped !== across - center) {
          [eye.x, eye.z] = toWorld(cave, along, center + clamped);
        }
        eye.y = Math.min(eye.y, floor + roofAt(along, clamped) - 1.8);
      } else {
        const top = floor + hillAt(along, across - center * 0.4);
        if (
          eye.y < top + 3 &&
          !(
            Math.abs(across - center) < tunnelSize(along)[0] && eye.y < floor + roofAt(along, across - center)
          )
        ) {
          eye.y = top + 3;
        }
      }
    }
  }
  tick(dt: number) {
    const { pos, dir, say, sfx, charge, radio } = this.api;
    let now: Cave | null = null;
    for (const o of this.all) {
      const d = Math.hypot(o.x - pos.x, o.z - pos.z);
      const reach = o.type === 'cave' ? 760 : 820;
      if (d > reach + 60) {
        this.drop(o);
        continue;
      }
      if (!o.g) {
        if (d > reach) {
          continue;
        }
        this.show(o);
      }
      const [s, u] = toLocal(o, pos.x, pos.z);
      const ahead = (o.x - pos.x) * dir.x + (o.z - pos.z) * dir.z;
      if (!o.told && d < 400 && ahead > d * 0.7) {
        o.told = true;
        say(
          o.type === 'cave'
            ? 'Cave ahead. Follow the torches, or go over'
            : 'Bridge ahead. Under it, if you dare',
        );
      }
      if (o.type === 'cave') {
        const m = tunnelCenter(o, s);
        const b = this.floor(o, s);
        if (
          Math.abs(s) < CAVE.half &&
          Math.abs(u - m) < tunnelSize(s)[0] + 1 &&
          pos.y < b + roofAt(s, clamp(u - m, -tunnelSize(s)[0] * 0.9, tunnelSize(s)[0] * 0.9)) + 2
        ) {
          now = o;
        }
        if (now === o && this.inside !== o) {
          o.from = Math.sign(s);
          sfx.cave();
          if (!this.told) {
            this.told = true;
            say('Nobody can see you in here. Nobody human');
          }
          for (let i = 0; i < 26; i++) {
            const [x, z] = toWorld(
              o,
              s - o.from * randomBetween(25, 50),
              tunnelCenter(o, s) + randomBetween(-8, 8),
            );
            this.puffs.add(
              x,
              b + randomBetween(9, 18),
              z,
              o.tx * o.from * randomBetween(18, 40) + randomBetween(-9, 9),
              randomBetween(-2, 7),
              o.tz * o.from * randomBetween(18, 40) + randomBetween(-9, 9),
              randomBetween(1.2, 2.4),
              0.55,
              0.4,
              '#0a0c0e',
            );
          }
        }
        if (
          this.inside === o &&
          now !== o &&
          Math.abs(s) > CAVE.half - 6 &&
          Math.sign(s) === -o.from &&
          !o.used
        ) {
          o.used = true;
          this.stats.cave++;
          charge(CAVE.magic);
          sfx.shimmer();
          say('Right through the mountain. A little magic back');
          if (Math.random() < 0.7) {
            radio(
              [
                'It went into the mountain. And came out. Write down "bird".',
                'We lost it. It is inside a rock.',
              ][(Math.random() * 2) | 0],
              'Radar',
            );
          }
        }
        if (d < 330) {
          for (const e of o.eyes) {
            e.t += dt;
            const q = Math.hypot(e.x - pos.x, e.z - pos.z);
            e.m.visible = q > 34 && e.t % 4.3 > 0.18;
          }
        }
        if (d < 260) {
          for (const e of [-1, 1]) {
            for (const k of [-1, 1]) {
              if (Math.random() < dt * 9) {
                const [x, z] = toWorld(o, e * (CAVE.half + 5), k * (CAVE.wide + CAVE.mouth - 1));
                this.puffs.add(
                  x,
                  groundHeight(x, z) + 11,
                  z,
                  randomBetween(-1, 1),
                  randomBetween(4, 8),
                  randomBetween(-1, 1),
                  0.7,
                  0.7,
                  0.1,
                  pickRandom(['#ffb040', '#ff7a28', '#ffe0a0']),
                );
              }
            }
          }
        }
      } else {
        for (const c of o.cars) {
          c.u += c.v * dt;
          if (Math.abs(c.u) > o.half) {
            c.u = -Math.sign(c.v) * o.half;
          }
          const [x, z] = toWorld(o, c.s * 2.4, c.u);
          c.m.position.set(x - o.x, deckHeight(o, c.u) + 0.8, z - o.z);
          c.m.rotation.y = o.yaw + (c.s > 0 ? 0 : HALF_TURN);
          c.m.rotation.z = Math.atan2(deckHeight(o, c.u + c.s) - deckHeight(o, c.u - c.s), 2);
        }
        const side = Math.sign(s);
        if (o.side && side !== o.side && !o.used && Math.abs(u) < o.shore && pos.y < deckHeight(o, u) - 1) {
          o.used = true;
          this.stats.bridge++;
          charge(BRIDGE.magic);
          sfx.shimmer();
          say('Under the bridge. A little magic back');
        }
        o.side = side;
      }
    }
    this.inside = now;
  }
  show(passage: Passage) {
    passage.g = passage.type === 'cave' ? buildCave(passage) : buildBridge(passage);
    this.scene.add(passage.g);
    if (passage.type === 'cave') {
      for (let s = -CAVE.half - 30; s <= CAVE.half + 30; s += 11) {
        const [x, z] = toWorld(passage, s, tunnelCenter(passage, s));
        this.world.clear(x, z, 25);
      }
    } else {
      for (let u = -passage.half; u <= passage.half; u += 11) {
        this.world.clear(...toWorld(passage, 0, u), 12);
      }
    }
  }
  // the way through at the end nearest to a point: where to start and which way to look
  gate(passage: Passage, back: number) {
    const [x, z] = toWorld(passage, -back, 0);
    return {
      x,
      z,
      yaw: Math.atan2(-passage.tz, passage.tx),
      y:
        (passage.type === 'cave' ? this.floor(passage, -CAVE.half) : groundHeight(passage.x, passage.z)) + 11,
    };
  }
  lead(cave: Cave, x: number, z: number, distance: number) {
    const along = toLocal(cave, x, z)[0] + distance;
    return toWorld(cave, along, tunnelCenter(cave, along));
  } // a point further along the tunnel
  draw(g: CanvasRenderingContext2D, X: ToPixel, Y: ToPixel, k: number) {
    for (const o of this.all) {
      const x = X(o.x);
      const y = Y(o.z);
      if (o.type === 'cave') {
        g.fillStyle = '#06090b';
        g.beginPath();
        g.moveTo(x - 9, y + 6);
        g.lineTo(x - 3, y - 8);
        g.lineTo(x + 1, y - 4);
        g.lineTo(x + 4, y - 7);
        g.lineTo(x + 9, y + 6);
        g.fill();
        g.fillStyle = '#a9b7bf';
        g.beginPath();
        g.moveTo(x - 7, y + 5);
        g.lineTo(x - 3, y - 5);
        g.lineTo(x + 1, y - 1);
        g.lineTo(x + 4, y - 4);
        g.lineTo(x + 7, y + 5);
        g.fill();
        g.fillStyle = '#06090b';
        g.beginPath();
        g.arc(x, y + 5, 3, HALF_TURN, 0);
        g.fill();
      } else {
        const l = Math.max(8, (o.half / UNITS_PER_KM) * k);
        g.save();
        g.translate(x, y);
        g.rotate(Math.atan2(o.cz, o.cx));
        for (const [c, e] of [
          ['#06090b', 1.5],
          ['#e8d6a8', 0],
        ] as const) {
          g.fillStyle = c;
          g.fillRect(-l - e, -1 - e, l * 2 + e * 2, 2 + e * 2);
          for (const q of [-0.45, 0.45]) {
            g.fillRect(l * q - 1 - e, -4 - e, 2 + e * 2, 8 + e * 2);
          }
        }
        g.restore();
      }
    }
  }
}
