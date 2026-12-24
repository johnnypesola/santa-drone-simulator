import * as THREE from 'three';
import {
  createBunker,
  createDrone,
  createSatellite,
  createSubmarine,
  redLightMaterial,
  satelliteBeamMaterial,
  whiteLightMaterial,
} from './militaryModels';
import { createHornet, createMissile } from '../models/aircraft';
import { box } from '../graphics/geometry';
import { MILITARY } from '../config';
import { pickRandom, randomBetween } from '../core/random';
import { groundHeight, isLake, isSea } from '../world/terrain';
import { cityAt } from '../world/cities';
import { clamp } from '../core/math';
import { UNITS_PER_KM } from '../world/geo';
import type { GameContext } from '../game/GameContext';
import type { World } from '../world/World';
import type { Particles } from '../graphics/Particles';
import type { ObstacleCourse } from './ObstacleCourse';
import { nearestPart } from './nearestPart';
import type { GroundPoint, Threat, ToPixel } from '../core/types';

/** One model that is used again and again. on: it is in the game right now. */
interface Unit {
  m: THREE.Object3D;
  on: boolean;
  p: THREE.Vector3;
  v: THREE.Vector3;
}

interface SiteBase extends GroundPoint {
  /** Too close to be removed when a new leg starts. */
  busy: boolean;
}

interface BunkerSite extends SiteBase {
  kind: 'sam';
  /** How far it has come with aiming, from 0 to 1. */
  lock: number;
  wait: number;
  told: boolean;
}

interface SubmarineSite extends SiteBase {
  kind: 'sub';
  /** Seconds since it came up. */
  t: number;
  up: boolean;
  shot: boolean;
}

type Site = BunkerSite | SubmarineSite;

/** A bunker or a submarine, and the place on the map that it stands for now. */
type Emplacement = Unit & { site: Site | null };

type Drone = Unit & { life: number };

type Satellite = Unit & { leaving: boolean; wait?: number; saw: boolean };

type Jet = Unit & {
  state: 'wait' | 'run' | 'past' | 'leave';
  t: number;
  passes: number;
  lock: number;
  fired: boolean;
};

type Missile = Unit & {
  life: number;
  /** Seconds before it starts to steer. */
  delay: number;
  why: string;
  lost: boolean;
  /** It has made its last correction. */
  spent: boolean;
};

/** Radar, fighter jets, bunkers, submarines, satellites and real drones. */
export class Military {
  scene: THREE.Scene;
  world: World;
  puffs: Particles;
  course: ObstacleCourse;
  api: GameContext;
  v: THREE.Vector3;
  a: THREE.Vector3;
  bunkers: Emplacement[];
  subs: Emplacement[];
  drones: Drone[];
  sats: Satellite[];
  jets: Jet[];
  missiles: Missile[];
  home = 0;
  alert = 0;
  lock = 0;
  rest = 0;
  nextDrone = 0;
  sites: Site[] = [];
  told: { half?: boolean; lost?: boolean; drone?: boolean } = {};
  beep = 0;
  buzz = 0;
  stats!: { missiles: number; jets: number; drones: number; subs: number };
  /** Under a storm front, in a snowstorm or inside a mountain, where nobody can see the sleigh. */
  under = false;
  /** Set by the game: the radar is blind in a snowstorm and in a cave. */
  snowed = false;
  indoors = false;
  /** Set by the game: near the North Pole nobody fires. */
  calm = false;
  flying = false;

