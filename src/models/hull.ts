import * as THREE from 'three';
import { sampleCurve } from './loft';
import { vec3 } from '../core/math';

export interface Hull {
  x: [back: number, front: number];
  top: number[][];
  bot: number[][];
  wid: number[][];
  sq: number;
}

export const WORN_HULL: Hull = {
  x: [-1.25, 1.3],
  top: [
    [-1.25, 1.56],
    [-1, 1.4],
    [-0.5, 1.1],
    [0, 0.98],
    [0.5, 0.97],
    [0.95, 1.12],
    [1.3, 1.45],
  ],
  bot: [
    [-1.25, 0.74],
    [-1, 0.57],
    [-0.5, 0.48],
    [0.4, 0.48],
    [0.8, 0.62],
    [1.1, 0.95],
    [1.3, 1.38],
  ],
  wid: [
    [-1.25, 0.44],
    [-0.8, 0.52],
    [0, 0.55],
    [0.6, 0.52],
    [1, 0.44],
    [1.3, 0.36],
  ],
  sq: 0.5,
};

export const BOX_HULL: Hull = {
  x: [-1.25, 1.25],
  top: [
    [-1.25, 1.55],
    [-0.62, 1.05],
    [0, 0.98],
    [0.62, 0.98],
    [1.25, 1.4],
  ],
  bot: [
    [-1.25, 0.6],
    [-0.62, 0.48],
    [0, 0.48],
    [0.62, 0.48],
    [1.25, 1.2],
  ],
  wid: [
    [-1.25, 0.5],
    [-0.62, 0.56],
    [0, 0.56],
    [0.62, 0.54],
    [1.25, 0.42],
  ],
  sq: 0.4,
};

export function hullSection(hull: Hull, x: number, segments: number, inset = 0) {
  const top = sampleCurve(hull.top, x);
  const bottom = Math.min(sampleCurve(hull.bot, x) + inset, top - 0.02);
  const halfWidth = sampleCurve(hull.wid, x) - inset;
  const points = [];
  for (let j = 0; j <= segments; j++) {
    const angle = (((j / segments) * 2 - 1) * Math.PI) / 2;
    const sine = Math.sin(angle);
    const rise = 1 - Math.pow(Math.abs(Math.cos(angle)), 0.75);
    points.push(
      vec3(
        x,
        bottom + (top - bottom) * rise,
        halfWidth * Math.sign(sine) * Math.pow(Math.abs(sine), hull.sq) * (0.82 + 0.18 * rise),
      ),
    );
  }
  return points;
}

export function hullGeometry(hull: Hull, columns: number, rows: number, inset: number) {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const ringSize = rows + 1;
  for (let i = 0; i <= columns; i++) {
    const x = hull.x[0] + ((hull.x[1] - hull.x[0]) * i) / columns;
    const ring = hullSection(hull, x, rows, inset);
    const lengths = [0];
    for (let j = 1; j <= rows; j++) {
      lengths.push(lengths[j - 1] + ring[j].distanceTo(ring[j - 1]));
    }
    ring.forEach((p, j) => {
      positions.push(p.x, p.y, p.z);
      uvs.push(i / columns, lengths[j] / lengths[rows]);
    });
  }
  for (let i = 0; i < columns; i++) {
    for (let j = 0; j < rows; j++) {
      const a = i * ringSize + j;
      const b = a + 1;
      const d = a + ringSize;
      const e = d + 1;
      indices.push(a, d, b, b, d, e);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

export function backGeometry(hull: Hull, segments: number, arch: number) {
  const rim = hullSection(hull, hull.x[0], segments);
  const first = rim[0];
  const last = rim[segments];
  const outline = [...rim];
  for (let i = 1; i < 10; i++) {
    const t = i / 10;
    outline.push(
      vec3(
        first.x - 0.03 * Math.sin(t * Math.PI),
        first.y + arch * Math.sin(t * Math.PI),
        last.z + (first.z - last.z) * t,
      ),
    );
  }
  const shape = new THREE.Shape(outline.map((p) => new THREE.Vector2(p.z, p.y)));
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: 0.05, bevelEnabled: false });
  geometry.rotateY(Math.PI / 2);
  geometry.scale(1, 1, -1);
  const index = geometry.index;
  if (!index) {
    const p = geometry.attributes.position.array;
    const uvs = geometry.attributes.uv.array;
    for (let i = 0; i < p.length; i += 9) {
      for (let k = 0; k < 3; k++) {
        [p[i + 3 + k], p[i + 6 + k]] = [p[i + 6 + k], p[i + 3 + k]];
      }
    }
    for (let i = 0; i < uvs.length; i += 6) {
      for (let k = 0; k < 2; k++) {
        [uvs[i + 2 + k], uvs[i + 4 + k]] = [uvs[i + 4 + k], uvs[i + 2 + k]];
      }
    }
  }
  geometry.translate(hull.x[0] - 0.03, 0, 0);
  geometry.computeVertexNormals();
  return geometry;
}

export const RUNNER_PROFILE = [
  [-1.45, 0.16],
  [-1.2, 0.07],
  [-0.4, 0.05],
  [0.5, 0.05],
  [1.05, 0.09],
  [1.45, 0.3],
  [1.68, 0.68],
  [1.58, 1.04],
  [1.3, 1.12],
  [1.16, 0.95],
  [1.26, 0.82],
];
