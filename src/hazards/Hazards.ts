import { Geese } from './Geese';
import { Storms } from './Storms';
import { Witches } from './Witches';
import type * as THREE from 'three';
import type { GroundPoint } from '../core/types';
import type { GameContext } from '../game/GameContext';
import type { Particles } from '../graphics/Particles';
import type { Chimney } from '../world/chimneys';

/** What is loose in the sky: geese, witches and thunderclouds. */
export class Hazards {
  readonly geese: Geese;
  readonly witches: Witches;
  readonly storms: Storms;

  constructor(scene: THREE.Scene, puffs: Particles, api: GameContext) {
    this.geese = new Geese(scene, puffs, api);
    this.witches = new Witches(scene, puffs, api);
    this.storms = new Storms(scene, puffs, api);
    this.reset([], { x: 0, z: 0 });
  }
  reset(list: Chimney[], from: GroundPoint) {
    this.geese.reset();
    this.witches.reset();
    this.storms.reset(list, from);
  }
  /** Stops what is going on, without starting over. */
  still() {
    this.storms.still();
    this.witches.still();
  }
  /** The trip home: every storm moves into the way. */
  goHome(from: GroundPoint, to: GroundPoint) {
    this.geese.goHome();
    this.witches.goHome();
    this.storms.goHome(from, to);
  }
  /** calm: close to the North Pole nothing new turns up. */
  tick(dt: number, calm: boolean) {
    if (!calm) {
      this.geese.wait(dt);
      this.witches.wait(dt);
    }
    this.geese.fly(dt);
    this.witches.fly(dt, calm);
    this.storms.tick(dt);
  }
}
