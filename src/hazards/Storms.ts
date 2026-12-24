import * as THREE from 'three';
import { HAZARDS } from '../config';
import { HALF_PI, clamp } from '../core/math';
import { pickRandom, randomBetween } from '../core/random';
import { groundHeight } from '../world/terrain';
import { cloudGeometry, cloudMaterial, flashingCloudMaterial } from './hazardModels';
import type { GameContext } from '../game/GameContext';
import type { Particles } from '../graphics/Particles';
import type { GroundPoint } from '../core/types';
import type { Chimney } from '../world/chimneys';

const DAMAGE = 0.26;

const REACH = 125;

interface Storm {
  m: THREE.Mesh;
  p: THREE.Vector3;
  /** Seconds until the next bolt. */
  next: number;
  flash: number;
}

interface Bolt {
  g: THREE.Group;
  segs: THREE.Mesh[];
  ring: THREE.Mesh;
  glow: THREE.Mesh;
  /** 0 is not in use, 1 is the warning glow, 2 is the bolt itself. */
  state: number;
  t: number;
  wait: number;
  p: THREE.Vector3;
  /** How high up it starts, and the cloud it comes from. */
  top: number;
  from: Storm | null;
}

/** Thunderclouds, and the lightning that they and the storm fronts throw. */
export class Storms {
  readonly storms: Storm[];
  /** How much the clouds shake the sleigh, from 0 to 1. */
  turbulence = 0;
  private readonly bolts: Bolt[];
  private readonly a = new THREE.Vector3();
  private readonly b = new THREE.Vector3();
  private home = 0;
  private seen: Storm | null = null;

