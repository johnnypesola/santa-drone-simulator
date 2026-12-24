import * as THREE from 'three';
import { box, cylinder, mergeParts } from '../graphics/geometry';
import { seededRandom } from '../core/random';
import { HALF_PI } from '../core/math';
import { createCottage } from '../models/cottage';
import type { Part } from '../graphics/geometry';

export const WARM_LIGHTS = ['#d9a24a', '#c98f45', '#e0b870', '#b9762f'];

// a box building with rows of windows, some lit
function createFlats(
  width: number,
  height: number,
  depth: number,
  wallColor: string,
  columns: number,
  rows: number,
  chance: number,
  extra: Part[] = [],
) {
  const parts: Part[] = [
    [box(width, height, depth), wallColor, [0, height / 2, 0]],
    [box(width + 0.8, 0.7, depth + 0.8), '#f3f8fb', [0, height + 0.3, 0]],
    [box(width + 0.6, 9, depth + 0.6), '#4d565e', [0, -4.4, 0]],
    [box(1.6, 1.8, 1.6), '#7a5a4c', [width * 0.22, height + 1.2, 0]],
    [box(0.25, 6, 0.25), '#2a333a', [width / 2 + 3, 3, depth / 2 + 3]],
    ...extra,
  ];
  const lights: Part[] = [[box(1.1, 0.5, 1.1), '#ffd98a', [width / 2 + 3, 6.1, depth / 2 + 3]]];
  for (let row = 0; row < rows; row++) {
    for (const [count, length, offset, sideways] of [
      [columns, width, depth / 2, 0],
      [columns, width, -depth / 2, 0],
      [columns - 1, depth, width / 2, 1],
      [columns - 1, depth, -width / 2, 1],
    ]) {
      for (let column = 0; column < count; column++) {
        const along = ((column + 0.5) / count) * length - length / 2;
        const y = ((row + 0.55) / rows) * height;
        const on = seededRandom() < chance;
        const distance = offset + Math.sign(offset) * 0.06;
        const pane: Part = [
          new THREE.PlaneGeometry((length / count) * 0.5, (height / rows) * 0.48),
          on ? WARM_LIGHTS[(seededRandom() * 4) | 0] : '#10171c',
          sideways ? [distance, y, along] : [along, y, distance],
          [0, sideways ? HALF_PI : 0, 0],
        ];
        (on ? lights : parts).push(pane);
      }
    }
  }
  return [mergeParts(parts), mergeParts(lights)];
}

// a proper high-rise with a helipad on the roof; only the bigger cities can afford them
function createSkyscraper() {
  const [a, b] = createFlats(16, 70, 16, '#7f8b95', 5, 17, 0.2);
  const P: Part[] = [
    [box(12, 3.4, 12), '#59646c', [0, 72, 0]],
    [cylinder(9.4, 8.4, 1.4, 16), '#3a4248', [0, 74.6, 0]],
    [cylinder(9.2, 9.2, 0.14, 16), '#20262a', [0, 75.4, 0]],
    [box(17.2, 1.6, 17.2), '#59646c', [0, 24, 0]],
    [box(17.2, 1.6, 17.2), '#59646c', [0, 48, 0]],
  ];
  const L: Part[] = [[new THREE.RingGeometry(6.2, 7.1, 20).rotateX(-HALF_PI), '#ffcf3a', [0, 75.65, 0]]];
  for (const [w, d, x] of [
    [1.3, 7, -2.2],
    [1.3, 7, 2.2],
    [3.4, 1.3, 0],
  ]) {
    L.push([box(w, 0.12, d), '#f4f4ea', [x, 75.6, 0]]);
  }
  for (let i = 0; i < 8; i++) {
    const q = (i / 8) * HALF_PI * 4;
    L.push([box(0.7, 0.7, 0.7), i % 2 ? '#35e06a' : '#ff2a18', [Math.cos(q) * 9, 75.9, Math.sin(q) * 9]]);
  }
  const join = (g: THREE.BufferGeometry, parts: Part[]) => {
    const m = mergeParts(parts);
    const o = new THREE.BufferGeometry();
    for (const k of ['position', 'normal', 'color']) {
      o.setAttribute(
        k,
        new THREE.Float32BufferAttribute([...g.attributes[k].array, ...m.attributes[k].array], 3),
      );
    }
    return o;
  };
  return [join(a, P), join(b, L)];
}

const cottageGeometries = createCottage().children.map((c) => (c as THREE.Mesh).geometry);

export type BuildingKind = 'house' | 'block' | 'tower' | 'sky' | 'cottage';

interface BuildingModel {
  /** What the moon lights, and the lit windows. */
  g: THREE.BufferGeometry[];
  /** Radius and height, for bumping into. */
  r: number;
  h: number;
}

export const BUILDING_KINDS: Record<BuildingKind, BuildingModel> = {
  house: {
    g: createFlats(10, 6, 8, '#d9c48a', 3, 2, 0.22, [
      [box(11, 0.5, 5.4), '#f3f8fb', [0, 7.6, 2.3], [0.55, 0, 0]],
      [box(11, 0.5, 5.4), '#f3f8fb', [0, 7.6, -2.3], [-0.55, 0, 0]],
    ]),
    r: 6,
    h: 9,
  },
  block: { g: createFlats(16, 17, 11, '#cfc3b2', 5, 5, 0.13), r: 8.5, h: 18 },
  tower: { g: createFlats(13, 34, 13, '#a9b4bd', 4, 10, 0.1), r: 8, h: 35 },
  sky: { g: createSkyscraper(), r: 9.5, h: 76 },
  cottage: { g: cottageGeometries, r: 5.5, h: 8 },
};
