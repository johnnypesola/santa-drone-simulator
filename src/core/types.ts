/** A place on the map. y is height, so the ground plane is x and z. */
export interface GroundPoint {
  x: number;
  z: number;
}

/** Red, green and blue, 0 to 255. */
export type Rgb = [number, number, number];

/** Where a camera stands, and the point it looks at. */
export type CameraView = [x: number, y: number, z: number, atX: number, atY: number, atZ: number];

/** Something the player should be warned about. */
export interface Threat {
  p: GroundPoint & { y: number };
  state?: string;
}

/** Turns a world coordinate into a pixel on one of the maps. */
export type ToPixel = (coordinate: number) => number;