  constructor(scene: THREE.Scene, world: World, puffs: Particles, course: ObstacleCourse, api: GameContext) {
    this.scene = scene;
    this.world = world;
    this.puffs = puffs;
    this.course = course;
    this.api = api;
    this.v = new THREE.Vector3();
    this.a = new THREE.Vector3();
    const pool = <T extends object>(n: number, make: () => THREE.Object3D, extra: () => T): (Unit & T)[] =>
      Array.from({ length: n }, () => {
        const m = make();
        m.visible = false;
        scene.add(m);
        return { m, on: false, p: m.position, v: new THREE.Vector3(), ...extra() };
      });
    this.bunkers = pool(4, createBunker, () => ({ site: null }));
    this.subs = pool(2, createSubmarine, () => ({ site: null }));
    this.drones = pool(6, createDrone, () => ({ life: 0 }));
    this.sats = pool(2, createSatellite, () => ({ leaving: false, saw: false }));
    this.jets = pool(
      2,
      () => {
        const j = createHornet();
        const l = new THREE.Mesh(box(0.7, 0.7, 0.7), whiteLightMaterial);
        l.position.set(6.5, -0.6, 0);
        j.add(l);
        for (const s of [-1, 1]) {
          const w = new THREE.Mesh(box(0.5, 0.5, 0.5), s < 0 ? redLightMaterial : whiteLightMaterial);
          w.position.set(-0.9, 0.2, s * 5.8);
          j.add(w);
        }
        j.scale.setScalar(2.4);
        j.rotation.order = 'YZX';
        return j;
      },
      () => ({ state: 'wait' as const, t: 0, passes: 0, lock: 0, fired: false }),
    );
    this.missiles = pool(
      8,
      () => {
        const m = createMissile();
        m.scale.setScalar(1.3);
        m.rotation.order = 'YZX';
        return m;
      },
      () => ({ life: 0, delay: 0, why: '', lost: false, spent: false }),
    );
    this.reset();
  }
  reset() {
    this.home = 0;
    this.alert = 0;
    this.lock = 0;
    this.rest = 25;
    this.nextDrone = MILITARY.droneFirst;
    this.sites = [];
    this.told = {};
    this.beep = 0;
    this.buzz = 0;
    this.stats = { missiles: 0, jets: 0, drones: 0, subs: 0 };
    this.still();
  }
  still() {
    for (const s of [...this.bunkers, ...this.subs]) {
      s.on = s.m.visible = false;
      s.site = null;
    }
    for (const s of [...this.drones, ...this.sats, ...this.jets, ...this.missiles]) {
      s.on = s.m.visible = false;
    }
  }
  goHome() {
    this.home = 1;
    this.alert = Math.max(this.alert, MILITARY.homeStart);
    this.nextDrone = 14;
    this.rest = Math.min(this.rest, 6);
    this.api.radio('All units. The object has turned north. Do not let it leave.');
  }
  delivered() {
    this.alert = Math.min(0.98, this.alert + MILITARY.gift);
  }

  // Bunkers and submarines wait at fixed places along each leg.
  leg(from: THREE.Vector3, to: GroundPoint, home: number) {
    this.sites = this.sites.filter((s) => s.busy);
    const dx = to.x - from.x;
    const dz = to.z - from.z;
    const L = Math.hypot(dx, dz) || 1;
    const at = (s: number, o: number): [x: number, z: number] => [
      from.x + (dx / L) * s - (dz / L) * o,
      from.z + (dz / L) * s + (dx / L) * o,
    ];
    for (
      let s = randomBetween(420, 560);
      s < L - 330;
      s += MILITARY.samGap[home] * randomBetween(0.85, 1.2)
    ) {
      for (let n = 0; n < 8; n++) {
        const [x, z] = at(
          s + randomBetween(-60, 60),
          randomBetween(50, 170) * (Math.random() < 0.5 ? 1 : -1),
        );
        if (isSea(x, z) || isLake(x, z) || cityAt(x, z) || Math.hypot(x - to.x, z - to.z) < 370) {
          continue;
        }
        this.sites.push({ kind: 'sam', x, z, lock: 0, wait: 0, told: false, busy: false });
        break;
      }
    }
    let left: number = MILITARY.subs[home];
    for (let s = 380; s < L - 260 && left; s += 45) {
      const [x, z] = at(s, randomBetween(-70, 70));
      if (
        [
          [0, 0],
          [22, 0],
          [-22, 0],
          [0, 22],
          [0, -22],
        ].every(([a, b]) => isLake(x + a, z + b))
      ) {
        this.sites.push({ kind: 'sub', x, z, t: 0, up: false, shot: false, busy: false });
        left--;
        s += 700;
      }
    }
  }
  agl() {
    const p = this.api.pos;
    return p.y - groundHeight(p.x, p.z);
  }
  covered() {
    if (this.snowed || this.indoors) {
      return true;
    }
    const p = this.api.pos;
    return this.course.plan.some((o) => {
      if (o.type !== 'front') {
        return false;
      }
      const [u, w] = this.course.local(o, p.x, p.z);
      return Math.abs(u) < 430 && Math.abs(w) < 125 && p.y < o.base + 5;
    });
  }
  sees(x: number, y: number, z: number, hideBelow = MILITARY.low) {
    const p = this.api.pos;
    if (this.agl() < hideBelow || this.under) {
      return false;
    }
    for (let i = 1; i < 14; i++) {
      const fraction = i / 14;
      if (groundHeight(x + (p.x - x) * fraction, z + (p.z - z) * fraction) > y + (p.y + 1 - y) * fraction) {
        return false;
      }
    }
    return true;
  }

