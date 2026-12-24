import { groundHeight, isLake, isSea } from '../world/terrain';
import { cityAt } from '../world/cities';
import type { World } from '../world/World';

// The nearest flat, dry, empty patch of ground.
export function findClearing(world: World, x: number, z: number) {
  let best = [x, z];
  let low = 1e9;
  for (let r = 0; r < 900; r += 30) {
    for (let k = 0; k < (r ? 10 : 1); k++) {
      const angle = k * 0.628 + r;
      const candidateX = x + Math.cos(angle) * r;
      const candidateZ = z + Math.sin(angle) * r;
      if (isSea(candidateX, candidateZ) || isLake(candidateX, candidateZ) || cityAt(candidateX, candidateZ)) {
        continue;
      }
      let highest = -1;
      let lowest = 1e9;
      let hit = false;
      for (let q = 0; q < 12; q++) {
        const b = q * 0.524;
        const d = q % 2 ? 34 : 17;
        const m = candidateX + Math.cos(b) * d;
        const n = candidateZ + Math.sin(b) * d;
        const h = groundHeight(m, n);
        highest = Math.max(highest, h);
        lowest = Math.min(lowest, h);
        if (isSea(m, n) || world.hitHouse(m, h + 1, n)) {
          hit = true;
        }
      }
      if (hit) {
        continue;
      }
      const score = highest - lowest + r * 0.012;
      if (score < low) {
        low = score;
        best = [candidateX, candidateZ];
      }
    }
    if (low < 3) {
      break;
    }
  }
  return best;
}
