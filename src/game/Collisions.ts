import * as THREE from 'three';
import { CAVE } from '../config';
import { soundEffects } from '../audio/soundEffects';
import { pickRandom, randomBetween } from '../core/random';
import { DAMAGE_ZONES, type DamageZone } from '../models/wireframe';
import { SPARK_COLORS } from './Injuries';
import type { PassageHit } from '../hazards/Passages';
import type { Particles } from '../graphics/Particles';
import type { Messages } from '../ui/Messages';
import type { HouseHit, World } from '../world/World';
import type { GameState } from './GameState';
import type { Injuries } from './Injuries';
import type { Sleigh } from './Sleigh';
import type { Surroundings } from './Surroundings';

/** Places on the sleigh that can touch something. */
const TOUCH_POINTS: [zone: DamageZone, forward: number, up: number][] = [
  ['reindeer', 4.6, 1.2],
  ['reindeer', 1.4, 1],
  ['bow', -2.7, 1],
  ['santa', -3.9, 1.9],
  ['runners', -3.9, 0.1],
  ['cabin', -4, 0.8],
  ['cargo', -5, 1.2],
];

/** Houses, trees, rock walls and bridges: how it hurts, and where the sleigh ends up afterwards. */
export class Collisions {
  /** The helipads that have mended the sleigh already. */
  private readonly usedHelipads = new Set<string>();
  private readonly point = new THREE.Vector3();

  constructor(
    private readonly state: GameState,
    private readonly sleigh: Sleigh,
    private readonly world: World,
    private readonly puffs: Particles,
    private readonly messages: Messages,
    private readonly injuries: Injuries,
    private readonly surroundings: Surroundings,
  ) {}

  reset() {
    this.usedHelipads.clear();
  }

  check() {
    const { state, world } = this;
    const { pos } = state;
    if (state.dir.y > -0.45) {
      const roof = world.hitHouse(pos.x, pos.y - 1.2, pos.z);
      if (roof?.pad && roof.top - pos.y < 1.6) {
        this.landOnHelipad(roof);
        return;
      }
    }
    if (state.safe > 0) {
      return;
    }
    if (!this.hitPassage() && !this.hitBuilding()) {
      this.hitTree();
    }
  }

  /** Goes through the points that can touch something, until one of them does. */
  private touch(test: (point: THREE.Vector3, zone: DamageZone) => boolean) {
    return TOUCH_POINTS.some(([zone, forward, up]) =>
      test(this.sleigh.toWorld(this.point, forward, up, 0), zone),
    );
  }

  private hitPassage() {
    const { passages } = this.surroundings;
    if (!passages.all.some((passage) => passage.g)) {
      return false;
    }
    return this.touch((point, zone) => {
      const hit = passages.hit(point);
      if (hit) {
        this.bump(hit, zone);
      }
      return !!hit;
    });
  }

  private hitBuilding() {
    const { state, world } = this;
    const { pos, dir } = state;
    return this.touch((point, zone) => {
      const house = world.hitHouse(point.x, point.y, point.z);
      if (!house) {
        return false;
      }
      this.injuries.hurt(zone, randomBetween(0.16, 0.28), 'Hit ' + house.what);
      state.safe = 0.7;
      state.speed *= 0.5;
      this.puffs.burst(point, 40, 12, 1.2, 0.7, 0.1, ['#f3f8fb', '#8a6a5a', '#cfc3b2', '#ffcf5a'], 14);
      if (house.top - pos.y < 9) {
        pos.y = house.top + 1.5;
        state.pitch = 0.35;
      } else {
        const dx = pos.x - house.x;
        const dz = pos.z - house.z;
        const distance = Math.hypot(dx, dz) || 1;
        pos.x += (dx / distance) * 5;
        pos.z += (dz / distance) * 5;
        const side = dir.x * dz - dir.z * dx;
        state.yaw += side > 0 ? -0.7 : 0.7;
      }
      return true;
    });
  }

  private hitTree() {
    const { state, world } = this;
    return this.touch((point, zone) => {
      const tree = world.hitTree(point.x, point.y, point.z, 0.9);
      if (!tree) {
        return false;
      }
      world.fell(tree);
      // the reindeer go first, so half the hits are branches whipping back onto some other part
      this.injuries.hurt(
        Math.random() < 0.5 ? zone : pickRandom(DAMAGE_ZONES)[0],
        randomBetween(0.14, 0.24),
        'Hit a spruce',
      );
      state.safe = 0.35;
      state.speed *= 0.72;
      this.puffs.burst(point, 40, 13, 1.3, 0.7, 0.1, ['#e4f0f5', '#1f5a44', '#174436', '#fff'], 14);
      return true;
    });
  }

