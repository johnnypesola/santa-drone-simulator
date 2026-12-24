import * as THREE from 'three';
import { clamp } from '../core/math';
import { BRIDGE, CAVE } from '../config';
import { groundHeight } from '../world/terrain';
import type { GroundPoint } from '../core/types';

interface PassageBase extends GroundPoint {
  /** The way through it, and the way across. */
  tx: number;
  tz: number;
  cx: number;
  cz: number;
  /** The model, only there while the sleigh is near. */
  g: THREE.Group | null;
  told?: boolean;
  /** Its magic has been given. */
  used?: boolean;
}

export interface Rock extends GroundPoint {
  r: number;
  len: number;
  /** Hangs from the roof. */
  down: boolean;
  y0: number;
  y1: number;
}

export interface Cave extends PassageBase {
  type: 'cave';
  bend: number;
  /** Height of the floor at each section. */
  floor: number[];
  rocks: Rock[];
  eyes: { m: THREE.Mesh; x: number; z: number; t: number }[];
  /** Which end the sleigh came in by, -1 or 1. */
  from: number;
}

export interface Bridge extends PassageBase {
  type: 'bridge';
  /** From the middle to the shore, to the end of the ramp, and to a tower. */
  shore: number;
  half: number;
  post: number;
  /** Height of the deck, and of the ground at both ends. */
  y: number;
  ends: number[];
  yaw: number;
  cars: { m: THREE.Group; u: number; s: number; v: number }[];
  /** The sleigh has been on the road, and the cars have complained. */
  honked?: boolean;
  /** Which side of the bridge the sleigh is on. */
  side: number;
}

export type Passage = Cave | Bridge;

/** Where a passage is and which way it runs. */
export type Axis = Pick<Passage, 'x' | 'z' | 'tx' | 'tz'>;

/** The line that a tunnel follows. */
export type TunnelAxis = Axis & Pick<Cave, 'bend'>;

type Point = [x: number, y: number, z: number];

export const HALF_TURN = Math.PI;

export const TUNNEL_SQUARENESS = 2 / 2.6; // E: how square the tunnel is

export const ROCK_COLORS = ['#4a525c', '#565f69', '#3f464f', '#626b74'];

export const OUTER_ROCK_COLORS = ['#4a5158', '#3f464d', '#565d63'];

export const SNOW_COLORS = ['#b9cad5', '#a6bac7', '#cbd9e1'];

export const ARCH_POINTS = 13;

export const CAVE_SECTIONS = 41;

export const toLocal = (cave: Axis, x: number, z: number): [along: number, across: number] => {
  const dx = x - cave.x;
  const dz = z - cave.z;
  return [dx * cave.tx + dz * cave.tz, -dx * cave.tz + dz * cave.tx];
};

export const toWorld = (cave: Axis, along: number, across: number): [x: number, z: number] => [
  cave.x + cave.tx * along - cave.tz * across,
  cave.z + cave.tz * along + cave.tx * across,
];

export const tunnelCenter = (cave: Pick<Cave, 'bend'>, along: number) =>
  cave.bend * Math.cos((HALF_TURN * clamp(along / CAVE.half, -1, 1)) / 2) ** 2;

export const tunnelFloor = (cave: TunnelAxis, along: number) => {
  let height = 0;
  for (const step of [-14, -7, 0, 7, 14]) {
    height += groundHeight(...toWorld(cave, along + step, tunnelCenter(cave, along + step))) / 5;
  }
  return height;
};

const mouthFlare = (along: number) => Math.min(1, Math.abs(along) / CAVE.half) ** 6;

const hillTaper = (along: number) => Math.min(1, Math.abs(along) / CAVE.half) ** 3;

export const tunnelSize = (along: number) => [
  CAVE.wide + CAVE.mouth * mouthFlare(along),
  CAVE.tall + CAVE.mouth * mouthFlare(along),
];

export const hillSize = (s: number) => [CAVE.foot - 30 * hillTaper(s), CAVE.hill - 32 * hillTaper(s)];

export const roofAt = (along: number, across: number) => {
  const [halfWidth, height] = tunnelSize(along);
  const ratio = Math.abs(across) / halfWidth;
  return ratio >= 1 ? 0 : height * (1 - ratio ** 2.6) ** (1 / 2.6);
};

export const hillAt = (along: number, across: number) => {
  const [halfWidth, height] = hillSize(along);
  const ratio = across / halfWidth;
  return Math.abs(ratio) >= 1 ? -9 : height * (1 - ratio * ratio) ** 0.6;
};

export function createSkin() {
  const positions: number[] = [];
  const colors: number[] = [];
  const color = new THREE.Color();
  return {
    tri(a: Point, b: Point, d: Point, col: string) {
      positions.push(...a, ...b, ...d);
      color.set(col);
      for (let i = 0; i < 3; i++) {
        colors.push(color.r, color.g, color.b);
      }
    },
    quad(a: Point, b: Point, d: Point, e: Point, col: string) {
      this.tri(a, b, d, col);
      this.tri(a, d, e, col);
    },
    done() {
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
      geometry.computeVertexNormals();
      return geometry;
    },
  };
}

export const deckHeight = (bridge: Bridge, along: number) => {
  const slope = clamp((Math.abs(along) - bridge.shore) / (bridge.half - bridge.shore), 0, 1);
  const endHeight = bridge.ends[along < 0 ? 0 : 1];
  return bridge.y + (endHeight - bridge.y) * slope;
}; // o: tx,tz runs across the road, so u runs along it

export const cableHeight = (bridge: Bridge, along: number) => {
  const ratio = Math.abs(Math.abs(along) - bridge.post) / (bridge.post - 2);
  return ratio < 1 ? bridge.y + BRIDGE.tower * (1 - ratio) : -1e9;
};