  tick(dt: number, calm: boolean) {
    const { sfx, say, radio } = this.api;
    if (!this.api.alive()) {
      this.lock = 0;
      this.tickMissiles(dt);
      return;
    }
    this.under = this.covered();
    this.lock = 0;
    this.rest -= dt;
    const up = this.agl();
    const h = this.home;
    const before = this.alert;
    if (calm) {
      this.alert = Math.max(0, this.alert - dt * 0.2);
      for (const s of this.jets) {
        if (s.on && s.state !== 'leave') {
          s.state = 'leave';
          s.t = 0;
        }
      }
      for (const s of this.sats) {
        s.leaving ||= s.on;
      }
    } else {
      if (up > MILITARY.high && !this.under) {
        this.alert += MILITARY.climbRate[h] * Math.min(2, (up - MILITARY.high) / 30 + 0.5) * dt;
      } else if (up < MILITARY.low + 8 || this.under) {
        this.alert -= MILITARY.calmDown * (this.under ? 2 : 1) * dt;
      }
      this.tickSats(dt);
      if ((this.nextDrone -= dt) < 0) {
        this.nextDrone = randomBetween(...MILITARY.droneEvery[h]);
        this.sendDrones();
      }
    }
    this.alert = clamp(this.alert, 0, 1);
    if (before < 0.5 && this.alert >= 0.5 && !calm) {
      radio(
        [
          'Radar has something slow. It is not on any list.',
          'We have a contact. No transponder. Is that a sleigh?',
          'Contact again. It is climbing.',
        ][(Math.random() * 3) | 0],
        'Radar',
      );
      if (!this.told.half) {
        this.told.half = true;
        say('They can see you. Get low');
      }
    }
    if (this.alert >= 1 && this.rest <= 0 && !calm && !this.jets.some((j) => j.on)) {
      this.scramble();
    }
    this.tickSites(dt, calm);
    this.tickJets(dt);
    this.tickDrones(dt);
    this.tickMissiles(dt);
    if (this.lock > 0.02 && (this.beep -= dt) < 0) {
      this.beep = 0.42 - this.lock * 0.3;
      sfx.lock(this.lock);
    }
  }

  tickSats(dt: number) {
    const { pos, dir, say } = this.api;
    const count = MILITARY.sats[this.home];
    this.sats.forEach((satellite, i) => {
      if (!satellite.on) {
        if (i >= count || (satellite.wait = (satellite.wait ?? 18 + i * 9) - dt) > 0) {
          return;
        }
        const angle = Math.atan2(dir.z, dir.x) + randomBetween(-0.35, 0.35);
        const side = Math.random() < 0.5 ? 1 : -1;
        const speed = randomBetween(16, 24);
        satellite.on = satellite.m.visible = true;
        satellite.leaving = false;
        satellite.p.set(
          pos.x + Math.cos(angle) * 520 - Math.sin(angle) * side * 170,
          0,
          pos.z + Math.sin(angle) * 520 + Math.cos(angle) * side * 170,
        );
        satellite.v.set(
          Math.sin(angle) * side * speed - dir.x * 4,
          0,
          -Math.cos(angle) * side * speed - dir.z * 4,
        );
      }
      if (satellite.leaving) {
        satellite.on = satellite.m.visible = false;
        satellite.wait = 12;
        return;
      }
      satellite.p.addScaledVector(satellite.v, dt);
      satellite.p.y += (groundHeight(satellite.p.x, satellite.p.z) - 3 - satellite.p.y) * Math.min(1, dt * 2);
      satellite.m.userData.s.rotation.y += dt * 0.2;
      const distance = Math.hypot(satellite.p.x - pos.x, satellite.p.z - pos.z);
      if (distance > 720) {
        satellite.on = satellite.m.visible = false;
        satellite.wait = randomBetween(6, 16);
        return;
      }
      const inBeam = distance < MILITARY.satReach && !this.under;
      satellite.m.userData.cone.material = satelliteBeamMaterial;
      if (inBeam) {
        this.alert += MILITARY.beamRate[this.home] * (this.agl() < MILITARY.low ? 0.25 : 1) * dt;
        if (!satellite.saw) {
          satellite.saw = true;
          say('A satellite is looking at you');
          this.api.sfx.ping();
        }
      } else if (distance > MILITARY.satReach + 40) {
        satellite.saw = false;
      }
    });
  }

