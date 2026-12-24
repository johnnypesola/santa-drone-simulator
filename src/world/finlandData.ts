import countries from './data/countries.json';
import lakes from './data/lakes.json';

/**
 * Compressed Finland. Outlines from Natural Earth (public domain), in tenths of a kilometre
 * from 65 N 26 E. A ring is a flat list: x east, y south, x, y and so on.
 */
export type Ring = number[];

export const COUNTRIES: Record<string, Ring[]> = countries;

/** Most lakes have no name in the map data, and then it is an empty text. */
export const LAKES = lakes as [name: string, rings: Ring[]][];
