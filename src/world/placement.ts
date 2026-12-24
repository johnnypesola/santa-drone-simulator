import type { GroundPoint } from '../core/types';
import { type City, CITIES, cityAt } from './cities';
import { hashCell } from './noise';
import { finlandMask, gridNear, groundHeight, isDryGround, shoreDistance, townGrid } from './terrain';
import { type BuildingKind, BUILDING_KINDS } from './buildings';
import { smoothstep } from '../core/math';
import { latitudeOf } from './geo';

export const TREE_CELL = 13;

export const BUILDING_CELL = 27;

export const CABIN_CELL = 84;

/** A building or a cottage. */
export interface House extends GroundPoint {
  y: number;
  /** Which way it faces. */
  a: number;
  /** Size, where 1 is normal. */
  s: number;
  kind: BuildingKind;
  tint: number;
}

export interface Tree extends GroundPoint {
  y: number;
  s: number;
  dead: boolean;
  key: string;
}

export interface Helipad extends GroundPoint {
  top: number;
  city: City;
}

/** What stands on a square of the map is worked out when it is asked for, and remembered for a while. */
const memoizeCells = <T>(compute: (column: number, row: number) => T, capacity: number) => {
  let cache = new Map<number, T>();
  return (column: number, row: number) => {
    const key = column * 65536 + row;
    let value = cache.get(key);
    if (value === undefined) {
      if (cache.size > capacity) {
        cache = new Map();
      }
      cache.set(key, (value = compute(column, row)));
    }
    return value;
  };
};

export const buildingAt = memoizeCells((column, row): House | null => {
  const x = (column + 0.5) * BUILDING_CELL;
  const z = (row + 0.5) * BUILDING_CELL;
  const city = cityAt(x, z);
  if (!city || hashCell(column, row, 31) > 0.86 || !isDryGround(x, z, 9)) {
    return null;
  }
  const distance = Math.hypot(city.x - x, city.z - z);
  if (city.mark && distance < 44) {
    return null;
  }
  const centrality = distance / city.r + hashCell(column, row, 32) * 0.3 - 0.15;
  const kind =
    city.r >= 130 && distance < city.r * 0.62 && hashCell(column, row, 36) < 0.17
      ? 'sky'
      : city.r > 90 && centrality < 0.3
        ? 'tower'
        : centrality < 0.62 && city.r > 60
          ? 'block'
          : 'house';
  return {
    x,
    z,
    y: groundHeight(x, z),
    a: hashCell(column, row, 33) < 0.5 ? 0 : Math.PI / 2,
    s: 0.8 + hashCell(column, row, 34) * 0.5,
    kind,
    tint: hashCell(column, row, 35),
  };
}, 6000);

// Helipads, for the map, and how high a plane must stay to clear the roofs of a city.
export const HELIPADS = CITIES.filter((city) => city.r >= 130).flatMap((city) => {
  const pads: Helipad[] = [];
  for (
    let column = Math.floor((city.x - city.r) / BUILDING_CELL);
    column <= (city.x + city.r) / BUILDING_CELL;
    column++
  ) {
    for (
      let row = Math.floor((city.z - city.r) / BUILDING_CELL);
      row <= (city.z + city.r) / BUILDING_CELL;
      row++
    ) {
      const building = buildingAt(column, row);
      if (building?.kind === 'sky') {
        pads.push({
          x: building.x,
          z: building.z,
          top: building.y + BUILDING_KINDS.sky.h * building.s,
          city: city,
        });
      }
    }
  }
  return pads;
});

export const skylineHeight = (x: number, z: number) =>
  HELIPADS.some((pad) => Math.abs(pad.x - x) < 45 && Math.abs(pad.z - z) < 45) ? 104 : 0;

export const cabinAt = memoizeCells((column, row): House | null => {
  const x = (column + 0.15 + hashCell(column, row, 6) * 0.7) * CABIN_CELL;
  const z = (row + 0.15 + hashCell(column, row, 7) * 0.7) * CABIN_CELL;
  const toShore = gridNear(shoreDistance, x, z);
  if (
    hashCell(column, row, 5) >
      (toShore < 4 ? 0.85 : 0.25) * (1 - smoothstep(66.5, 69, latitudeOf(z)) * 0.5) ||
    !isDryGround(x, z, 8) ||
    cityAt(x, z) ||
    gridNear(finlandMask, x, z) < 128
  ) {
    return null;
  }
  return {
    x,
    z,
    y: groundHeight(x, z),
    a: hashCell(column, row, 8) * 6.28,
    s: 1,
    kind: 'cottage',
    tint: 0.5,
  };
}, 3000);

export const treeAt = memoizeCells((column, row): Tree | null => {
  const x = (column + hashCell(column, row, 1)) * TREE_CELL;
  const z = (row + hashCell(column, row, 2)) * TREE_CELL;
  const latitude = latitudeOf(z);
  const y = groundHeight(x, z);
  const treeLine = 150 - 100 * smoothstep(66, 68.6, latitude);
  const bare = Math.max(smoothstep(68.6, 70, latitude) * 0.8, smoothstep(treeLine, treeLine + 18, y));
  if (
    hashCell(column, row) >
      (0.66 + 0.28 * Math.sin(column * 0.19) * Math.cos(row * 0.23)) *
        (1 - bare) *
        (1 - gridNear(townGrid, x, z) * 0.9) ||
    !isDryGround(x, z, 5)
  ) {
    return null;
  }
  const nearbyCabin = cabinAt(Math.floor(x / CABIN_CELL), Math.floor(z / CABIN_CELL));
  if (nearbyCabin && Math.hypot(nearbyCabin.x - x, nearbyCabin.z - z) < 13) {
    return null;
  }
  const nearbyBuilding = buildingAt(Math.floor(x / BUILDING_CELL), Math.floor(z / BUILDING_CELL));
  if (nearbyBuilding && Math.hypot(nearbyBuilding.x - x, nearbyBuilding.z - z) < 12) {
    return null;
  }
  return {
    x,
    z,
    y,
    s: (8 + hashCell(column, row, 3) * 7) * (1 - smoothstep(67, 70, latitude) * 0.45),
    dead: hashCell(column, row, 9) < 0.2,
    key: column + ',' + row,
  };
}, 24000);
