import * as THREE from 'three';
import { type Part, box, groupOf, mergeParts } from '../graphics/geometry';
import { HALF_PI } from '../core/math';
import { glowingMaterial, matteMaterial } from '../graphics/ps1';

export function createCottage() {
  const wall = '#a5261d';
  const parts: Part[] = [
    [box(9, 4, 6.4), wall, [0, 2, 0]],
    [box(9.6, 6, 7), '#57616a', [0, -3, 0]],
    [box(1.1, 3, 1.1), '#6d4a3c', [2, 7, -0.8]],
    [box(1.3, 0.3, 1.3), '#fff', [2, 8.6, -0.8]],
    [box(1.3, 2.7, 0.1), '#f3efe4', [0, 1.4, 3.24]],
    [box(1, 2.4, 0.14), '#2f5a44', [0, 1.3, 3.25]],
  ];
  for (const side of [-1, 1]) {
    parts.push([box(10.4, 0.5, 4.7), '#f3f8fb', [0, 5.4, side * 1.85], [side * 0.66, 0, 0]]);
    parts.push([
      new THREE.CylinderGeometry(3.75, 3.75, 0.1, 3),
      wall,
      [side * 4.42, 5, 0],
      [0, 0, HALF_PI],
      [0.78, 1, 1],
    ]);
    for (const z of [-3.24, 3.24]) {
      parts.push([box(1.7, 1.7, 0.1), '#f3efe4', [side * 2.8, 2.3, z]]);
    }
    for (const z of [-3.2, 3.2]) {
      parts.push([box(0.3, 4, 0.3), '#f3efe4', [side * 4.4, 2, z]]);
    }
  }
  const windows: Part[] = [];
  for (const x of [-2.8, 2.8]) {
    for (const z of [-3.3, 3.3]) {
      windows.push([box(1.3, 1.3, 0.1), '#ffcf5a', [x, 2.3, z]]);
    }
  }
  return groupOf([mergeParts(parts), matteMaterial], [mergeParts(windows), glowingMaterial]);
}