  scramble() {
    const count = MILITARY.jets[this.home];
    const { say, radio, sfx } = this.api;
    this.stats.jets++;
    say(count > 1 ? 'Two fighter jets. Dive, or turn hard' : 'Fighter jet. Dive, or turn hard');
    const chatter: [text: string, who?: string][] = [
      ['Hornet, you are cleared to engage. It is probably a drone.'],
      ['Base, the drone has antlers. Please advise.', 'Hornet'],
      ['Engage. We will identify it afterwards.'],
      ['Base, it waved at me.', 'Hornet'],
    ];
    radio(...pickRandom(chatter));
    sfx.alarm();
    for (let i = 0; i < count; i++) {
      const jet = this.jets[i];
      jet.on = true;
      jet.passes = MILITARY.passes[this.home];
      this.approach(jet, i * 3.2 + 1.2);
    }
  }
  approach(jet: Jet, wait: number) {
    jet.state = 'wait';
    jet.t = wait;
    jet.lock = 0;
    jet.fired = false;
    jet.m.visible = false;
  }
  tickJets(dt: number) {
    const { pos, dir, sfx, radio } = this.api;
    let anyActive = false;
    for (const jet of this.jets) {
      if (!jet.on) {
        continue;
      }
      anyActive = true;
      jet.t -= dt;
      if (jet.state === 'wait') {
        if (jet.t > 0) {
          continue;
        }
        const first = jet.passes === MILITARY.passes[this.home];
        const angle =
          Math.atan2(dir.z, dir.x) +
          (Math.random() < 0.5 ? 1 : -1) * (first ? randomBetween(0.05, 0.35) : randomBetween(0.5, 1));
        jet.state = 'run';
        jet.t = 12;
        jet.m.visible = true;
        jet.p.set(pos.x + Math.cos(angle) * 760, pos.y + 70, pos.z + Math.sin(angle) * 760);
        jet.v.set(-Math.cos(angle), 0, -Math.sin(angle)).multiplyScalar(MILITARY.jetSpeed * this.api.pace());
        sfx.jet(0.35);
      }
      const target = this.a;
      const distance = jet.p.distanceTo(pos);
      if (jet.state === 'run') {
        target.copy(pos).addScaledVector(dir, 20);
        target.y += 17;
        target.sub(jet.p).setLength(MILITARY.jetSpeed * this.api.pace());
        jet.v.lerp(target, Math.min(1, dt * 1.6));
        if (!jet.fired && distance < 640) {
          jet.lock = clamp(
            jet.lock + (this.sees(jet.p.x, jet.p.y, jet.p.z) ? dt / MILITARY.jetLock : -dt * 0.9),
            0,
            1,
          );
          this.lock = Math.max(this.lock, jet.lock);
          if (jet.lock >= 1 && distance > 150) {
            jet.fired = true;
            this.fire(jet.p, jet.v, 'Fired on by a fighter jet');
          }
        }
        if (distance < 75) {
          jet.state = 'past';
          jet.t = 4.5;
          sfx.jet(1);
          jet.v.y = 14;
          if (!jet.fired && !this.told.lost) {
            this.told.lost = true;
            radio('Lost it in the trees. Coming round.', 'Hornet');
          }
        } else if (jet.t < 0) {
          jet.state = 'past';
          jet.t = 1;
        }
      } else if (jet.state === 'past') {
        jet.v.y += 16 * dt;
        if (jet.t < 0) {
          if (--jet.passes > 0) {
            this.approach(jet, randomBetween(2.5, 4.5));
          } else {
            jet.on = jet.m.visible = false;
          }
        }
      } else if (jet.state === 'leave') {
        jet.v.y += 30 * dt;
        if (distance > 600 || jet.t < -8) {
          jet.on = jet.m.visible = false;
        }
      }
      jet.p.addScaledVector(jet.v, dt);
      jet.p.y = Math.max(jet.p.y, groundHeight(jet.p.x, jet.p.z) + 16);
      this.aim(jet.m, jet.v);
      const bank = Math.sin(jet.t * 3) * 0.1;
      jet.m.rotation.x = bank;
      jet.m.userData.fire.scale.x = randomBetween(0.8, 1.3);
      if (jet.m.visible) {
        for (const side of [-1, 1]) {
          this.puffs.add(
            jet.p.x - jet.v.x * 0.12,
            jet.p.y,
            jet.p.z - jet.v.z * 0.12 + side,
            0,
            0,
            0,
            0.9,
            0.9,
            0.2,
            '#6d7980',
          );
        }
      }
    }
    if (this.flying && !anyActive) {
      this.rest = MILITARY.jetRest[this.home];
      this.alert = this.home ? 0.55 : 0.25;
      radio(
        [
          'Low on fuel. Returning.',
          'No visual. Returning. Nobody writes this down.',
          'Returning to base. It wished me a merry Christmas.',
        ][(Math.random() * 3) | 0],
        'Hornet',
      );
    }
    this.flying = anyActive;
  }
  aim(model: THREE.Object3D, velocity: THREE.Vector3) {
    model.rotation.y = Math.atan2(-velocity.z, velocity.x);
    model.rotation.z = Math.atan2(velocity.y, Math.hypot(velocity.x, velocity.z));
  }

