import * as THREE from 'three';
import { HAZARDS } from '../config';
import { randomBetween } from '../core/random';
import { groundHeight } from '../world/terrain';
import { createWitch } from './hazardModels';
import { nearestPart } from './nearestPart';
import type { GameContext } from '../game/GameContext';
import type { Particles } from '../graphics/Particles';
import type { Threat } from '../core/types';

const TURNS_TO_SHAKE_OFF = 7; // turns, left and right, to throw a witch off

const DAMAGE = 0.16;

interface Witch {
  m: THREE.Group;
  on: boolean;
  p: THREE.Vector3;
  v: THREE.Vector3;
  state: 'come' | 'aim' | 'swoop' | 'hold' | 'leave';
  /** Seconds in this state. */
  time: number;
  /** Which side of the sleigh she flies on, -1 or 1. */
  side: number;
  /** Swoops she has left. */
  left: number;
  bumped: boolean;
  // While she holds on: where she sits, turns made to shake her off, and the way the last one went.
  seat: number;
  pull: number;
  dirn: number;
}

/** Rare. They fly alongside, swoop, and sometimes grab hold of the sleigh. */
export class Witches {
  /** The witch that has hold of the sleigh. */
  holder: Witch | null = null;
  private readonly witches: Witch[];
  private readonly a = new THREE.Vector3();
  private readonly b = new THREE.Vector3();
  private home = 0;
  private t = 0;
  private next = 0;
  private met = 0;

  constructor(
    scene: THREE.Scene,
    private readonly puffs: Particles,
    private readonly api: GameContext,
  ) {
    this.witches = [0, 1, 2].map(() => {
      const m = createWitch();
      scene.add(m);
      return {
        m,
        on: false,
        p: m.position,
        v: new THREE.Vector3(),
        state: 'come',
        time: 0,
        side: 1,
        left: 0,
        bumped: false,
        seat: 0,
        pull: 0,
        dirn: 0,
      };
    });
  }
  reset() {
    this.home = 0;
    this.t = 0;
    this.next = randomBetween(...HAZARDS.witchFirst);
    this.met = 0;
    this.still();
  }
  goHome() {
    this.home = 1;
    this.next = randomBetween(...HAZARDS.witchHome);
  }
  still() {
    this.holder = null;
    for (const w of this.witches) {
      w.on = w.m.visible = false;
    }
  }
  /** Counts down to the next witch. */
  wait(dt: number) {
    if ((this.next -= dt) < 0) {
      this.next = randomBetween(...HAZARDS.witchEvery);
      if (this.met < HAZARDS.witches[this.home] && !this.witches.some((w) => w.on)) {
        this.summon();
      }
    }
  }
  summon() {
    const witch = this.witches.find((witch) => !witch.on);
    const { pos, dir } = this.api;
    if (!witch) {
      return;
    }
    this.met++;
    const side = Math.random() < 0.5 ? 1 : -1;
    const angle = Math.atan2(dir.z, dir.x) + side * randomBetween(0.5, 1);
    witch.on = witch.m.visible = true;
    witch.side = side;
    witch.state = 'come';
    witch.time = 0;
    witch.left = HAZARDS.swoops[this.home];
    witch.p.set(pos.x + Math.cos(angle) * 260, pos.y + randomBetween(20, 45), pos.z + Math.sin(angle) * 260);
    witch.v.set(0, 0, 0);
    this.api.sfx.cackle(0.5);
    this.api.say('Something is laughing up there');
  }

