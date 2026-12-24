import { COUNTRIES, LAKES } from './finlandData';
import { UNITS_PER_KM, fromLatLon, latitudeOf } from './geo';
import { ICE, SEA, finlandMask, gridNear, surfaceGrid } from './terrain';
import { type City, CITIES } from './cities';

const ringBounds = (rings: number[][]) => {
  const box = [1e9, 1e9, -1e9, -1e9];
  for (const ring of rings) {
    for (let i = 0; i < ring.length; i += 2) {
      box[0] = Math.min(box[0], ring[i]);
      box[2] = Math.max(box[2], ring[i]);
      box[1] = Math.min(box[1], ring[i + 1]);
      box[3] = Math.max(box[3], ring[i + 1]);
    }
  }
  return box;
};

const NAMED_LAKES = LAKES.filter(([name]) => name).map(([name, rings]) => ({
  name,
  rings,
  box: ringBounds(rings),
}));

const isInside = (rings: number[][], x: number, y: number) => {
  let inside = false;
  for (const ring of rings) {
    for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) {
      if (
        ring[i + 1] > y !== ring[j + 1] > y &&
        x < ((ring[j] - ring[i]) * (y - ring[i + 1])) / (ring[j + 1] - ring[i + 1]) + ring[i]
      ) {
        inside = !inside;
      }
    }
  }
  return inside;
};

/** The biggest lakes are many lakes joined together, so tell which part this is. */
const LAKE_PARTS: Record<string, [name: string, lat: number, lon: number][]> = {
  Saimaa: [
    ['Saimaa', 61.3, 28.2],
    ['Haukivesi', 62.1, 28.5],
    ['Kallavesi', 62.85, 27.7],
    ['Pyhäselkä', 62.5, 29.75],
    ['Puruvesi', 61.85, 29.4],
  ],
  Päijänne: [
    ['Päijänne', 61.6, 25.5],
    ['Keitele', 62.9, 26],
    ['Konnevesi', 62.6, 26.5],
  ],
};

export interface Whereabouts {
  text: string;
  /** Inside Finland, or on a sea that still counts. */
  home: boolean;
  city?: City;
}

export function whereIs(x: number, z: number): Whereabouts {
  const mapX = (x / UNITS_PER_KM) * 10;
  const mapZ = (z / UNITS_PER_KM) * 10;
  const lat = latitudeOf(z);
  const lon = 26 + x / UNITS_PER_KM / 111.2 / Math.cos((lat * Math.PI) / 180);
  const surface = gridNear(surfaceGrid, x, z);
  const home = gridNear(finlandMask, x, z) > 100;
  let nearest = CITIES[0];
  let nearestDistance = 1e9;
  for (const city of CITIES) {
    const distance = Math.hypot(city.x - x, city.z - z);
    if (distance < nearestDistance) {
      nearestDistance = distance;
      nearest = city;
    }
  }
  if (nearestDistance < (nearest.mark === 'pole' ? 150 : nearest.r)) {
    return { text: nearest.name, city: nearest, home: true };
  }
  if (surface === SEA) {
    return {
      text:
        lat < 60.6 && lon > 22.9
          ? 'Gulf of Finland'
          : lat < 60.7 && lon > 20.4
            ? 'Archipelago Sea'
            : lat > 69
              ? 'Arctic Ocean'
              : 'Gulf of Bothnia',
      home: true,
    };
  }
  if (!home) {
    for (const country in COUNTRIES) {
      if (country !== 'Finland' && isInside(COUNTRIES[country], mapX, mapZ)) {
        return { text: country, home: false };
      }
    }
  }
  if (surface === ICE) {
    for (const { name: lakeName, rings, box } of NAMED_LAKES) {
      if (mapX > box[0] && mapX < box[2] && mapZ > box[1] && mapZ < box[3] && isInside(rings, mapX, mapZ)) {
        if (!LAKE_PARTS[lakeName]) {
          return { text: lakeName, home: true };
        }
        let part = lakeName;
        let distance = 1e9;
        for (const [partName, partLat, partLon] of LAKE_PARTS[lakeName]) {
          const city = fromLatLon(partLat, partLon);
          const partDistance = Math.hypot(city.x - x, city.z - z);
          if (partDistance < distance) {
            distance = partDistance;
            part = partName;
          }
        }
        return { text: part, home: true };
      }
    }
  }
  return { text: 'Near ' + nearest.name, home: true };
}
