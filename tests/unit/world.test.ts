import { describe, expect, it } from 'vitest';
import { TUNE } from '../../src/config';
import { pickChimneys } from '../../src/world/chimneys';
import { CITIES, NORTH_POLE } from '../../src/world/cities';
import { UNITS_PER_KM, WORLD_EDGE, fromLatLon, latitudeOf } from '../../src/world/geo';
import { groundHeight, isSea } from '../../src/world/terrain';
import { whereIs } from '../../src/world/whereIs';

describe('the map', () => {
  it('turns latitude into a position and back', () => {
    expect(latitudeOf(fromLatLon(66.5, 25).z)).toBeCloseTo(66.5);
  });
  it('has north upwards', () => {
    expect(NORTH_POLE.z).toBeLessThan(fromLatLon(60, 25).z);
  });
  it('keeps every city inside the world', () => {
    for (const { name, x, z } of CITIES) {
      expect(x > WORLD_EDGE.x0 && x < WORLD_EDGE.x1, name).toBe(true);
      expect(z > WORLD_EDGE.z0 && z < WORLD_EDGE.z1, name).toBe(true);
    }
  });
});

describe('whereIs', () => {
  const at = (lat: number, lon: number) => {
    const { x, z } = fromLatLon(lat, lon);
    return whereIs(x, z);
  };
  it('knows the cities', () => {
    for (const city of CITIES) {
      expect(whereIs(city.x, city.z).city).toBe(city);
    }
  });
  it('knows the sea', () => {
    expect(at(59.8, 25.5)).toMatchObject({ text: 'Gulf of Finland', home: true });
  });
  it('knows when you have left Finland', () => {
    expect(at(66.5, 21)).toMatchObject({ text: 'Sweden', home: false });
  });
});

describe('pickChimneys', () => {
  const start = fromLatLon(66.62, 25.75);
  const rounds = Array.from({ length: 5 }, () => pickChimneys(TUNE.presents, start));

  it('finds an address for every present', () => {
    for (const chimneys of rounds) {
      expect(chimneys).toHaveLength(TUNE.presents);
      expect(new Set(chimneys.map(({ x, z }) => `${x},${z}`)).size).toBe(TUNE.presents);
    }
  });
  it('puts them on dry land, above the ground, and not delivered yet', () => {
    for (const chimney of rounds.flat()) {
      expect(isSea(chimney.x, chimney.z)).toBe(false);
      expect(chimney.top).toBeGreaterThan(groundHeight(chimney.x, chimney.z));
      expect(chimney.done).toBe(false);
    }
  });
  it('spreads them out', () => {
    for (const chimneys of rounds) {
      const [a, b] = chimneys;
      expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(UNITS_PER_KM);
    }
  });
});
