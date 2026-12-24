import * as THREE from 'three';
import { box, cylinder, mergeParts } from '../graphics/geometry';
import { matteMaterial } from '../graphics/ps1';
import { HALF_PI } from '../core/math';
import { ODDITIES } from '../config';
import type { Part } from '../graphics/geometry';

const BALLOON_COLORS = [
  ['#a8322a', '#d8cfb4'],
  ['#2f4f86', '#d0a03c'],
  ['#5a7a34', '#d8cfb4'],
  ['#7a3f78', '#d98a3a'],
  ['#c0662a', '#33525c'],
];

export const envelopeGeometries = BALLOON_COLORS.map(([a, b]) => {
  const P = [
    [0, -15],
    [2.2, -14],
    [6, -9],
    [9.6, -3],
    [11, 3],
    [9.8, 8],
    [6.4, 11.6],
    [0, 13],
  ].map((p) => new THREE.Vector2(...p));
  return mergeParts(
    Array.from({ length: 12 }, (_, i): Part => [
      new THREE.LatheGeometry(P, 1, (i * Math.PI) / 6, Math.PI / 6),
      i % 2 ? a : b,
    ]),
  );
});

export const basketGeometry = mergeParts([
  [box(3, 2.2, 3), '#6d4a28', [0, -21, 0]],
  [box(3.3, 0.4, 3.3), '#3c2816', [0, -19.8, 0]],
  ...[
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ].map(([a, b]): Part => [
    cylinder(0.08, 0.08, 5.6, 4),
    '#2c2a26',
    [a * 1.5, -17.2, b * 1.5],
    [b * -0.06, 0, a * 0.06],
  ]),
  [box(0.6, 1.1, 0.6), '#24344a', [-0.6, -19.3, 0.4]],
  [box(0.45, 0.45, 0.45), '#e0a07a', [-0.6, -18.5, 0.4]],
  [box(0.6, 1.1, 0.6), '#8f2a1e', [0.7, -19.3, -0.3]],
  [box(0.45, 0.45, 0.45), '#e0a07a', [0.7, -18.5, -0.3]],
  [box(0.8, 0.5, 0.8), '#7c8486', [0, -16.6, 0]],
]);

export const flameMaterial = new THREE.MeshBasicMaterial({ color: '#ffc45a', fog: false });

export const flameGeometry = new THREE.ConeGeometry(0.9, 4.6, 6).translate(0, -13.8, 0);

export function createSaucer() {
  const group = new THREE.Group();
  const body = new THREE.Mesh(
    mergeParts([
      [new THREE.SphereGeometry(10, 16, 6), '#7d8a8c', [0, 0, 0], [0, 0, 0], [1, 0.2, 1]],
      [cylinder(5.6, 8.4, 1.6, 16), '#566264', [0, 1.8, 0]],
      [cylinder(4.6, 3.2, 1.4, 12), '#39464a', [0, -2.2, 0]],
    ]),
    matteMaterial,
  );
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(4.2, 10, 6, 0, 6.29, 0, HALF_PI).translate(0, 2.4, 0),
    new THREE.MeshBasicMaterial({ color: '#8fe8b0', transparent: true, opacity: 0.55, fog: false }),
  );
  const pilot = new THREE.Mesh(
    mergeParts([
      [new THREE.SphereGeometry(1.1, 7, 5), '#6f8f62', [0, 4.4, 0], [0, 0, 0], [1, 1.25, 1]],
      [box(0.8, 1.4, 0.9), '#5a7650', [0, 2.8, 0]],
      [box(0.2, 0.55, 0.5), '#0a0c0a', [1, 4.5, 0.45], [0.4, 0, 0]],
      [box(0.2, 0.55, 0.5), '#0a0c0a', [1, 4.5, -0.45], [-0.4, 0, 0]],
    ]),
    matteMaterial,
  );
  group.add(body, dome, pilot);
  const lamps = Array.from({ length: 10 }, (_, i) => {
    const lamp = new THREE.Mesh(box(1, 0.8, 1), new THREE.MeshBasicMaterial({ fog: false }));
    lamp.position.set(Math.cos(i * 0.628) * 9.4, 0, Math.sin(i * 0.628) * 9.4);
    group.add(lamp);
    return lamp;
  });
  const ray = new THREE.Mesh(
    new THREE.CylinderGeometry(3, ODDITIES.beam, 1, 16, 1, true).translate(0, -0.5, 0),
    new THREE.MeshBasicMaterial({
      color: '#7dffb0',
      transparent: true,
      opacity: 0.2,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
      side: THREE.DoubleSide,
    }),
  );
  ray.position.y = -2.5;
  group.add(ray);
  group.userData = { lamps, ray };
  group.visible = false;
  return group;
}