  tickSites(dt: number, calm: boolean) {
    const { pos, sfx, say, radio, clock } = this.api;
    for (const site of this.sites) {
      const distance = Math.hypot(site.x - pos.x, site.z - pos.z);
      const pool = site.kind === 'sam' ? this.bunkers : this.subs;
      let slot = pool.find((q) => q.site === site);
      if (distance > 640) {
        if (slot) {
          slot.site = null;
          slot.on = slot.m.visible = false;
        }
        site.busy = false;
        continue;
      }
      if (!slot) {
        slot = pool.find((q) => !q.site);
        if (!slot) {
          continue;
        }
        slot.site = site;
        slot.on = slot.m.visible = true;
        const surface = groundHeight(site.x, site.z);
        slot.p.set(site.x, surface, site.z);
        slot.m.rotation.y = randomBetween(0, 6);
        if (site.kind === 'sam') {
          this.world.clear(site.x, site.z, 26);
        } else {
          slot.m.visible = false;
        }
      }
      site.busy = distance < 500;
      if (calm) {
        continue;
      }
      if (site.kind === 'sam') {
        const parts = slot.m.userData;
        const inReach = distance < MILITARY.samReach;
        parts.dish.rotation.y += dt * (inReach ? 5 : 1.5);
        parts.lamp.visible = clock() % 0.8 < (inReach ? 0.4 : 0.1);
        parts.gun.rotation.y = Math.atan2(-(pos.z - site.z), pos.x - site.x) - slot.m.rotation.y;
        site.wait -= dt;
        if (inReach && !site.told) {
          site.told = true;
          say('SAM bunker. Stay low or go around');
          sfx.ping();
        }
        const canSee = inReach && site.wait <= 0 && this.sees(site.x, slot.p.y + 14, site.z);
        site.lock = clamp(site.lock + (canSee ? dt / MILITARY.samLock[this.home] : -dt * 0.8), 0, 1);
        this.lock = Math.max(this.lock, site.lock);
        if (site.lock >= 1) {
          site.lock = 0;
          site.wait = MILITARY.samReload[this.home];
          this.alert = Math.min(1, this.alert + 0.1);
          this.v.copy(slot.p);
          this.v.y += 9;
          const launchVelocity = this.a.subVectors(pos, this.v).setLength(40);
          launchVelocity.y += 34;
          this.fire(this.v, launchVelocity, 'Hit by a missile from a bunker');
        }
      } else {
        // it lies under the ice, comes up through it, fires, and sinks again
        if (!site.up && distance < MILITARY.subReach) {
          site.up = true;
          site.t = 0;
          slot.m.visible = true;
          this.stats.subs++;
          sfx.surface();
          say('A submarine. In a lake');
          radio('There is a submarine in the lake. Yes, a lake. Yes, submarine.', 'Coast guard');
          this.world.clear(site.x, site.z, 30);
          this.puffs.burst(slot.p, 130, 26, 2, 1.8, 0.3, ['#e6f2f8', '#9fc4d6', '#5d7f92'], 18);
        }
        if (!site.up) {
          continue;
        }
        site.t += dt;
        const surface = groundHeight(site.x, site.z);
        const rise = clamp(site.t / 1.4, 0, 1) - clamp((site.t - 9) / 3, 0, 1);
        slot.p.y = surface - 17 + 18 * rise;
        slot.m.rotation.z = (1 - rise) * 0.3 * (site.t < 5 ? 1 : -1);
        slot.m.visible = site.t < 12.5;
        if (site.t < 2) {
          for (let i = 0; i < 4; i++) {
            this.puffs.add(
              site.x + randomBetween(-22, 22),
              surface + 1,
              site.z + randomBetween(-9, 9),
              randomBetween(-6, 6),
              randomBetween(6, 18),
              randomBetween(-6, 6),
              1.2,
              0.9,
              0.3,
              '#cfe4ee',
              18,
            );
          }
        }
        if (site.t < 1.7) {
          this.lock = Math.max(this.lock, site.t / 1.8);
        }
        if (site.t > 1.7 && !site.shot) {
          site.shot = true;
          this.v.set(site.x, surface + 8, site.z);
          this.a.set(0, 60, 0);
          this.fire(this.v, this.a, 'Hit by a missile from a submarine', 0.9);
        }
        if (rise > 0.6 && nearestPart(this.api, this.v.copy(slot.p).setY(surface + 8)).d < 7) {
          this.api.hurt('bow', 0.24, 'Hit a submarine');
        }
      }
    }
    this.sites = this.sites.filter((site) => site.kind === 'sam' || site.t <= 13);
  }

