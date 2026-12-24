import type { GroundPoint } from '../core/types';
import { fromLatLon } from './geo';
import type { LandmarkName } from './landmarks';

export interface City extends GroundPoint {
  name: string;
  /** Radius. */
  r: number;
  /** The landmark in the middle, if it has one. */
  mark?: LandmarkName;
}

const CITY_LIST: [name: string, lat: number, lon: number, radius: number, landmark?: LandmarkName][] = [
  ['Helsinki', 60.2, 24.95, 250, 'cathedral'],
  ['Tampere', 61.5, 23.8, 190, 'needle'],
  ['Turku', 60.47, 22.28, 170, 'castle'],
  ['Oulu', 65.01, 25.52, 165, 'policeman'],
  ['Jyväskylä', 62.25, 25.7, 135],
  ['Kuopio', 62.89, 27.65, 130, 'puijo'],
  ['Lahti', 60.98, 25.63, 135, 'jumps'],
  ['Joensuu', 62.6, 29.78, 100],
  ['Lappeenranta', 61.04, 28.16, 95],
  ['Vaasa', 63.09, 21.66, 100],
  ['Pori', 61.48, 21.8, 100],
  ['Rovaniemi', 66.5, 25.73, 110, 'village'],
  ['Kokkola', 63.83, 23.14, 80],
  ['Seinäjoki', 62.79, 22.84, 80],
  ['Kajaani', 64.22, 27.73, 75],
  ['Mikkeli', 61.69, 27.27, 80],
  ['Savonlinna', 61.87, 28.9, 75, 'olavinlinna'],
  ['Kemi', 65.75, 24.6, 70],
  ['Mariehamn', 60.12, 19.95, 60],
  ['Pihtipudas', 63.37, 25.58, 40],
  ['Sodankylä', 67.42, 26.6, 45],
  ['Kuusamo', 65.97, 29.18, 50],
  ['Kittilä', 67.65, 24.9, 40],
  ['Ivalo', 68.66, 27.55, 45],
  ['Utsjoki', 69.9, 27.02, 35],
  ['Hanko', 59.85, 23.0, 45],
  ['North Pole', 72.4, 26, 70, 'pole'],
];

export const CITIES: City[] = CITY_LIST.map(([name, lat, lon, r, mark]) => ({
  name,
  r,
  mark,
  ...fromLatLon(lat, lon),
}));

export const NORTH_POLE = CITIES[CITIES.length - 1];

export const cityAt = (x: number, z: number): City | null => {
  for (const city of CITIES) {
    if (
      Math.abs(city.x - x) < city.r &&
      Math.abs(city.z - z) < city.r &&
      Math.hypot(city.x - x, city.z - z) < city.r
    ) {
      return city;
    }
  }
  return null;
};
