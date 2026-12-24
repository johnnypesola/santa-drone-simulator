import * as THREE from 'three';
import { clamp } from '../core/math';
import { pickRandom } from '../core/random';
import type { GameContext } from '../game/GameContext';
import type { DamageZone } from '../models/wireframe';

const SLED_ZONES: DamageZone[] = ['santa', 'cabin', 'cargo', 'bow', 'runners'];

const offset = new THREE.Vector3();

/** How far a point is from the line through the sleigh and the reindeer, and which part of it is nearest. */
export function nearestPart(
  { pos, dir }: GameContext,
  point: THREE.Vector3,
): { d: number; zone: DamageZone } {
  offset.subVectors(point, pos);
  const along = clamp(offset.dot(dir), -5.4, 5);
  return {
    d: Math.hypot(offset.x - dir.x * along, offset.y - 1 - dir.y * along, offset.z - dir.z * along),
    zone: along > -1.9 ? 'reindeer' : pickRandom(SLED_ZONES),
  };
}