  sendDrones() {
    const { pos, dir, speed, radio, say } = this.api;
    const count = MILITARY.drones[this.home];
    const heading = Math.atan2(dir.z, dir.x);
    const arrival = 7.5;
    const ahead = speed() * arrival;
    const course = Math.PI + randomBetween(-0.45, 0.45); // from the east, heading west
    const meetX = pos.x + Math.cos(heading) * ahead;
    const meetZ = pos.z + Math.sin(heading) * ahead;
    this.stats.drones += count;
    if (!this.told.drone) {
      this.told.drone = true;
      say('Those are the real drones. Keep clear');
    }
    if (Math.random() < 0.6) {
      radio(
        ['More contacts from the east. These ones do not jingle.', 'Which one is the drone? All of them?'][
          (Math.random() * 2) | 0
        ],
        'Radar',
      );
    }
    for (let i = 0; i < count; i++) {
      const drone = this.drones.find((offset) => !offset.on);
      if (!drone) {
        return;
      }
      const offset = (i - (count - 1) / 2) * 24 + randomBetween(-6, 6);
      drone.on = drone.m.visible = true;
      drone.life = arrival + 9;
      drone.v.set(Math.cos(course) * MILITARY.droneSpeed, 0, Math.sin(course) * MILITARY.droneSpeed);
      drone.p.set(
        meetX - drone.v.x * arrival - Math.sin(course) * offset + i * 14,
        0,
        meetZ - drone.v.z * arrival + Math.cos(course) * offset,
      );
      drone.p.y = Math.max(groundHeight(drone.p.x, drone.p.z) + 24, pos.y + randomBetween(-4, 6));
    }
  }
  tickDrones(dt: number) {
    const { pos, sfx } = this.api;
    let closest = 1e9;
    for (const drone of this.drones) {
      if (!drone.on) {
        continue;
      }
      drone.life -= dt;
      const distance = drone.p.distanceTo(pos);
      const ahead = (pos.x - drone.p.x) * drone.v.x + (pos.z - drone.p.z) * drone.v.z > 0;
      if (ahead && distance < 330) {
        const wanted = Math.atan2(pos.z - drone.p.z, pos.x - drone.p.x);
        const current = Math.atan2(drone.v.z, drone.v.x);
        const difference = Math.atan2(Math.sin(wanted - current), Math.cos(wanted - current));
        const turned = current + clamp(difference, -1, 1) * MILITARY.droneTurn[this.home] * dt * 4;
        drone.v.x = Math.cos(turned) * MILITARY.droneSpeed;
        drone.v.z = Math.sin(turned) * MILITARY.droneSpeed;
      }
      drone.v.y = clamp(
        Math.max(
          (ahead ? pos.y : drone.p.y) - drone.p.y,
          groundHeight(drone.p.x + drone.v.x, drone.p.z + drone.v.z) + 16 - drone.p.y,
        ),
        -7,
        26,
      );
      drone.p.addScaledVector(drone.v, dt);
      this.aim(drone.m, drone.v);
      drone.m.userData.prop.rotation.x += dt * 40;
      closest = Math.min(closest, distance);
      if (Math.random() < dt * 14) {
        this.puffs.add(drone.p.x, drone.p.y, drone.p.z, 0, 0, 0, 0.8, 0.3, 0.7, '#3a4246');
      }
      if (distance < 14 && nearestPart(this.api, drone.p).d < 3.6) {
        this.boom(drone.p);
        drone.on = drone.m.visible = false;
        this.api.hurt(nearestPart(this.api, drone.p).zone, MILITARY.dmgDrone, 'Hit by a real drone', 'blast');
      } else if (drone.p.y < groundHeight(drone.p.x, drone.p.z) + 1 || this.api.rock(drone.p)) {
        this.boom(drone.p);
        drone.on = drone.m.visible = false;
      } else if (drone.life < 0 || distance > 700) {
        drone.on = drone.m.visible = false;
      }
    }
    if (closest < 260 && (this.buzz -= dt) < 0) {
      this.buzz = 0.11;
      sfx.buzz(clamp(1 - closest / 270, 0.05, 1));
    }
  }

