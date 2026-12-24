import type { GroundPoint } from '../core/types';
import { CITIES, NORTH_POLE } from './cities';
import { type House, BUILDING_CELL, CABIN_CELL, HELIPADS, buildingAt, cabinAt } from './placement';
import { gridNear, groundHeight, shoreDistance } from './terrain';
import { UNITS_PER_KM, fromLatLon } from './geo';
import { BUILDING_KINDS } from './buildings';

/** An address on Santa's list. */
export interface Chimney extends House {
  name: string;
  /** How high the chimney reaches. */
  top: number;
  done: boolean;
}

// Addresses on Santa's list: town roofs and lakeside cottages, spread out over the country.
// Of several random lists, keeps the shortest round: nearest chimney first, then home to the Pole.
export function pickChimneys(count: number, start: GroundPoint, random = Math.random) {
  let best: Chimney[] = [];
  let shortest = 1e9;
  for (let attempt = 0; attempt < 10; attempt++) {
    const addresses = draftChimneys(count, random);
    const remaining = [...addresses];
    let position = start;
    let distance = 0;
    const travelTo = (stop: GroundPoint) => {
      distance += Math.hypot(stop.x - position.x, stop.z - position.z);
      position = stop;
    };
    while (remaining.length) {
      remaining.sort(
        (a, b) =>
          Math.hypot(b.x - position.x, b.z - position.z) - Math.hypot(a.x - position.x, a.z - position.z),
      );
      travelTo(remaining.pop()!);
    }
    travelTo(NORTH_POLE);
    if (distance < shortest) {
      shortest = distance;
      best = addresses;
    }
  }
  return best;
}

// of a handful of cottages nearby, the one lying lowest among its hills
function lowestCabinNear(point: GroundPoint) {
  const column = Math.floor(point.x / CABIN_CELL);
  const row = Math.floor(point.z / CABIN_CELL);
  let best: House | null = null;
  let bestDepth = -1e9;
  for (let i = column - 2; i <= column + 2; i++) {
    for (let j = row - 2; j <= row + 2; j++) {
      const candidate = cabinAt(i, j);
      if (!candidate || gridNear(shoreDistance, candidate.x, candidate.z) > 4) {
        continue;
      }
      let surroundings = 0;
      for (let k = 0; k < 8; k++) {
        surroundings +=
          groundHeight(candidate.x + Math.cos(k * 0.785) * 130, candidate.z + Math.sin(k * 0.785) * 130) / 8;
      }
      if (surroundings - candidate.y > bestDepth) {
        bestDepth = surroundings - candidate.y;
        best = candidate;
      }
    }
  }
  return best;
}

function draftChimneys(count: number, random: () => number) {
  const chimneys: Chimney[] = [];
  const isFarFromOthers = (x: number, z: number, km: number) =>
    chimneys.every((o) => Math.hypot(o.x - x, o.z - z) > km * UNITS_PER_KM);
  const add = (b: House, name: string) =>
    chimneys.push({ ...b, name, top: b.y + BUILDING_KINDS[b.kind].h * b.s + 5, done: false });
  for (let tries = 0; chimneys.length < count && tries < 4000; tries++) {
    const km = tries < 1500 ? 105 : tries < 3000 ? 60 : 20;
    if (chimneys.length % 2 === 0) {
      const c = CITIES[(random() * (CITIES.length - 1)) | 0];
      const a = random() * 6.28;
      const d = c.r * (0.25 + random() * 0.6);
      const b = buildingAt(
        Math.floor((c.x + Math.cos(a) * d) / BUILDING_CELL),
        Math.floor((c.z + Math.sin(a) * d) / BUILDING_CELL),
      );
      if (
        b &&
        b.kind !== 'tower' &&
        b.kind !== 'sky' &&
        HELIPADS.every((p) => Math.hypot(p.x - b.x, p.z - b.z) > 60) &&
        c.name !== 'Mariehamn' &&
        isFarFromOthers(b.x, b.z, km)
      ) {
        add(b, c.name);
      }
    } else {
      const p = fromLatLon(60.4 + random() * 8, 22 + random() * 8);
      const c = lowestCabinNear(p);
      if (c && gridNear(shoreDistance, c.x, c.z) < 5 && isFarFromOthers(c.x, c.z, km)) {
        let t = CITIES[0];
        let e = 1e9;
        for (const q of CITIES) {
          const f = Math.hypot(q.x - c.x, q.z - c.z);
          if (f < e) {
            e = f;
            t = q;
          }
        }
        add(c, 'cottage near ' + t.name);
      }
    }
  }
  return chimneys;
}
