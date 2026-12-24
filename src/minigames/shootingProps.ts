import * as THREE from 'three';
import { box, cylinder, matteMesh, sphere } from '../graphics/geometry';
import { DARK_WOOD_COLOR, LOG_COLOR, createBeam } from './props';
import { HALF_PI } from '../core/math';
import type { Part } from '../graphics/geometry';

export const RED_COLOR = '#b0211a';

export const WRAPPINGS: [paper: string, ribbon: string][] = [
  ['#c22a24', '#f2d25a'],
  ['#2f7a4a', '#f0e6d8'],
  ['#3a62a8', '#f2d25a'],
  ['#a67c50', '#c22a24'],
  ['#7a3f88', '#f0e6d8'],
  ['#d8a428', '#8a1a1a'],
];

export const parcelParts = ([a, b]: [paper: string, ribbon: string]): Part[] => [
  [box(1.2, 1, 1.1), a, [0, 0, 0]],
  [box(1.24, 1.04, 0.22), b, [0, 0, 0]],
  [box(0.22, 1.04, 1.14), b, [0, 0, 0]],
  [sphere(0.2, 5, 4), b, [-0.18, 0.6, 0], [0, 0, 0.5], [1.4, 0.8, 0.6]],
  [sphere(0.2, 5, 4), b, [0.18, 0.6, 0], [0, 0, -0.5], [1.4, 0.8, 0.6]],
];

export const createTrap = () =>
  matteMesh(
    [box(2.2, 0.9, 1.6), LOG_COLOR, [0, 0.45, 0]],
    [box(0.3, 1.5, 0.3), DARK_WOOD_COLOR, [-0.8, 1.3, 0]],
    [cylinder(0.4, 0.4, 0.3, 8), '#8b9496', [0, 1.05, 0.5], [HALF_PI, 0, 0]],
    [box(2.3, 0.16, 1.7), DARK_WOOD_COLOR, [0, 0.95, 0]],
  );

export function createSign() {
  const g = new THREE.Group();
  const b = createBeam('#f4ec4a');
  const p = matteMesh(...parcelParts(WRAPPINGS[0]));
  p.position.set(1.2, 7.4, 0);
  p.rotation.set(0.4, 0.5, 0.4);
  p.scale.setScalar(1.7);
  const t = createTrap();
  t.scale.setScalar(1.4);
  g.add(
    t,
    p,
    matteMesh(
      [cylinder(0.2, 0.2, 6, 5), DARK_WOOD_COLOR, [-4.4, 3, 0]],
      ...[1.9, 1.35, 0.75, 0.3].map((r, i): Part => [
        cylinder(r, r, 0.2 + i * 0.06, 12),
        i % 2 ? '#efe6d8' : '#c8281a',
        [-4.4, 5.6, 0.1],
        [HALF_PI, 0, 0],
      ]),
    ),
    b,
  );
  g.scale.setScalar(1.3);
  g.userData.beam = b;
  return g;
}
