import * as THREE from 'three';
import { reducedMotion } from '../core/motion';
import { randomBetween } from '../core/random';
import { groundHeight } from '../world/terrain';
import type { GameState } from './GameState';

/** Follows the sleigh from behind and a little above. */
export class ChaseCamera {
  private readonly target = new THREE.Vector3();

  constructor(
    private readonly camera: THREE.PerspectiveCamera,
    private readonly state: GameState,
  ) {}

  /** Where the camera would like to be. */
  private get wanted() {
    const { pos, yaw, pitch } = this.state;
    const x = pos.x - Math.cos(yaw) * 13;
    const z = pos.z + Math.sin(yaw) * 13;
    return this.target.set(x, Math.max(pos.y + 4.9 - pitch * 5, groundHeight(x, z) + 2.5), z);
  }
  /** Goes to its place behind the sleigh at once. */
  snapBehind() {
    this.state.eye.copy(this.wanted);
  }
  snap() {
    const { pos, dir, look } = this.state;
    this.snapBehind();
    look.copy(pos).addScaledVector(dir, 13);
  }

  /** keepOut moves the camera out of rock walls, before it is used. */
  follow(dt: number, keepOut: (eye: THREE.Vector3) => void) {
    const { pos, dir, eye, look, speed } = this.state;
    const chase = Math.max(1, speed / 90);
    eye.lerp(this.wanted, 1 - Math.exp(-dt * 5 * chase));
    keepOut(eye);
    this.target.copy(pos).addScaledVector(dir, 13);
    this.target.y += 2;
    look.lerp(this.target, 1 - Math.exp(-dt * 9 * chase));
  }
  /** Points the real camera, with shaking and leaning. */
  apply() {
    const { eye, look, shake, roll } = this.state;
    const s = reducedMotion.matches ? 0 : Math.min(shake, 1) * 0.8;
    this.camera.position.set(
      eye.x + randomBetween(-s, s),
      eye.y + randomBetween(-s, s),
      eye.z + randomBetween(-s, s),
    );
    this.camera.up.set(0, 1, 0);
    this.camera.lookAt(look);
    this.camera.rotateZ(-roll * 0.12);
  }
}
