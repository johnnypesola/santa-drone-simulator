import * as THREE from 'three';
import { AURORA } from '../config';
import { applyPs1Look } from '../graphics/ps1';
import { randomBetween } from '../core/random';
import { groundHeight } from '../world/terrain';
import { UNITS_PER_KM } from '../world/geo';
import type { GameContext } from '../game/GameContext';
import type { Particles } from '../graphics/Particles';
import type { ObstacleCourse } from './ObstacleCourse';
import type { GroundPoint, ToPixel } from '../core/types';

const SEGMENTS = 40;

const curtainBend = (along: number, time: number) =>
  Math.sin(along * 0.045 + time * 0.5) * 9 + Math.sin(along * 0.11 - time * 0.8) * 4;

function createCurtain() {
  const positions: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  for (let i = 0; i <= SEGMENTS; i++) {
    const u = ((i / SEGMENTS) * 2 - 1) * AURORA.half;
    const envelope = Math.sin((i / SEGMENTS) * Math.PI) ** 0.6;
    [
      [0, 0.05, 0.5, 0.3],
      [0.12, 0.22, 1, 0.55],
      [0.55, 0.1, 0.5, 0.42],
      [1, 0.06, 0.02, 0.1],
    ].forEach(([y, r, g, b]) => {
      positions.push(u, y * AURORA.tall, 0);
      const k = envelope * (y === 1 ? 0.1 : 1) * (0.65 + 0.35 * Math.sin(i * 1.7));
      colors.push(r * k, g * k, b * k);
    });
    if (i < SEGMENTS) {
      for (let q = 0; q < 3; q++) {
        const a = i * 4 + q;
        indices.push(a, a + 4, a + 1, a + 1, a + 4, a + 5);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  g.setIndex(indices);
  const mesh = new THREE.Mesh(
    g,
    applyPs1Look(
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        fog: false,
        side: THREE.DoubleSide,
      }),
      0,
    ),
  );
  mesh.frustumCulled = false;
  mesh.visible = false;
  return mesh;
}

interface Curtain extends GroundPoint {
  /** Height of the lower edge. */
  y: number;
  /** Which way it runs, as an angle and as a direction. */
  a: number;
  cx: number;
  cz: number;
  /** Magic it still has; below zero it is fading. */
  left: number;
  /** Distance to the sleigh. */
  d: number;
}

/** Northern lights: flying through them gives magic. */
export class Aurora {
  puffs: Particles;
  course: ObstacleCourse;
  api: GameContext;
  all: Curtain[];
  t: number;
  chime: number;
  inside: boolean;
  pool: { m: ReturnType<typeof createCurtain>; o: Curtain | null }[];
  told = false;

  constructor(scene: THREE.Scene, puffs: Particles, course: ObstacleCourse, api: GameContext) {
    this.puffs = puffs;
    this.course = course;
    this.api = api;
    this.all = [];
    this.t = 0;
    this.chime = 0;
    this.inside = false;
    this.pool = [0, 1].map(() => {
      const m = createCurtain();
      scene.add(m);
      return { m, o: null };
    });
  }
  reset() {
    this.all = [];
    this.inside = false;
    this.told = false;
    for (const s of this.pool) {
      s.o = null;
      s.m.visible = false;
    }
  }
  leg(from: GroundPoint, to: GroundPoint) {
    const p = this.api.pos;
    this.all = this.all.filter((o) => Math.hypot(o.x - p.x, o.z - p.z) < 300);
    const dx = to.x - from.x;
    const dz = to.z - from.z;
    const length = Math.hypot(dx, dz) || 1;
    for (
      let distance = randomBetween(380, 1000);
      distance < length - 330;
      distance += randomBetween(...AURORA.gap)
    ) {
      for (let n = 0; n < 7; n++) {
        const along = distance + n * 45;
        const across = randomBetween(-60, 60);
        const a = Math.atan2(dz, dx) + randomBetween(-0.5, 0.5);
        const curtain: Curtain = {
          x: from.x + (dx / length) * along - (dz / length) * across,
          z: from.z + (dz / length) * along + (dx / length) * across,
          y: 0,
          a,
          cx: Math.cos(a),
          cz: Math.sin(a),
          left: AURORA.hold,
          d: 0,
        };
        if (
          this.course.plan.some(
            (q) => q.type !== 'line' && Math.abs(this.course.local(q, curtain.x, curtain.z)[1]) < 230,
          )
        ) {
          continue;
        }
        let highest = 0;
        for (let u = -100; u <= 100; u += 20) {
          highest = Math.max(highest, groundHeight(curtain.x + curtain.cx * u, curtain.z + curtain.cz * u));
        }
        curtain.y = highest + AURORA.base;
        this.all.push(curtain);
        break;
      }
    }
  }
  tick(dt: number) {
    const { pos, sfx, say } = this.api;
    this.t += dt;
    this.inside = false;
    for (const slot of this.pool) {
      if (slot.o && (!this.all.includes(slot.o) || slot.o.left <= -20 || slot.o.d > 720)) {
        slot.o = null;
        slot.m.visible = false;
      }
    }
    for (const curtain of this.all) {
      const dx = pos.x - curtain.x;
      const dz = pos.z - curtain.z;
      const distance = (curtain.d = Math.hypot(dx, dz));
      if (distance > 700 || curtain.left <= -20) {
        continue;
      }
      let slot = this.pool.find((q) => q.o === curtain);
      if (!slot) {
        slot = this.pool.find((q) => !q.o);
        if (!slot) {
          continue;
        }
        slot.o = curtain;
        slot.m.visible = true;
        slot.m.position.set(curtain.x, curtain.y, curtain.z);
        slot.m.rotation.y = -curtain.a;
      }
      const points = slot.m.geometry.attributes.position;
      for (let i = 0; i < points.count; i++) {
        points.setZ(i, curtainBend(points.getX(i), this.t) + points.getY(i) * 0.12);
      }
      points.needsUpdate = true;
      if (curtain.left <= 0) {
        curtain.left -= dt * 6;
      }
      slot.m.material.color.setScalar(
        Math.max(0, Math.min(1, (690 - distance) / 260)) *
          (curtain.left > 0
            ? 0.36 + (0.24 * curtain.left) / AURORA.hold
            : Math.max(0, 0.36 + curtain.left / 55)) *
          (0.9 + 0.1 * Math.sin(this.t * 3)),
      );
      const along = dx * curtain.cx + dz * curtain.cz;
      const across = -dx * curtain.cz + dz * curtain.cx;
      const y = pos.y + 1 - curtain.y;
      if (distance < 340 && !this.told) {
        this.told = true;
        say('Northern lights. There is magic up there, and radar');
      }
      if (
        curtain.left > 0 &&
        Math.abs(along) < AURORA.half &&
        Math.abs(across - curtainBend(along, this.t) - y * 0.12) < AURORA.wide &&
        y > -4 &&
        y < AURORA.tall
      ) {
        this.inside = true;
        const gain = Math.min(curtain.left, AURORA.rate * dt);
        curtain.left -= gain;
        this.api.charge(gain);
        if (curtain.left <= 0) {
          say('The lights have gone out');
        }
        if ((this.chime -= dt) < 0) {
          this.chime = 0.22;
          sfx.shimmer();
        }
        for (let i = 0; i < 2; i++) {
          this.puffs.add(
            pos.x + randomBetween(-7, 7),
            pos.y + randomBetween(-2, 6),
            pos.z + randomBetween(-7, 7),
            0,
            randomBetween(-3, 3),
            0,
            0.9,
            0.35,
            0.05,
            ['#7dffb0', '#b8ffd8', '#a88ad8'][(Math.random() * 3) | 0],
          );
        }
      }
    }
  }
  draw(ctx: CanvasRenderingContext2D, toX: ToPixel, toY: ToPixel, scale: number) {
    for (const curtain of this.all) {
      if (curtain.left <= 0) {
        continue;
      }
      const halfLength = Math.max(7, (AURORA.half / UNITS_PER_KM) * scale);
      ctx.save();
      ctx.translate(toX(curtain.x), toY(curtain.z));
      ctx.rotate(curtain.a);
      for (const [color, width] of [
        ['#06090b', 6],
        ['#4fe08c', 3],
      ] as const) {
        ctx.strokeStyle = color;
        ctx.lineWidth = width;
        ctx.beginPath();
        for (let i = -6; i <= 6; i++) {
          ctx.lineTo((i / 6) * halfLength, Math.sin(i * 1.2) * 2.5);
        }
        ctx.stroke();
      }
      ctx.restore();
    }
  }
}
