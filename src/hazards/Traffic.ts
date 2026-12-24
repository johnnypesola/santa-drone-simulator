import * as THREE from 'three';
import { createJumboJet } from './jumboJet';
import { TRAFFIC } from '../config';
import { randomBetween } from '../core/random';
import { groundHeight } from '../world/terrain';
import { skylineHeight } from '../world/placement';
import { clamp } from '../core/math';
import type { GameContext } from '../game/GameContext';
import type { Particles } from '../graphics/Particles';
import type { ObstacleCourse } from './ObstacleCourse';
import type { Threat, ToPixel } from '../core/types';

const CABIN_ANNOUNCEMENTS = [
  'Flight 404 here. There is a sleigh in front of us. It has not paid for a seat.',
  'Passengers on the left can see Santa. Photos are four euros.',
  'We are landing near Helsinki. It says Helsinki on the ticket. It is Tampere.',
  'We do not carry reindeer. Not as hand luggage.',
  'We are on time. That is an error, please ignore it.',
];

interface Plane {
  m: THREE.Group;
  p: THREE.Vector3;
  v: THREE.Vector3;
  on: boolean;
  /** 0 is far away, 1 has been announced, 2 has roared past. */
  near: number;
  t: number;
  /** Height above the ground and the houses. */
  alt: number;
}

/** Brianair jumbo jets. They never turn for anybody. */
export class Traffic {
  puffs: Particles;
  course: ObstacleCourse;
  api: GameContext;
  line: number;
  planes: Plane[];
  home = 0;
  next = 0;
  wake = 0;