  fly(dt: number, calm: boolean) {
    const { pos, dir, sfx, speed, drift } = this.api;
    this.t += dt;
    for (const w of this.witches) {
      if (!w.on) {
        continue;
      }
      w.time += dt;
      const t = this.a;
      const right = this.b.set(-dir.z, 0, dir.x);
      const d = w.p.distanceTo(pos);
      let sp = 58;
      let turn = 2.4;
      if (w.state === 'hold') {
        // she hangs on and tears at the sleigh until shaken off
        const ix = this.api.steer();
        const s = Math.abs(ix) > 0.45 ? Math.sign(ix) : 0;
        if (s && s !== w.dirn) {
          w.dirn = s;
          w.pull++;
          sfx.creak();
        }
        t.set(w.seat, 2.1 + Math.sin(w.time * 9) * 0.15, w.pull % 2 ? 0.5 : -0.5);
        this.api.model.localToWorld(t);
        w.p.copy(t);
        w.m.rotation.set(
          Math.sin(w.time * 13) * 0.3 + (w.pull % 2 ? 0.5 : -0.5),
          this.api.model.rotation.y + Math.PI + Math.sin(w.time * 7) * 0.4,
          0.5,
        );
        this.api.tear(dt);
        w.v.copy(dir).multiplyScalar(speed());
        if (w.pull >= TURNS_TO_SHAKE_OFF || w.time > 7 || !this.api.alive()) {
          this.holder = null;
          w.state = 'leave';
          w.time = 0;
          w.v.addScaledVector(right, w.dirn * -40 || 30);
          w.v.y -= 10;
          if (this.api.alive()) {
            this.api.say(w.pull >= TURNS_TO_SHAKE_OFF ? 'She lost her grip' : 'She let go');
            sfx.swoop();
          }
        }
        continue;
      }
      if (calm && w.state !== 'leave') {
        w.state = 'leave';
      }
      if (w.state === 'come') {
        t.copy(pos)
          .addScaledVector(dir, 34)
          .addScaledVector(right, w.side * 40);
        t.y += 13 + Math.sin(w.time * 2) * 3;
        if (w.p.distanceTo(t) < 30) {
          sp = speed() + 6;
        }
        if (w.time > 3 && d < 75) {
          w.state = 'aim';
          w.time = 0;
          sfx.cackle(1);
        }
        if (w.time > 14) {
          w.state = 'leave';
        }
      } else if (w.state === 'aim') {
        t.copy(pos)
          .addScaledVector(dir, 40)
          .addScaledVector(right, w.side * 34);
        t.y += 12;
        sp = speed() + 10;
        if (w.time > 1.1) {
          w.state = 'swoop';
          w.time = 0;
          const target = pos.clone().addScaledVector(dir, speed() * 0.62 + 3);
          target.x += drift.x * 0.5;
          target.z += drift.z * 0.5;
          target.y += 1;
          w.v.subVectors(target, w.p).setLength(HAZARDS.swoopSpeed[this.home] * this.api.pace());
          sfx.swoop();
        }
      } else if (w.state === 'swoop') {
        sp = HAZARDS.swoopSpeed[this.home] * this.api.pace();
        turn = 0.22;
        t.copy(pos).addScaledVector(dir, 4);
        if (w.time > 1.5) {
          w.state = --w.left > 0 ? 'come' : 'leave';
          w.side *= -1;
          w.time = 0;
        }
        const n = nearestPart(this.api, this.b.copy(w.p).setY(w.p.y + 1));
        if (n.d < 2.8 && !w.bumped) {
          w.bumped = true;
          this.api.hurt(n.zone, DAMAGE, 'Rammed by a witch', 'witch');
          if (Math.random() < 0.65 && !this.holder && this.api.grabbed()) {
            this.holder = w;
            w.state = 'hold';
            w.time = 0;
            w.pull = 0;
            w.dirn = 0;
            w.seat = this.api.model.children.length ? randomBetween(-4.6, -3.2) : -4;
            this.api.sfx.grab();
            sfx.cackle(1);
            continue;
          }
          this.api.knock(w.side);
          this.puffs.burst(w.p, 34, 9, 1, 0.5, 0.1, ['#4a2a6a', '#7fbf5a', '#c79a4a', '#1d1826'], 6);
          w.state = --w.left > 0 ? 'come' : 'leave';
          w.time = 0;
        }
      }
      if (w.state !== 'swoop') {
        w.bumped = false;
      }
      if (w.state === 'leave') {
        t.copy(w.p).addScaledVector(right, w.side * 100);
        t.y += 60;
        if (d > 330 || w.time > 9) {
          w.on = w.m.visible = false;
          continue;
        }
      }
      t.sub(w.p);
      if (t.lengthSq() > 0.01) {
        t.setLength(sp);
        w.v.lerp(t, Math.min(1, dt * turn));
      }
      w.p.addScaledVector(w.v, dt);
      w.p.y = Math.max(w.p.y, groundHeight(w.p.x, w.p.z) + 3);
      const h = Math.hypot(w.v.x, w.v.z);
      w.m.rotation.set(Math.sin(this.t * 3) * 0.12, Math.atan2(-w.v.z, w.v.x), Math.atan2(w.v.y, h) * 0.8);
      if (Math.random() < dt * 26) {
        this.puffs.add(
          w.p.x - w.v.x * 0.06,
          w.p.y,
          w.p.z - w.v.z * 0.06,
          0,
          -1,
          0,
          0.9,
          0.35,
          0.05,
          w.state === 'swoop' ? '#ff5ad0' : '#7a4ab0',
        );
      }
    }
  }
  /** Where the witches in the air are. */
  positions() {
    return this.witches.filter((witch) => witch.on).map((witch) => witch.p);
  }
  /** For the warnings at the edge of the screen and the maps. */
  threats(): Threat[] {
    return this.witches.filter((witch) => witch.on && (witch.state === 'aim' || witch.state === 'swoop'));
  }
}