  private bump(hit: PassageHit, zone: DamageZone) {
    const { state } = this;
    const { pos, dir } = state;
    if (hit.kind === 'deck' && !hit.below && dir.y > -0.3) {
      // sliding along the road is fine
      pos.y = hit.deck + 1.7;
      state.pitch = Math.max(state.pitch, 0);
      if (!hit.o.honked) {
        hit.o.honked = true;
        this.messages.say('You are holding up the traffic');
        soundEffects.honk();
      }
      return;
    }
    const isCable = hit.kind === 'cable';
    const amount = hit.kind === 'rock' || hit.kind === 'wall' ? CAVE.dmg : 0.2;
    this.injuries.hurt(isCable ? 'reindeer' : zone, amount, hit.why);
    state.safe = 0.7;
    const colors = isCable ? ['#e8f4ff', '#d9a24a'] : ['#59636b', '#3a4046', '#a9b5ba'];
    this.puffs.burst(this.point, 36, 11, 1.1, 0.6, 0.1, colors, 14);

    switch (hit.kind) {
      case 'cable':
        break;
      case 'rock':
        state.speed *= 0.75;
        break;
      case 'deck':
        pos.y += hit.below ? -3 : 3;
        state.pitch = hit.below ? -0.25 : 0.3;
        state.speed *= 0.7;
        break;
      case 'pillar':
        pos.x += hit.o.cx * hit.side * 4;
        pos.z += hit.o.cz * hit.side * 4;
        state.speed *= 0.6;
        break;
      case 'mountain':
        state.speed *= 0.5;
        if (hit.over < 12) {
          pos.y += hit.over + 3;
          state.pitch = 0.45;
        } else {
          const side = hit.v > 0 ? 1 : -1;
          pos.x += hit.o.cx * side * 3 - dir.x * 9;
          pos.z += hit.o.cz * side * 3 - dir.z * 9;
          const turn = dir.x * hit.o.cz * side - dir.z * hit.o.cx * side;
          state.yaw += turn > 0 ? -0.8 : 0.8;
          state.pitch = 0.4;
        }
        break;
      case 'wall':
        this.bounceInsideCave(hit);
        break;
    }
  }

  /** Off the wall, and turned to face along the tunnel. */
  private bounceInsideCave({ o: cave, v: offset, w: width }: Extract<PassageHit, { kind: 'wall' }>) {
    const { state } = this;
    const { pos, dir } = state;
    state.speed *= 0.75;
    if (Math.abs(offset) < width * 0.6) {
      pos.y -= 4;
      state.pitch = -0.2;
      return;
    }
    const side = -Math.sign(offset);
    pos.x += cave.cx * side * 4;
    pos.z += cave.cz * side * 4;
    const way = Math.sign(dir.x * cave.tx + dir.z * cave.tz) || 1;
    const [x, z] = this.surroundings.passages.lead(cave, pos.x, pos.z, way * 26);
    const turn = Math.atan2(-(z - pos.z), x - pos.x) - state.yaw;
    state.yaw += Math.atan2(Math.sin(turn), Math.cos(turn)) * 0.75;
  }

  /** The sleigh gets looked at, once for each roof. */
  private landOnHelipad(roof: HouseHit) {
    const { state } = this;
    const key = roof.x + ',' + roof.z;
    state.pos.y = roof.top + 0.9;
    state.pitch = Math.max(state.pitch, 0);
    if (this.usedHelipads.has(key)) {
      return;
    }
    this.usedHelipads.add(key);
    const zone = state.mostDamaged;
    state.damage[zone] = Math.max(0, state.damage[zone] - 0.4);
    state.addMagic(10);
    soundEffects.repair();
    this.puffs.burst(this.sleigh.toWorld(this.point, 0, 1, 0), 40, 8, 1.1, 0.4, 0.05, SPARK_COLORS, -1);
    this.messages.say(
      [
        'Landed on the helipad. Worst damage patched up',
        'Helipad. Quick repair, and a parking fine of 80 euros',
        'Helipad. Someone fixed the sleigh and took a selfie',
      ][this.usedHelipads.size % 3],
      3.5,
    );
  }
}
