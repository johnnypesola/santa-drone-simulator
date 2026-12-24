import * as THREE from 'three';
import { type Part, box, mergeParts } from '../graphics/geometry';
import { matteMaterial } from '../graphics/ps1';

export function createPerson(vest: string, trousers = '#1c2a4a', { writes = false } = {}) {
  const parts: Part[] = [
    [box(0.42, 0.75, 0.5), vest, [0, 1.12, 0]],
    [box(0.44, 0.1, 0.52), '#e8eef0', [0, 1.02, 0]],
    [box(0.26, 0.28, 0.24), '#e0a07a', [0.02, 1.66, 0]],
    [box(0.3, 0.14, 0.3), '#16181f', [0, 1.83, 0]],
  ];
  for (const side of [-1, 1]) {
    parts.push([box(0.2, 0.8, 0.2), trousers, [0, 0.4, side * 0.14]]);
    parts.push(
      writes
        ? [box(0.5, 0.15, 0.15), vest, [0.24, 1.2, side * 0.26], [0, 0, 0.25]]
        : [box(0.16, 0.65, 0.15), vest, [0.02, 1.1, side * 0.34]],
    );
  }
  if (writes) {
    parts.push([box(0.06, 0.4, 0.32), '#f4f1e6', [0.52, 1.32, 0], [0, 0, -0.9]]);
  }
  return new THREE.Mesh(mergeParts(parts), matteMaterial);
}
