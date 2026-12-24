import * as THREE from 'three';
import { HAZARDS } from '../config';
import { randomBetween } from '../core/random';
import { groundHeight } from '../world/terrain';
import { drawGoose } from './hazardModels';
import { nearestPart } from './nearestPart';
import type { GameContext } from '../game/GameContext';
import type { Particles } from '../graphics/Particles';

const DAMAGE = 0.09;

interface Goose {
  s: THREE.Sprite;
  on: boolean;
  p: THREE.Vector3;
  vx: number;
  vy: number;
  vz: number;
  /** Seconds since the sleigh hit it, 0 while it still flies. */
  hit: number;
  /** Where in the wing beat it is, so that a flock does not flap in step. */
  ph: number;
  life: number;
}

/** Flocks in a V that cross the path of the sleigh. */
export class Geese {
  private readonly images: THREE.SpriteMaterial[][];
  private readonly birds: Goose[];
  private home = 0;
  private t = 0;
  private next = 11;
  private honk = 0;

  constructor(
    scene: THREE.Scene,
    private readonly puffs: Particles,
    private readonly api: GameContext,
  ) {
    this.images = [false, true].map((flip) =>
      [0, 1, 2, 3].map(
        (pose) => new THREE.SpriteMaterial({ map: drawGoose(pose, flip), alphaTest: 0.5, color: '#8c979c' }),
      ),
    );
    this.birds = Array.from({ length: 33 }, () => {
      const s = new THREE.Sprite(this.images[0][0]);
      s.scale.set(5.4, 4.5, 1);
      s.visible = false;
      scene.add(s);
      return { s, on: false, p: s.position, vx: 0, vy: 0, vz: 0, hit: 0, ph: 0, life: 0 };
    });
  }
  reset() {
    this.home = 0;
    this.t = 0;
    this.next = 11;
    this.birds.forEach((b) => {
      b.on = b.s.visible = false;
    });
  }
  goHome() {
    this.home = 1;
    this.next = 3;
  }
  /** Counts down to the next flock. */
  wait(dt: number) {
    if ((this.next -= dt) < 0) {
      this.flock();
      this.next = randomBetween(...HAZARDS.geeseEvery[this.home]);
    }
  }
  flock() {
    const { pos, dir, speed } = this.api;
    const count = HAZARDS.flock[this.home];
    const yaw = Math.atan2(dir.z, dir.x);
    const side = Math.random() < 0.5 ? 1 : -1;
    const ahead = 300;
    const T = ahead / speed();
    const aim = this.home ? 8 : 14;
    const sp = 21;
    const mx = pos.x + Math.cos(yaw) * ahead + randomBetween(-aim, aim);
    const mz = pos.z + Math.sin(yaw) * ahead + randomBetween(-aim, aim);
    const h = yaw + side * randomBetween(1.2, 2.1);
    const y0 = Math.max(groundHeight(mx, mz) + 9, pos.y + randomBetween(-5, 7)); // where our paths will cross
    const free = this.birds.filter((b) => !b.on).slice(0, count);
    free.forEach((b, i) => {
      const r = Math.ceil(i / 2);
      const q = i % 2 ? 1 : -1;
      b.vx = Math.cos(h) * sp;
      b.vz = Math.sin(h) * sp;
      b.p.set(
        mx - b.vx * T - Math.cos(h) * r * 6 - Math.sin(h) * r * q * 5,
        y0 + randomBetween(-0.6, 0.6) + r * 0.5,
        mz - b.vz * T - Math.sin(h) * r * 6 + Math.cos(h) * r * q * 5,
      );
      b.on = b.s.visible = true;
      b.hit = 0;
      b.ph = randomBetween(0, 3);
      b.life = T + 11;
      b.vy = 0;
    });
    this.honk = 0;
  }

  fly(dt: number) {
    const { pos, dir, sfx } = this.api;
    this.t += dt;
    const rx = -dir.z;
    const rz = dir.x;
    let closest = 1e9;
    for (const b of this.birds) {
      if (!b.on) {
        continue;
      }
      const flip = b.vx * rx + b.vz * rz < 0 ? 1 : 0;
      if (b.hit) {
        b.hit += dt;
        if (b.hit > 0.45) {
          b.vy -= 30 * dt;
          b.p.y += b.vy * dt;
          b.s.material = this.images[((b.hit * 7) | 0) % 2][3];
        }
        if (b.p.y < groundHeight(b.p.x, b.p.z)) {
          this.puffs.burst(b.p, 14, 6, 0.8, 0.5, 0.1, ['#fff', '#dcebf2'], 12);
          b.on = b.s.visible = false;
        }
        continue;
      }
      b.p.x += b.vx * dt;
      b.p.z += b.vz * dt;
      b.p.y += Math.max(0, groundHeight(b.p.x, b.p.z) + 7 - b.p.y) * dt * 2;
      b.life -= dt;
      b.s.material = this.images[flip][[0, 1, 2, 1][(((this.t + b.ph) * 9) | 0) % 4]];
      const d = b.p.distanceTo(pos);
      closest = Math.min(closest, d);
      if (b.life < 0) {
        b.on = b.s.visible = false;
        continue;
      }
      if (d < 12) {
        const n = nearestPart(this.api, b.p);
        if (n.d < 2.5) {
          b.hit = 0.01;
          b.s.material = this.images[flip][3];
          this.puffs.burst(b.p, 30, 9, 1.6, 0.5, 0.15, ['#fff', '#c08a50', '#9a6b3c', '#e9dcc0'], 3);
          this.api.hurt(n.zone, DAMAGE, 'Hit a goose', 'goose');
        }
      }
    }
    if (closest < 170 && (this.honk -= dt) < 0) {
      this.honk = randomBetween(0.35, 1.1);
      sfx.honk();
    }
  }
}
