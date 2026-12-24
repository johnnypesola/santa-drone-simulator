import * as THREE from 'three';
import { type Part, box, cylinder, groupOf, mergeParts } from '../graphics/geometry';
import { HALF_PI } from '../core/math';
import { matteMaterial } from '../graphics/ps1';

export function createVehicle(kind: string) {
  const isFireEngine = kind === 'fire';
  const length = isFireEngine ? 6.5 : 4.8;
  const height = isFireEngine ? 2.3 : 1.7;
  const color = isFireEngine ? '#b81f1a' : '#f1f4f6';
  const parts: Part[] = [
    [box(length, height, 2), color, [0, height / 2 + 0.5, 0]],
    [box(length + 0.04, 0.35, 2.04), isFireEngine ? '#f0e030' : '#1b56b8', [0, 1.15, 0]],
    [box(0.9, 0.75, 1.8), '#1c2a38', [length / 2 - 0.4, height * 0.95, 0], [0, 0, 0]],
    [box(0.8, 0.7, 2.06), '#1c2a38', [length / 2 - 1.3, height * 0.95, 0]],
  ];
  for (const x of [-length * 0.3, length * 0.3]) {
    for (const z of [-0.95, 0.95]) {
      parts.push([cylinder(0.45, 0.45, 0.3, 9), '#15171c', [x, 0.45, z], [HALF_PI, 0, 0]]);
    }
  }
  const group = groupOf([mergeParts(parts), matteMaterial]);
  const lamps = [-0.5, 0.5].map((z) => {
    const lamp = new THREE.Mesh(box(0.35, 0.28, 0.6), new THREE.MeshBasicMaterial({ color: '#3f8dff' }));
    lamp.position.set(length / 2 - 1.2, height + 0.62, z);
    group.add(lamp);
    return lamp;
  });
  group.userData.lamps = lamps;
  return group;
}
