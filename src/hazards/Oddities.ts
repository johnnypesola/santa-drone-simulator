import * as THREE from 'three';
import { applyPs1Look, matteMaterial } from '../graphics/ps1';
import {
  basketGeometry,
  createSaucer,
  envelopeGeometries,
  flameGeometry,
  flameMaterial,
} from './oddityModels';
import { randomBetween } from '../core/random';
import { ODDITIES } from '../config';
import { cityAt } from '../world/cities';
import { groundHeight } from '../world/terrain';
import { clamp } from '../core/math';
import type { GameContext } from '../game/GameContext';
import type { Particles } from '../graphics/Particles';
import type { ObstacleCourse } from './ObstacleCourse';
import type { GroundPoint, Threat, ToPixel } from '../core/types';

/** Where a balloon hangs. It keeps this while the sleigh is too far away to see it. */
interface BalloonSite extends GroundPoint {
  alt: number;
  /** Seconds until the burner is lit; below zero it burns. */
  burn: number;
  was: boolean;
  k: number;
  hit: boolean;
}

interface Balloon {
  m: THREE.Group;
  bag: THREE.Mesh;
  fire: THREE.Mesh;
  mat: THREE.MeshLambertMaterial;
  p: THREE.Vector3;
  site: BalloonSite | null;
}

interface Ufo {
  m: THREE.Group;
  p: THREE.Vector3;
  v: THREE.Vector3;
  on: boolean;
  state: 'hunt' | 'leave';
  t: number;
  /** Seconds until the beam works again. */
  rest: number;
}

/** Hot air balloons, and one round visitor. */
export class Oddities {
  puffs: Particles;
  course: ObstacleCourse;
  api: GameContext;
  v: THREE.Vector3;
  balloons: Balloon[];
  ufo: Ufo;
  home = 0;
  sites: BalloonSite[] = [];
  seen = 0;
  nextUfo = 0;
  told: { balloon?: boolean; sorry?: boolean } = {};
  hum = 0;
  held = 0;
  near = 0;

  constructor(scene: THREE.Scene, puffs: Particles, course: ObstacleCourse, api: GameContext) {
    this.puffs = puffs;
    this.course = course;
    this.api = api;
    this.v = new THREE.Vector3();
    this.balloons = Array.from({ length: 9 }, (_, i) => {
      const mat = applyPs1Look(
        new THREE.MeshLambertMaterial({
          vertexColors: true,
          side: THREE.DoubleSide,
          emissive: '#ff8a30',
          emissiveIntensity: 0,
        }),
      );
      const m = new THREE.Group();
      const bag = new THREE.Mesh(envelopeGeometries[i % 5], mat);
      const fire = new THREE.Mesh(flameGeometry, flameMaterial);
      m.add(bag, new THREE.Mesh(basketGeometry, matteMaterial), fire);
      m.visible = false;
      scene.add(m);
      return { m, bag, fire, mat, p: m.position, site: null };
    });
    const m = createSaucer();
    scene.add(m);
    this.ufo = { m, p: m.position, v: new THREE.Vector3(), on: false, state: 'hunt', t: 0, rest: 0 };
    this.reset();
  }
  reset() {
    this.home = 0;
    this.sites = [];
    this.seen = 0;
    this.nextUfo = randomBetween(...ODDITIES.ufoFirst);
    this.told = {};
    this.hum = 0;
    this.still();
  }
  still() {
    this.held = 0;
    this.ufo.on = this.ufo.m.visible = false;
    for (const b of this.balloons) {
      b.site = null;
      b.m.visible = false;
    }
  }
  goHome() {
    this.home = 1;
    this.nextUfo = randomBetween(...ODDITIES.ufoHome);
  }

