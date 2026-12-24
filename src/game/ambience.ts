import { randomBetween } from '../core/random';
import type { Particles } from '../graphics/Particles';
import type { World } from '../world/World';
import type { GameState } from './GameState';
import type { Wind } from './Wind';

/** A little snow in front of the camera. */
export function letItSnow(puffs: Particles, { eye, dir }: GameState, { gale }: Wind) {
  for (let i = 0; i < 3; i++) {
    puffs.add(
      eye.x + dir.x * 25 + randomBetween(-24, 24),
      eye.y + randomBetween(-6, 16),
      eye.z + dir.z * 25 + randomBetween(-24, 24),
      gale.x,
      -3,
      gale.z,
      1.4,
      0.11,
      0.11,
      '#7d8a90',
    );
  }
}

/** Somebody is at home in the cottages down there. */
export function smokeFromCabins(
  puffs: Particles,
  { cabins }: World,
  state: GameState,
  { gale }: Wind,
  dt: number,
) {
  for (const cabin of cabins) {
    if (Math.random() < dt * 1.6 && state.distanceTo(cabin) < 260) {
      const cos = Math.cos(cabin.a);
      const sin = Math.sin(cabin.a);
      puffs.add(
        cabin.x + 2 * cos - 0.8 * sin,
        cabin.y + 9,
        cabin.z - 2 * sin - 0.8 * cos,
        gale.x * 0.6,
        2.2,
        gale.z * 0.6,
        3,
        0.7,
        1.9,
        '#9fb2c0',
      );
    }
  }
}
