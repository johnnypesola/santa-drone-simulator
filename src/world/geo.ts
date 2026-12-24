import type { GroundPoint } from '../core/types';

/** The map is a small Finland: one kilometre is only eight units of flight. */
export const UNITS_PER_KM = 8;

export const CELL_SIZE = 16;

export const BOUNDS_KM = { x0: -440, z0: -920, x1: 350, z1: 650 };

export const fromLatLon = (lat: number, lon: number): GroundPoint => ({
  x: (lon - 26) * Math.cos((lat * Math.PI) / 180) * 111.2 * UNITS_PER_KM,
  z: -(lat - 65) * 111.2 * UNITS_PER_KM,
});

export const latitudeOf = (z: number) => 65 - z / UNITS_PER_KM / 111.2;

export const WORLD_EDGE = {
  x0: -400 * UNITS_PER_KM,
  x1: 315 * UNITS_PER_KM,
  z0: -890 * UNITS_PER_KM,
  z1: 612 * UNITS_PER_KM,
};