  // Balloons hang about along each leg, never at either end and never where another obstacle already asks for a manoeuvre.
  leg(from: GroundPoint, to: GroundPoint, home: number) {
    this.sites = this.sites.filter(
      (site) => Math.hypot(site.x - this.api.pos.x, site.z - this.api.pos.z) < 330,
    );
    const dx = to.x - from.x;
    const dz = to.z - from.z;
    const length = Math.hypot(dx, dz) || 1;
    for (
      let distance = randomBetween(330, 560);
      distance < length - 340;
      distance += randomBetween(...ODDITIES.balloonGap[home])
    ) {
      const count = Math.round(randomBetween(...ODDITIES.bunch[home]));
      const offset = randomBetween(-50, 50);
      for (let i = 0; i < count; i++) {
        for (let k = 0; k < 6; k++) {
          const along = distance + randomBetween(-70, 70) + k * 25;
          const across = offset + (i - (count - 1) / 2) * 62 + randomBetween(-14, 14);
          const x = from.x + (dx / length) * along - (dz / length) * across;
          const z = from.z + (dz / length) * along + (dx / length) * across;
          if (
            cityAt(x, z) ||
            this.course.plan.some((q) => Math.abs(this.course.local(q, x, z)[1]) < 170) ||
            this.sites.some((q) => Math.hypot(q.x - x, q.z - z) < 42)
          ) {
            continue;
          }
          this.sites.push({
            x,
            z,
            alt: randomBetween(...ODDITIES.height),
            burn: randomBetween(0, 5),
            k: 0,
            was: false,
            hit: false,
          });
          break;
        }
      }
    }
  }
  tickBalloons(dt: number) {
    const { pos, dir, gale, sfx, say, hurt, knock } = this.api;
    for (const site of this.sites) {
      site.x += gale.x * 0.35 * dt;
      site.z += gale.z * 0.35 * dt;
      const distance = Math.hypot(site.x - pos.x, site.z - pos.z);
      let balloon = this.balloons.find((b) => b.site === site);
      if (distance > 520) {
        if (balloon) {
          balloon.site = null;
          balloon.m.visible = false;
        }
        continue;
      }
      if (!balloon) {
        balloon = this.balloons.find((b) => !b.site);
        if (!balloon) {
          continue;
        }
        balloon.site = site;
        balloon.m.visible = true;
        balloon.m.rotation.y = randomBetween(0, 6);
        balloon.p.set(site.x, groundHeight(site.x, site.z) + site.alt, site.z);
        site.k = randomBetween(0, 6);
      }
      if ((site.burn -= dt) < -ODDITIES.burn) {
        site.burn = randomBetween(...ODDITIES.burnEvery);
      }
      const lit = site.burn < 0 && !site.hit;
      if (lit && !site.was && distance < 300) {
        sfx.burner(clamp(1 - distance / 310, 0.08, 1));
      }
      site.was = lit;
      balloon.fire.visible = lit && Math.random() < 0.85;
      balloon.mat.emissiveIntensity +=
        ((lit ? 0.62 : 0) - balloon.mat.emissiveIntensity) * Math.min(1, dt * 7);
      if (site.hit) {
        site.alt = Math.max(24, site.alt - dt * 5);
      }
      balloon.bag.scale.x = balloon.bag.scale.z = site.hit
        ? Math.max(0.72, balloon.bag.scale.x - dt * 0.04)
        : 1;
      const highestGround = Math.max(
        groundHeight(site.x, site.z),
        groundHeight(site.x + gale.x * 3, site.z + gale.z * 3),
      );
      balloon.p.x = site.x;
      balloon.p.z = site.z;
      balloon.p.y += (highestGround + site.alt - balloon.p.y) * Math.min(1, dt * 0.8);
      balloon.m.rotation.z = Math.sin((site.k += dt * 0.7)) * 0.04;
      if (distance < 300 && !this.told.balloon && dir.x * (site.x - pos.x) + dir.z * (site.z - pos.z) > 0) {
        this.told.balloon = true;
        say('Hot air balloons. They only show when they burn');
      }
      if (site.hit || distance > 20) {
        continue;
      }
      for (const forward of [4.4, 0.5, -4]) {
        const x = pos.x + dir.x * forward - balloon.p.x;
        const y = pos.y + dir.y * forward + 1 - balloon.p.y;
        const z = pos.z + dir.z * forward - balloon.p.z;
        const radius = Math.hypot(x, z);
        const hitsBag = Math.hypot(radius, (y - 1) * 0.86) < 11.4;
        const hitsBasket = y < -13 && y > -22.6 && radius < 3.6;
        if (!hitsBag && !hitsBasket) {
          continue;
        }
        site.hit = true;
        hurt(
          forward > 0 ? 'reindeer' : 'cabin',
          ODDITIES.dmgBalloon,
          hitsBasket ? 'Hit a balloon basket' : 'Hit a hot air balloon',
          'balloon',
        );
        knock(x * dir.z - z * dir.x > 0 ? -1 : 1);
        if (!this.told.sorry) {
          this.told.sorry = true;
          this.api.radio(
            'This is a balloon. We have been hit by reindeer. We are fine, and we are furious.',
            'Balloon',
          );
        }
        break;
      }
    }
  }

