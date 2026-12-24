import type * as THREE from 'three';
import type { SoundEffects, SoundName } from '../audio/soundEffects';
import type { GroundPoint } from '../core/types';
import type { DamageZone } from '../models/wireframe';

/**
 * What the rest of the game may know about the flight, and do to it.
 * Hazards and minigames only talk to the sleigh through this.
 */
export interface GameContext {
  /** Where the sleigh is, which way it points, and where the camera is. */
  readonly pos: THREE.Vector3;
  readonly dir: THREE.Vector3;
  readonly eye: THREE.Vector3;
  readonly gale: GroundPoint;
  /** How fast the wind pushes the sleigh sideways right now. */
  readonly drift: GroundPoint;
  /** The sleigh and the reindeer, as one model. */
  readonly model: THREE.Object3D;
  readonly sfx: SoundEffects;

  speed(): number;
  /** The throttle, where 1 is normal speed. */
  pace(): number;
  /** Seconds flown in this game. */
  clock(): number;
  /** Which way the player steers, from -1 to 1. */
  steer(): number;
  alive(): boolean;
  /** Is this point inside rock, a bridge or a cave wall? */
  rock(point: THREE.Vector3): boolean;

  say(text: string): void;
  radio(text: string, who?: string): void;

  hurt(zone: DamageZone, amount: number, why: string, sound?: SoundName): void;
  /** Slow damage, while a witch has hold of the sleigh. */
  tear(dt: number): void;
  /** Pushes the sleigh off course, to the left or the right. */
  knock(side: number): void;
  spin(angle: number): void;
  /** Returns false when the sleigh cannot be grabbed now. */
  grabbed(): boolean;
  /** Takes magic, and makes the radar more suspicious. */
  drain(magic: number, suspicion: number): void;
  /** Gives magic back. */
  charge(magic: number): void;
}
