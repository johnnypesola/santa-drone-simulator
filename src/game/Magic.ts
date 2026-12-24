import * as THREE from 'three';
import { TUNE } from '../config';
import { soundEffects } from '../audio/soundEffects';
import { reducedMotion } from '../core/motion';
import { pickRandom, randomBetween } from '../core/random';
import { NORTH_POLE } from '../world/cities';
import { SPARK_COLORS } from './Injuries';
import type { Particles } from '../graphics/Particles';
import type { RadioChatter } from '../radio/RadioChatter';
import type { Messages } from '../ui/Messages';
import type { GameState } from './GameState';
import type { Sleigh } from './Sleigh';

/** What Christmas magic does in the air: turbo, the refill at the North Pole, and the glow after the sauna. */
export class Magic {
  /** Seconds until the turbo makes its next noise. */
  private putter = 0;
  private readonly point = new THREE.Vector3();

  constructor(
    private readonly state: GameState,
    private readonly sleigh: Sleigh,
    private readonly puffs: Particles,
    private readonly messages: Messages,
    private readonly chatter: RadioChatter,
  ) {}

  /** wanted: the player holds the turbo button. */
  tickTurbo(wanted: boolean, dt: number) {
    const { state } = this;
    const running = wanted && (state.magic > 0 || state.freeTurbo > 0);
    if (state.flying) {
      state.freeTurbo = Math.max(0, state.freeTurbo - dt);
    }
    if (running && !state.turbo) {
      soundEffects.turbo();
      this.chatter.on('turbo', 60);
      this.putter = 1;
      if (!reducedMotion.matches) {
        state.shake = 0.5;
      }
    }
    if (wanted && !running && state.turbo) {
      soundEffects.no();
      this.messages.say('No magic left. Deliver a present to get some back');
    }
    state.turbo = running;
    if (running) {
      this.burn(dt);
    }
  }

  private burn(dt: number) {
    const { state, point } = this;
    const { dir, speed } = state;
    if (state.freeTurbo <= 0) {
      state.spendMagic(TUNE.turboCost * dt);
    }
    if ((this.putter -= dt) < 0) {
      this.putter = randomBetween(0.25, 0.5);
      soundEffects.putter();
    }
    for (let i = 0; i < 3; i++) {
      this.sleigh.toWorld(point, -5.6, 1, randomBetween(-0.4, 0.4));
      this.puffs.add(
        point.x,
        point.y,
        point.z,
        dir.x * speed * 0.45 + randomBetween(-3, 3),
        randomBetween(-1, 3),
        dir.z * speed * 0.45 + randomBetween(-3, 3),
        1.1,
        0.5,
        1.5,
        pickRandom(['#5c6b3c', '#44512f', '#7a7440', '#38402c']),
      );
    }
  }

  refillNearPole(dt: number) {
    const { state, point } = this;
    const { dir, speed } = state;
    if (state.distanceTo(NORTH_POLE) >= 150 || state.magic >= 100) {
      return;
    }
    state.addMagic(TUNE.refill * dt);
    if (state.magic >= 100) {
      soundEffects.full();
      this.messages.say('Magic full');
    }
    if (Math.random() < dt * 40) {
      this.sleigh.toWorld(point, randomBetween(-6, 5), randomBetween(0, 3), randomBetween(-1.5, 1.5));
      const color = pickRandom(SPARK_COLORS);
      this.puffs.add(point.x, point.y, point.z, dir.x * speed, 3, dir.z * speed, 0.8, 0.4, 0.05, color);
    }
  }

  /** The heat from the sauna, for as long as nothing can touch Santa. */
  tickBlessing(dt: number) {
    const { state, point } = this;
    const { dir, speed } = state;
    if (state.blessed <= 0) {
      return;
    }
    state.blessed -= dt;
    for (let i = 0; i < 2; i++) {
      this.sleigh.toWorld(point, randomBetween(-5.5, 5), randomBetween(0, 2.4), randomBetween(-1, 1));
      this.puffs.add(
        point.x,
        point.y,
        point.z,
        dir.x * speed * 0.7,
        randomBetween(1, 4),
        dir.z * speed * 0.7,
        0.9,
        0.45,
        0.1,
        pickRandom(['#ffd84a', '#ff8a2a', '#fff0c0', '#ff4a18']),
      );
    }
    if (state.blessed <= 0) {
      this.messages.say('The heat has worn off');
      soundEffects.no();
    }
  }
}