  // It finds you, parks above you and lifts you up to where the radar is. It is slow to turn: that is the way out.
  arrive() {
    const ufo = this.ufo;
    const { pos, dir, say, sfx, radio } = this.api;
    const angle = Math.atan2(dir.z, dir.x) + randomBetween(-0.5, 0.5);
    this.seen++;
    ufo.on = ufo.m.visible = true;
    ufo.t = ufo.rest = 0;
    ufo.state = 'hunt';
    ufo.p.set(pos.x + Math.cos(angle) * 330, pos.y + 150, pos.z + Math.sin(angle) * 330);
    ufo.v.set(0, 0, 0);
    this.held = 0;
    say('That is not a drone either');
    radio(
      [
        'There is nothing there. Repeat, there is nothing there. Look away.',
        'We have a round one. Do not write that down.',
      ][this.seen % 2],
      'Radar',
    );
    sfx.ufo(1);
  }
  tickUfo(dt: number, calm: boolean) {
    const ufo = this.ufo;
    const { pos, dir, speed, sfx, say } = this.api;
    const wasHeld = this.held;
    this.near = 0;
    if (!ufo.on) {
      this.held = 0;
      if (!calm && (this.nextUfo -= dt) < 0 && this.seen < ODDITIES.ufos[this.home]) {
        this.nextUfo = 999;
        this.arrive();
      }
      return;
    }
    ufo.t += dt;
    if (ufo.state === 'hunt' && (calm || ufo.t > ODDITIES.ufoTime)) {
      ufo.state = 'leave';
      ufo.t = 0;
      if (!calm) {
        say('It has seen enough');
      }
    }
    const target = this.v;
    const flat = Math.hypot(ufo.p.x - pos.x, ufo.p.z - pos.z);
    if (ufo.state === 'leave') {
      target.set(ufo.v.x * 1.02, 30 + ufo.t * 70, ufo.v.z * 1.02);
    } else {
      target.set(pos.x + dir.x * speed() * 0.8 - ufo.p.x, 0, pos.z + dir.z * speed() * 0.8 - ufo.p.z);
      const pursuit = Math.min(
        (flat > 120 ? ODDITIES.ufoSpeed * 1.5 : ODDITIES.ufoSpeed) * this.api.pace(),
        target.length() * 1.5,
      );
      target.setLength(pursuit);
      target.y = clamp((Math.max(pos.y, groundHeight(pos.x, pos.z) + 14) + 27 - ufo.p.y) * 1.2, -34, 30);
    }
    ufo.v.lerp(target, Math.min(1, dt * ODDITIES.ufoPull));
    ufo.p.addScaledVector(ufo.v, dt);
    ufo.p.y = Math.max(ufo.p.y, groundHeight(ufo.p.x, ufo.p.z) + 26);
    ufo.m.rotation.set(
      clamp(ufo.v.z * 0.005, -0.25, 0.25),
      ufo.t * 0.5,
      clamp(-ufo.v.x * 0.005, -0.25, 0.25),
    );
    const { lamps, ray } = ufo.m.userData;
    const height = ufo.p.y - groundHeight(ufo.p.x, ufo.p.z);
    (lamps as THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>[]).forEach((lamp, i) =>
      lamp.material.color.set(((ufo.t * 9 + i) | 0) % 5 < 2 ? '#c8ffd8' : i % 2 ? '#2c6a48' : '#6a2c5c'),
    );
    ufo.rest = Math.max(0, ufo.rest - dt);
    ray.visible = ufo.state === 'hunt' && flat < 90 && !ufo.rest;
    ray.scale.set(1, Math.max(1, height - 2), 1);
    ray.material.opacity = 0.16 + Math.sin(ufo.t * 22) * 0.05;
    this.near = clamp(1 - flat / 240, 0, 1) * (ufo.state === 'hunt' ? 1 : 0.3);
    const depth = ufo.p.y - pos.y;
    const beamRadius = 3 + (ODDITIES.beam - 3) * clamp(depth / height, 0, 1);
    const inside = ray.visible && depth > 0 && flat < beamRadius + (wasHeld ? 5 : 0);
    if (inside) {
      this.held += dt;
      if (depth > 9) {
        pos.y += ODDITIES.lift * dt;
      }
      this.api.drain(ODDITIES.drain * dt, ODDITIES.alert * dt);
      if (!wasHeld) {
        say('A beam has hold of you. Turn hard to slip out');
        sfx.beam();
      }
      for (let i = 0; i < 2; i++) {
        this.puffs.add(
          pos.x + randomBetween(-6, 6),
          pos.y + randomBetween(-8, 2),
          pos.z + randomBetween(-6, 6),
          0,
          16,
          0,
          0.8,
          0.3,
          0.1,
          '#a8ffc8',
        );
      }
    } else {
      if (wasHeld) {
        ufo.rest = ODDITIES.recharge;
        if (ufo.state === 'hunt') {
          say('You slipped out of the beam');
        }
      }
      this.held = 0;
    }
    if ((this.hum -= dt) < 0 && this.near > 0.1) {
      this.hum = 0.55;
      sfx.ufo(this.near * 0.7);
    }
    if (ufo.state === 'leave' && (ufo.t > 5 || flat > 700)) {
      ufo.on = ufo.m.visible = false;
    }
  }
  tick(dt: number, calm: boolean) {
    this.tickBalloons(dt);
    this.tickUfo(dt, calm);
  }
  threats(): Threat[] {
    const ufo = this.ufo;
    return ufo.on && ufo.state === 'hunt' && !this.held ? [{ p: ufo.p, state: 'aim' }] : [];
  }
  draw(ctx: CanvasRenderingContext2D, toX: ToPixel, toY: ToPixel) {
    const ufo = this.ufo;
    if (!ufo.on) {
      return;
    }
    ctx.fillStyle = '#06090b';
    ctx.beginPath();
    ctx.arc(toX(ufo.p.x), toY(ufo.p.z), 6, 0, 7);
    ctx.fill();
    ctx.fillStyle = '#7dffb0';
    ctx.beginPath();
    ctx.ellipse(toX(ufo.p.x), toY(ufo.p.z), 5, 3, 0, 0, 7);
    ctx.fill();
  }
}