  constructor(
    scene: THREE.Scene,
    private readonly puffs: Particles,
    private readonly api: GameContext,
  ) {
    this.storms = Array.from({ length: HAZARDS.storms }, () => {
      const m = new THREE.Mesh(cloudGeometry, cloudMaterial);
      m.frustumCulled = false;
      scene.add(m);
      return { m, p: m.position, next: 1, flash: 0 };
    });
    const bolt = new THREE.MeshBasicMaterial({ color: '#f4f0ff', fog: false });
    const warn = new THREE.MeshBasicMaterial({
      color: '#b9a8ff',
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
      fog: false,
      blending: THREE.AdditiveBlending,
    });
    this.bolts = Array.from({ length: 4 }, () => {
      const g = new THREE.Group();
      const segs = Array.from({ length: 10 }, () => {
        const m = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), bolt);
        g.add(m);
        return m;
      });
      const ring = new THREE.Mesh(new THREE.RingGeometry(9, 12, 18).rotateX(-HALF_PI), warn);
      const glow = new THREE.Mesh(
        new THREE.CylinderGeometry(1.2, 1.2, 100, 6, 1, true).translate(0, 50, 0),
        warn,
      );
      scene.add(g, ring, glow);
      return { g, segs, ring, glow, t: 0, state: 0, p: new THREE.Vector3(), wait: 0, top: 0, from: null };
    });
  }
  /** Spreads the clouds over the country, away from the start and from the chimneys. */
  reset(list: Chimney[], from: GroundPoint) {
    this.home = 0;
    this.seen = null;
    this.turbulence = 0;
    this.still();
    this.storms.forEach((s, i) => {
      for (let k = 0; k < 60; k++) {
        const x = randomBetween(-1500, 1900);
        const z = randomBetween(-3300, 4300);
        if (
          Math.hypot(x - from.x, z - from.z) > 550 &&
          list.every((c) => Math.hypot(c.x - x, c.z - z) > 260) &&
          this.storms.slice(0, i).every((o) => Math.hypot(o.p.x - x, o.p.z - z) > 520)
        ) {
          this.put(s, x, z);
          break;
        }
        if (k === 59) {
          this.put(s, x, z);
        }
      }
    });
  }
  still() {
    for (const b of this.bolts) {
      b.state = 0;
      b.g.visible = b.ring.visible = b.glow.visible = false;
    }
  }
  put(s: Storm, x: number, z: number) {
    let top = 0;
    for (let i = 0; i < 12; i++) {
      top = Math.max(
        top,
        groundHeight(x + Math.cos(i * 0.52) * (i % 2 ? 90 : 45), z + Math.sin(i * 0.52) * (i % 2 ? 90 : 45)),
      );
    }
    s.p.set(x, top + 52, z);
    s.m.rotation.y = randomBetween(0, 6);
    s.next = randomBetween(0.5, 2);
    s.flash = 0;
    s.m.material = cloudMaterial;
  }

  goHome(from: GroundPoint, to: GroundPoint) {
    this.home = 1;
    const dx = to.x - from.x;
    const dz = to.z - from.z;
    const l = Math.hypot(dx, dz) || 1;
    const usable = Math.max(0, l - 900);
    const n = Math.min(this.storms.length, Math.floor(usable / 450) + 1);
    if (usable < 100) {
      return;
    }
    for (let i = 0; i < n; i++) {
      const k = (450 + (usable * (i + 0.5)) / n) / l;
      const side = randomBetween(-150, 150);
      this.put(this.storms[i], from.x + dx * k - (dz / l) * side, from.z + dz * k + (dx / l) * side);
    }
  }

  tick(dt: number) {
    const { pos, gale, sfx, say } = this.api;
    this.turbulence = 0;
    let close: Storm | null = null;
    let cd = 1e9;
    for (const s of this.storms) {
      s.p.x += gale.x * 0.12 * dt;
      s.p.z += gale.z * 0.12 * dt;
      const d = Math.hypot(s.p.x - pos.x, s.p.z - pos.z);
      s.m.visible = d < 620;
      if (d < cd) {
        cd = d;
        close = s;
      }
      if (s.flash > 0 && (s.flash -= dt) <= 0) {
        s.m.material = cloudMaterial;
      }
      if (d > 620) {
        continue;
      }
      if (Math.random() < dt * 0.35) {
        this.glow(s, 0.1);
      }
    }
    if (!close) {
      return;
    }
    if (cd < 380 && this.seen !== close) {
      this.seen = close;
      say('Thundercloud ahead. Stay under it');
      sfx.thunder(0.3);
    }
    if (cd < REACH + 20) {
      const inside = pos.y > close.p.y - 12;
      this.turbulence = clamp((REACH + 20 - cd) / 70, 0, 1) * (inside ? 1 : 0.4);
      for (let i = 0; i < 2; i++) {
        this.puffs.add(
          pos.x + randomBetween(-40, 40),
          pos.y + randomBetween(5, 25),
          pos.z + randomBetween(-40, 40),
          gale.x * 2,
          -38,
          gale.z * 2,
          0.7,
          0.22,
          0.22,
          '#9fb4d8',
        );
      }
      if ((close.next -= dt) < 0) {
        close.next = randomBetween(...HAZARDS.strikeEvery[this.home]) * (inside ? 0.6 : 1.7);
        this.strike(close.p.y, inside ? 4 : 24, 0.95, close);
      }
    }
    for (const b of this.bolts) {
      if (!b.state) {
        continue;
      }
      b.t -= dt;
      if (b.state === 1) {
        const f = 1 - b.t / b.wait;
        b.glow.scale.x = b.glow.scale.z = 0.3 + f * 0.9;
        b.ring.scale.setScalar(1.6 - f * 0.6);
        b.ring.visible = Math.sin(b.t * 45) > -0.3;
        if (b.t <= 0) {
          b.state = 2;
          b.t = 0.3;
          b.ring.visible = b.glow.visible = false;
          b.g.visible = true;
          this.shape(b);
          if (b.from) {
            this.glow(b.from, 0.3);
          }
          sfx.thunder(1);
          this.puffs.burst(b.p, 40, 16, 0.9, 0.7, 0.1, ['#fff', '#b9a8ff', '#ffe15a'], 14);
          if (Math.hypot(pos.x - b.p.x, pos.z - b.p.z) < 10.5 && pos.y < b.top + 25) {
            this.api.hurt(
              pickRandom(['santa', 'reindeer', 'cargo', 'bow', 'cabin']),
              DAMAGE,
              'Struck by lightning',
              'bolt',
            );
          }
        }
      } else if (b.t <= 0) {
        b.state = 0;
        b.g.visible = false;
      }
    }
  }
  /** A warning glow, then the bolt. spread is how far off the aim may be, top how high up it starts. */
  strike(top: number, spread: number, delay = 0.95, cloud: Storm | null = null) {
    const bolt = this.bolts.find((bolt) => !bolt.state);
    const { pos, dir, speed, drift } = this.api;
    if (!bolt) {
      return;
    }
    bolt.state = 1;
    bolt.t = bolt.wait = delay;
    const lead = speed() * delay;
    bolt.p.set(
      pos.x + dir.x * lead + drift.x * delay + randomBetween(-spread, spread),
      0,
      pos.z + dir.z * lead + drift.z * delay + randomBetween(-spread, spread),
    );
    bolt.p.y = groundHeight(bolt.p.x, bolt.p.z);
    bolt.top = top;
    bolt.from = cloud;
    bolt.ring.position.copy(bolt.p).setY(bolt.p.y + 0.6);
    bolt.glow.position.copy(bolt.p);
    bolt.glow.scale.y = Math.max(0.1, (bolt.top - bolt.p.y) / 100);
    bolt.ring.visible = bolt.glow.visible = true;
  }
  glow(storm: Storm, duration: number) {
    storm.flash = duration;
    storm.m.material = flashingCloudMaterial;
  }
  shape(bolt: Bolt) {
    let x = bolt.p.x;
    let y = bolt.p.y;
    let z = bolt.p.z;
    const count = bolt.segs.length;
    const step = (bolt.top - y) / count;
    bolt.segs.forEach((segment, i) => {
      const X2 = i === count - 1 ? bolt.p.x + randomBetween(-9, 9) : x + randomBetween(-8, 8);
      const Z2 = z + randomBetween(-8, 8);
      const a = this.a.set(x, y, z);
      const c = this.b.set(X2, y + step, Z2);
      segment.position.copy(a).add(c).multiplyScalar(0.5);
      segment.lookAt(c);
      segment.scale.set(0.5 + i * 0.09, 0.5 + i * 0.09, a.distanceTo(c) + 0.4);
      x = X2;
      y += step;
      z = Z2;
    });
  }
}