  constructor(scene: THREE.Scene, puffs: Particles, course: ObstacleCourse, api: GameContext) {
    this.puffs = puffs;
    this.course = course;
    this.api = api;
    this.line = 0;
    this.planes = [0, 1, 2].map(() => {
      const m = createJumboJet();
      scene.add(m);
      return { m, p: m.position, v: new THREE.Vector3(), on: false, near: 0, t: 0, alt: 0 };
    });
    this.reset();
  }
  reset() {
    this.home = 0;
    this.next = TRAFFIC.first;
    this.wake = 0;
    this.still();
  }
  still() {
    this.wake = 0;
    for (const s of this.planes) {
      s.on = s.m.visible = false;
    }
  }
  goHome() {
    this.home = 1;
    this.next = Math.min(this.next, 12);
  }
  send() {
    const plane = this.planes.find((q) => !q.on);
    const { pos, dir, speed } = this.api;
    if (!plane) {
      return;
    }
    const heading = Math.atan2(dir.z, dir.x);
    const arrival = 9;
    const side = Math.random() < 0.5 ? 1 : -1;
    const course =
      heading + side * (Math.random() < 0.4 ? randomBetween(2.75, 3.05) : randomBetween(1.2, 2.3));
    const ahead = speed() * arrival;
    plane.on = plane.m.visible = true;
    plane.near = 0;
    plane.t = 0;
    plane.v.set(Math.cos(course), 0, Math.sin(course)).multiplyScalar(TRAFFIC.speed);
    plane.p.set(
      pos.x + Math.cos(heading) * ahead - plane.v.x * arrival,
      0,
      pos.z + Math.sin(heading) * ahead - plane.v.z * arrival,
    );
    plane.alt = Math.max(32, pos.y - groundHeight(pos.x, pos.z) + randomBetween(-6, 12));
    plane.p.y = this.floor(plane) + plane.alt;
    plane.m.rotation.set(0, Math.atan2(-plane.v.z, plane.v.x), 0);
  }
  floor(plane: Plane) {
    let highest = 0;
    for (let i = -1; i < 15; i++) {
      const x = plane.p.x + plane.v.x * i * 0.5;
      const z = plane.p.z + plane.v.z * i * 0.5;
      highest = Math.max(highest, (i < 7 ? groundHeight(x, z) : 0) + skylineHeight(x, z));
    }
    return highest;
  }
  tick(dt: number, calm: boolean) {
    const { pos, dir, hurt, knock, sfx, say, radio, clock } = this.api;
    this.wake = 0;
    if (!calm && (this.next -= dt) < 0) {
      this.next = randomBetween(...TRAFFIC.every[this.home]);
      this.send();
    }
    for (const plane of this.planes) {
      if (!plane.on) {
        continue;
      }
      plane.t += dt;
      plane.p.addScaledVector(plane.v, dt);
      const wantedHeight = this.floor(plane) + plane.alt;
      const climb = clamp((wantedHeight - plane.p.y) * 0.6, -5, 17);
      plane.p.y += climb * dt;
      plane.m.rotation.z = climb / TRAFFIC.speed;
      plane.m.rotation.x = Math.sin(plane.t * 0.7) * 0.03;
      plane.m.userData.nav.forEach((light: THREE.Object3D, i: number) => {
        light.visible = i < 3 || clock() % 1.1 < 0.2;
      });
      const ux = plane.v.x / TRAFFIC.speed;
      const uz = plane.v.z / TRAFFIC.speed;
      const distance = plane.p.distanceTo(pos);
      const away = (pos.x - plane.p.x) * ux + (pos.z - plane.p.z) * uz < -60;
      if ((away && distance > 420) || distance > 900) {
        plane.on = plane.m.visible = false;
        continue;
      }
      if (distance < 330 && !plane.near) {
        plane.near = 1;
        say('Brianair. It will not turn for you');
        if (Math.random() < 0.75) {
          radio(CABIN_ANNOUNCEMENTS[this.line++ % CABIN_ANNOUNCEMENTS.length], 'Brianair');
        }
        sfx.jumbo(0.7);
      }
      if (distance < 90 && plane.near === 1) {
        plane.near = 2;
        sfx.jumbo(1.2);
      }
      if (Math.random() < dt * 30) {
        for (const side of [-1, 1]) {
          this.puffs.add(
            plane.p.x - ux * 12 - uz * side * 21,
            plane.p.y - 4,
            plane.p.z - uz * 12 + ux * side * 21,
            0,
            0,
            0,
            2.6,
            0.9,
            2,
            '#59646a',
          );
        }
      }
      for (const [forward, up] of [
        [4.4, 1.2],
        [0.6, 1.2],
        [-4, 1],
      ]) {
        const x = pos.x + dir.x * forward - plane.p.x;
        const z = pos.z + dir.z * forward - plane.p.z;
        const y = pos.y + dir.y * forward + up - plane.p.y;
        const along = x * ux + z * uz;
        const across = -x * uz + z * ux;
        const sideways = Math.abs(across);
        const wing = 11 - (sideways - 3) * 0.72;
        const bodyHit = Math.abs(along) < TRAFFIC.half && Math.hypot(across, y) < 5.4;
        const wingHit =
          sideways < TRAFFIC.span && along < wing + 1 && along > wing - 14 && Math.abs(y + 1.8) < 1.7;
        const engineHit =
          Math.min(Math.hypot(sideways - 12, y + 4), Math.hypot(sideways - 21, y + 4)) < 2.6 &&
          along < 8 &&
          along > -7;
        const tailHit = along < -26 && along > -40 && sideways < 1.6 && y > 0 && y < 16;
        if (bodyHit || wingHit || engineHit || tailHit) {
          hurt(forward > 0 ? 'reindeer' : 'cabin', TRAFFIC.dmg, 'Hit a Brianair jumbo jet', 'blast');
          knock(across > 0 ? 1 : -1);
          pos.y += y < -1 ? -5 : 5;
          break;
        }
        if (along < -30 && along > -190 && sideways < 24 && Math.abs(y) < 15) {
          this.wake = Math.max(this.wake, 1 - (-along - 30) / 170);
        }
      }
    }
  }
  threats(): Threat[] {
    return this.planes
      .filter(
        (plane) =>
          plane.on &&
          plane.p.distanceTo(this.api.pos) < 330 &&
          plane.p.distanceTo(this.api.pos) > 130 &&
          (this.api.pos.x - plane.p.x) * plane.v.x + (this.api.pos.z - plane.p.z) * plane.v.z > -900,
      )
      .map((plane) => ({ p: plane.p, state: 'aim' }));
  }
  draw(ctx: CanvasRenderingContext2D, toX: ToPixel, toY: ToPixel) {
    for (const plane of this.planes) {
      if (plane.on) {
        ctx.save();
        ctx.translate(toX(plane.p.x), toY(plane.p.z));
        ctx.rotate(Math.atan2(plane.v.z, plane.v.x));
        for (const [color, border] of [
          ['#06090b', 1.4],
          ['#a6e04a', 0],
        ] as const) {
          ctx.fillStyle = color;
          ctx.fillRect(-7 - border, -1.5 - border, 14 + border * 2, 3 + border * 2);
          ctx.fillRect(-2 - border, -6 - border, 4 + border * 2, 12 + border * 2);
        }
        ctx.restore();
      }
    }
  }
}
