import * as THREE from 'three';
import { box, cone, cylinder, matteMesh, sphere } from '../graphics/geometry';
import { HALF_PI } from '../core/math';
import { DARK_WOOD_COLOR, LOG_COLOR, createBeam } from './props';
import type { Part } from '../graphics/geometry';

export const RED_COLOR = '#b0211a';

type FishKind = [name: string, back: string, belly: string];

export const FISH_KINDS: FishKind[] = [
  ['pike', '#6d7a3a', '#c9c08a'],
  ['zander', '#7f8a78', '#d8dccf'],
  ['perch', '#5f7a34', '#d8792a'],
  ['burbot', '#5a4630', '#b59a6a'],
  ['salmon', '#8fa3ad', '#e59a86'],
  ['whitefish', '#a9b9bf', '#eef2f2'],
];

export const createFish = ([, a, b]: FishKind) =>
  matteMesh(
    [sphere(0.62, 10, 7), a, [0, 0, 0], [0, 0, 0], [2.5, 0.95, 0.6]],
    [sphere(0.56, 8, 6), b, [0.05, -0.16, 0], [0, 0, 0], [2.3, 0.75, 0.62]],
    [cone(0.62, 1, 4), a, [-1.85, 0, 0], [0, 0, -HALF_PI], [1, 1, 0.22]],
    [cone(0.42, 0.7, 4), a, [-0.2, 0.68, 0], [0, 0, 0.3], [1.3, 1, 0.16]],
    [cone(0.25, 0.5, 4), b, [0.35, -0.62, 0], [0, 0, 2.7], [1, 1, 0.2]],
    ...[-1, 1].flatMap((s): Part[] => [
      [sphere(0.13, 6, 5), '#f2eeda', [1.1, 0.16, s * 0.28]],
      [sphere(0.07, 5, 4), '#0a0c0e', [1.16, 0.17, s * 0.37]],
    ]),
    [box(0.5, 0.06, 0.5), '#2a1512', [1.38, -0.12, 0], [0, 0, 0.25]],
  );

export const JUNK_KINDS: [remark: string, parts: () => Part[]][] = [
  [
    'An old boot. It is not even a pair',
    () => [
      [box(1.5, 0.5, 0.7), '#3a2a20', [0.3, -0.4, 0]],
      [cylinder(0.36, 0.4, 1.2, 8), '#4a3628', [-0.25, 0.3, 0]],
      [box(1.6, 0.14, 0.76), '#15110e', [0.3, -0.68, 0]],
    ],
  ],
  [
    'A bicycle wheel. The rest is still down there',
    () => [
      [new THREE.TorusGeometry(1, 0.13, 5, 14), '#22282a', [0, 0, 0]],
      ...[0, 1, 2, 3].map((i): Part => [box(1.9, 0.05, 0.05), '#a8b0b2', [0, 0, 0], [0, 0, i * 0.785]]),
      [cylinder(0.14, 0.14, 0.3, 6), '#a8b0b2', [0, 0, 0], [HALF_PI, 0, 0]],
    ],
  ],
  [
    'Something from a submarine. They want it back',
    () => [
      [cylinder(0.34, 0.34, 2.2, 8), '#39464a', [0, 0, 0]],
      [cylinder(0.4, 0.4, 0.5, 8), '#2a3336', [0.2, 1.1, 0], [0, 0, HALF_PI]],
      [cylinder(0.28, 0.28, 0.06, 8), '#5ad0e8', [0.5, 1.1, 0], [0, 0, HALF_PI]],
      [box(1, 0.12, 0.12), '#39464a', [0, -0.6, 0]],
    ],
  ],
  [
    'A drone. A real one',
    () => [
      [box(1.1, 0.3, 0.6), '#50585a', [0, 0, 0]],
      [box(2.4, 0.1, 0.14), '#2a2f32', [0, 0.1, 0], [0, 0.6, 0]],
      [box(2.4, 0.1, 0.14), '#2a2f32', [0, 0.1, 0], [0, -0.6, 0]],
      [sphere(0.16, 5, 4), '#ff3018', [0.55, 0, 0]],
    ],
  ],
  [
    'A road sign. That explains the traffic',
    () => [
      [new THREE.CylinderGeometry(1.1, 1.1, 0.1, 3), '#d8281a', [0, 0.3, 0], [HALF_PI, 0, 0]],
      [new THREE.CylinderGeometry(0.75, 0.75, 0.14, 3), '#f2c81c', [0, 0.3, 0], [HALF_PI, 0, 0]],
      [cylinder(0.08, 0.08, 1.6, 5), '#8b9496', [0, -0.9, -0.1]],
    ],
  ],
  [
    'A christmas present from last year',
    () => [
      [box(1.3, 1, 1.1), '#7a6a4a', [0, 0, 0]],
      [box(1.34, 1.04, 0.2), '#8a2a22', [0, 0, 0]],
      [box(0.2, 1.04, 1.14), '#8a2a22', [0, 0, 0]],
      [sphere(0.22, 5, 4), '#3f6a3a', [0.4, 0.55, 0.2]],
    ],
  ],
];

export function createSign() {
  const g = new THREE.Group();
  const b = createBeam('#ff7ac8');
  const f = createFish(FISH_KINDS[4]);
  f.position.set(-3.4, 6.2, 0);
  f.scale.setScalar(1.5);
  g.add(
    matteMesh(
      [cylinder(4, 4, 0.4, 12), '#d5e6ee', [0, 0.25, 0]],
      [cylinder(1.1, 1.1, 0.46, 10), '#06141c', [0, 0.27, 0]],
      [box(1.8, 1.4, 1.4), LOG_COLOR, [2.4, 1, 0]],
      [cylinder(0.2, 0.2, 6, 5), DARK_WOOD_COLOR, [-3.4, 3, 0]],
      [cylinder(0.1, 0.16, 4, 5), LOG_COLOR, [0.9, 2.2, 0], [0, 0, 0.8]],
    ),
    f,
    b,
  );
  g.scale.setScalar(1.35);
  g.userData.beam = b;
  return g;
}