  fire(from: THREE.Vector3, velocity: THREE.Vector3, cause: string, delay = 0) {
    if (this.calm) {
      return;
    }
    const missile = this.missiles.find((q) => !q.on);
    if (!missile) {
      return;
    }
    missile.on = missile.m.visible = true;
    missile.p.copy(from);
    missile.v.copy(velocity).setLength(MILITARY.missile.speed * this.api.pace() * (delay ? 0.7 : 1));
    missile.life = MILITARY.missile.life + delay;
    missile.delay = delay;
    missile.why = cause;
    missile.lost = missile.spent = false;
    this.stats.missiles++;
    this.api.sfx.launch();
    this.api.say('Missile! Turn hard');
    this.puffs.burst(from, 40, 12, 1.4, 1, 2, ['#8d979b', '#59636b', '#e0a050'], -1);
  }
  boom(point: THREE.Vector3) {
    this.puffs.burst(
      point,
      90,
      22,
      1.2,
      1.7,
      0.3,
      ['#fff0c0', '#ffb040', '#c8451e', '#2a3036', '#59636b'],
      5,
    );
    this.api.sfx.boom(clamp(1 - point.distanceTo(this.api.pos) / 420, 0.1, 1));
  }
  tickMissiles(dt: number) {
    const { pos } = this.api;
    const stats = { ...MILITARY.missile, speed: MILITARY.missile.speed * this.api.pace() };
    for (const missile of this.missiles) {
      if (!missile.on) {
        continue;
      }
      missile.life -= dt;
      missile.delay -= dt;
      const toSleigh = this.a.subVectors(pos, missile.p);
      const distance = toSleigh.length();
      toSleigh.y += 1;
      // it aims at where the sleigh will be, but its last correction comes most of a second before impact: be turning by then
      const eta =
        distance /
        Math.max(
          30,
          stats.speed -
            ((toSleigh.x * this.api.dir.x + toSleigh.y * this.api.dir.y + toSleigh.z * this.api.dir.z) /
              distance) *
              this.api.speed(),
        );
      if (eta < stats.blind) {
        missile.spent = true;
      }
      if (missile.delay <= 0 && !missile.lost && !missile.spent) {
        toSleigh.addScaledVector(this.api.dir, this.api.speed() * eta);
        toSleigh.x += this.api.drift.x * eta * 0.9;
        toSleigh.z += this.api.drift.z * eta * 0.9;
        const heading = missile.v.clone().normalize();
        const aim = toSleigh.normalize();
        const angle = heading.angleTo(aim);
        if (distance < 60 && heading.dot(aim) < 0.2) {
          missile.lost = true;
        } else if (angle > 0.001) {
          const turn =
            (missile.life < stats.life - 0.1 && missile.delay > -0.8 && missile.why.includes('submarine')
              ? 3
              : stats.turn) * dt;
          missile.v.copy(heading.lerp(aim, Math.min(1, turn / angle)).setLength(stats.speed));
        }
      }
      if (missile.lost) {
        missile.life = Math.min(missile.life, 0.9);
      }
      missile.p.addScaledVector(missile.v, dt);
      this.aim(missile.m, missile.v);
      for (let i = 0; i < 2; i++) {
        this.puffs.add(
          missile.p.x - missile.v.x * 0.02 * (i + 1),
          missile.p.y - missile.v.y * 0.02 * (i + 1),
          missile.p.z - missile.v.z * 0.02 * (i + 1),
          randomBetween(-1, 1),
          randomBetween(-1, 1),
          randomBetween(-1, 1),
          1.3,
          0.5,
          1.3,
          i ? '#aeb6b8' : '#7b8588',
        );
      }
      const explode = () => {
        this.boom(missile.p);
        missile.on = missile.m.visible = false;
      };
      const drone = this.drones.find((q) => q.on && q.p.distanceTo(missile.p) < 9);
      if (drone) {
        explode();
        drone.on = drone.m.visible = false;
        this.api.say('The missile took a real drone instead');
        continue;
      }
      if (distance < 16 && this.api.alive()) {
        const hit = nearestPart(this.api, missile.p);
        if (hit.d < 2.8) {
          explode();
          this.api.hurt(hit.zone, MILITARY.dmgMissile, missile.why, 'blast');
          this.api.knock(Math.random() < 0.5 ? 1 : -1);
          continue;
        }
      }
      if (
        missile.life < 0 ||
        missile.p.y < groundHeight(missile.p.x, missile.p.z) + 0.4 ||
        this.api.rock(missile.p)
      ) {
        explode();
      }
    }
  }
  heat() {
    return Math.max(
      this.missiles.some((m) => m.on && !m.lost) ? 1 : 0,
      this.lock,
      this.jets.some((j) => j.on) ? 0.75 : 0,
      this.alert > 0.5 ? this.alert * 0.5 : 0,
    );
  }
  threats(): Threat[] {
    return [
      ...this.missiles
        .filter((missile) => missile.on && !missile.lost)
        .map((missile) => ({ p: missile.p, state: 'swoop' })),
      ...this.jets
        .filter((jet) => jet.on && jet.state === 'run')
        .map((jet) => ({ p: jet.p, state: jet.lock > 0.5 ? 'swoop' : 'aim' })),
      ...this.drones
        .filter((drone) => drone.on && drone.p.distanceTo(this.api.pos) < 230)
        .map((drone) => ({ p: drone.p, state: 'aim' })),
    ];
  }
  draw(ctx: CanvasRenderingContext2D, toX: ToPixel, toY: ToPixel, scale: number) {
    const drawDot = (p: GroundPoint, c: string, s: number) => {
      ctx.fillStyle = '#06090b';
      ctx.fillRect(toX(p.x) - s / 2 - 1, toY(p.z) - s / 2 - 1, s + 2, s + 2);
      ctx.fillStyle = c;
      ctx.fillRect(toX(p.x) - s / 2, toY(p.z) - s / 2, s, s);
    };
    const drawRing = (p: GroundPoint, r: number, c: string, f: string) => {
      ctx.beginPath();
      ctx.arc(toX(p.x), toY(p.z), (r / UNITS_PER_KM) * scale, 0, 7);
      ctx.fillStyle = f;
      ctx.fill();
      ctx.strokeStyle = c;
      ctx.lineWidth = 1.5;
      ctx.stroke();
    };
    for (const site of this.sites) {
      if (site.kind === 'sam') {
        drawRing(site, MILITARY.samReach, '#c8281a', '#c8281a22');
        drawDot(site, '#c8281a', 6);
      } else if (site.up) {
        drawDot(site, '#22292c', 8);
      }
    }
    for (const s of this.sats) {
      if (s.on) {
        drawRing(s.p, MILITARY.satReach, '#2f9a6c', '#4fd09a33');
      }
    }
    for (const s of this.drones) {
      if (s.on) {
        drawDot(s.p, '#e8ecec', 4);
      }
    }
    for (const s of this.jets) {
      if (s.on && s.m.visible) {
        drawDot(s.p, '#ffe15a', 6);
      }
    }
    for (const s of this.missiles) {
      if (s.on) {
        drawDot(s.p, '#ff3018', 4);
      }
    }
  }
}
