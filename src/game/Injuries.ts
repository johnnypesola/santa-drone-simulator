import * as THREE from 'three';
import { TUNE } from '../config';
import { type SoundName, soundEffects } from '../audio/soundEffects';
import { clamp } from '../core/math';
import { DAMAGE_ZONES, type DamageZone } from '../models/wireframe';
import type { Particles } from '../graphics/Particles';
import type { Messages } from '../ui/Messages';
import type { GameState } from './GameState';
import type { Sleigh } from './Sleigh';

export const SPARK_COLORS = ['#d9a24a', '#8f2a1e', '#e8d6a8', '#6b5a44'];

const ZONE_NAMES = Object.fromEntries(DAMAGE_ZONES) as Record<DamageZone, string>;

const SLED_ZONES: DamageZone[] = ['bow', 'cabin', 'cargo', 'runners'];

/** What happens when something hits the sleigh, how it flies when it is hurt, and how it is mended. */
export class Injuries {
  /** The reindeer limp: how far into a step they are. */
  private limp = 0;
  private readonly point = new THREE.Vector3();

  constructor(
    private readonly state: GameState,
    private readonly sleigh: Sleigh,
    private readonly puffs: Particles,
    private readonly messages: Messages,
  ) {}

  hurt(zone: DamageZone, amount: number, why: string, sound?: SoundName) {
    const { state } = this;
    if (state.blessed > 0) {
      state.shake = Math.max(state.shake, 0.25);
      soundEffects.loyly(0.4);
      this.puffs.burst(state.pos, 40, 14, 0.9, 0.5, 0.1, ['#ffd84a', '#ff8a2a', '#fff0c0'], 4);
      this.messages.say(why + '. Santa did not notice');
      return;
    }
    state.lastHit = why;
    state.damageTaken += amount;
    state.damage[zone] = Math.min(1, state.damage[zone] + amount);
    state.flash[zone] = 0.5;
    state.shake = Math.max(state.shake, amount * 2);
    this.messages.say(`${why}. ${ZONE_NAMES[zone]} ${Math.round(state.damage[zone] * 100)}% damaged`);
    const effect = soundEffects[sound ?? (why === 'Hit a spruce' ? 'tree' : 'house')];
    effect();
    this.checkIfLost();
  }

  /** Slow damage while a witch has hold of the sleigh. She works on one part after the other. */
  tear(dt: number) {
    const { state } = this;
    if (state.blessed > 0) {
      return;
    }
    const zone = (['santa', 'cargo', 'cabin', 'reindeer'] as const)[((state.clock * 0.7) % 4) | 0];
    state.damage[zone] = Math.min(1, state.damage[zone] + dt * 0.055);
    state.flash[zone] = 0.12;
    state.shake = Math.max(state.shake, 0.25);
    this.checkIfLost();
  }

  /** Without Santa, without reindeer or with three parts of the sled gone, it falls out of the sky. */
  private checkIfLost() {
    const { state } = this;
    const { damage } = state;
    const partsGone = SLED_ZONES.filter((zone) => damage[zone] >= 1).length;
    if (state.flying && (damage.santa >= 1 || damage.reindeer >= 1 || partsGone >= 3)) {
      state.mode = 'falling';
      soundEffects.down();
      this.messages.say(
        damage.reindeer >= 1
          ? 'The reindeer have had enough'
          : damage.santa >= 1
            ? 'Santa has let go of the reins'
            : 'The sleigh is coming apart',
        9,
      );
    }
  }

  /** Mends the worst part, for as much magic as it needs or as much as is left. */
  repair() {
    const { state, messages } = this;
    if (!state.flying) {
      return;
    }
    const zone = state.mostDamaged;
    if (state.damage[zone] < 0.01) {
      messages.say('Nothing to repair');
      return;
    }
    if (state.magic < 1) {
      soundEffects.no();
      messages.say('No magic left. Deliver a present to get some back');
      return;
    }
    const mended = Math.min(state.damage[zone], state.magic / TUNE.repairCost);
    state.damage[zone] -= mended;
    if (state.damage[zone] < 0.005) {
      state.damage[zone] = 0;
    }
    state.magic -= mended * TUNE.repairCost;
    soundEffects.repair();
    messages.say(`${ZONE_NAMES[zone]} repaired`);
    this.sleigh.toWorld(this.point, zone === 'reindeer' ? 1 : -4, 1.4, 0);
    this.puffs.burst(this.point, 24, 4, 1, 0.25, 0.05, SPARK_COLORS, -2);
  }

  /** Hurt reindeer pull less, a hurt Santa steers badly, a bent sleigh pulls to one side. */
  hinder(steer: number, climb: number, dt: number): [steer: number, climb: number] {
    const { state } = this;
    const { damage, time } = state;
    if (!state.flying) {
      state.worst = state.mode === 'falling' ? 1 : 0;
      return [steer, climb];
    }
    const bent = Math.max(damage.runners, damage.bow);
    const thirdWorst = SLED_ZONES.map((zone) => damage[zone]).sort((a, b) => b - a)[2];
    state.worst = Math.max(damage.santa, damage.reindeer, thirdWorst);
    this.limp += dt * 5.2;
    steer = clamp(
      steer * (1 - 0.3 * damage.santa) +
        bent * bent * 0.3 * Math.sin(time * 0.8 + 1) +
        damage.santa * 0.16 * Math.sin(time * 1.9),
      -1,
      1,
    );
    climb = clamp(
      climb -
        (damage.reindeer > 0.5 ? (damage.reindeer - 0.5) * 0.35 : 0) +
        damage.santa * 0.1 * Math.sin(time * 1.3),
      -1,
      1,
    );
    this.bleed(dt);
    this.suffer(bent, dt);
    return [steer, climb];
  }

  /** How much of the speed is left. */
  get stamina() {
    const { reindeer } = this.state.damage;
    return 1 - 0.26 * reindeer + 0.1 * reindeer * Math.sin(this.limp);
  }

  /** What is badly damaged slowly gets worse. */
  private bleed(dt: number) {
    const { damage } = this.state;
    for (const [zone] of DAMAGE_ZONES) {
      if (damage[zone] >= 0.75 && damage[zone] < 1) {
        damage[zone] = Math.min(1, damage[zone] + TUNE.bleed * dt);
        if (damage[zone] >= 1) {
          this.checkIfLost();
        }
      }
    }
  }

  /** The sounds of being hurt, in time with the heart. */
  private suffer(bent: number, dt: number) {
    const { state } = this;
    const { damage, worst } = state;
    if ((state.heartbeat -= dt) >= 0) {
      return;
    }
    state.heartbeat = worst > 0.5 ? 1.15 - worst * 0.6 : 1.2;
    if (worst > 0.5) {
      soundEffects.heart(worst);
    }
    if (damage.santa > 0.4 && Math.random() < 0.4) {
      soundEffects.breath(damage.santa);
    }
    if (damage.reindeer > 0.4 && Math.random() < 0.22) {
      soundEffects.snort();
    }
    if (bent > 0.4 && Math.random() < 0.3) {
      soundEffects.creak();
    }
  }
}
