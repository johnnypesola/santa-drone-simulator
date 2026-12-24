import * as THREE from 'three';
import { type Part, box, cone, cylinder, extrudedPlate, groupOf, mergeParts } from '../graphics/geometry';
import { HALF_PI } from '../core/math';
import { glowingMaterial, matteMaterial } from '../graphics/ps1';

export function createHornet() {
  const hull = '#8d99a3';
  const dark = '#77838d';
  const light = '#a3aeb6';
  const parts: Part[] = [
    [cylinder(0.95, 0.75, 6.5, 8), hull, [-0.5, 0, 0], [0, 0, -HALF_PI], [1, 1, 1.25]],
    [cone(0.75, 4.6, 8), light, [5, 0, 0], [0, 0, -HALF_PI]],
    [cylinder(0.62, 0.72, 5, 7), dark, [-4.6, -0.05, 0.72], [0, 0, HALF_PI]],
    [cylinder(0.62, 0.72, 5, 7), dark, [-4.6, -0.05, -0.72], [0, 0, HALF_PI]],
    [box(4, 1, 0.9), dark, [-1, -0.35, 1.05]],
    [box(4, 1, 0.9), dark, [-1, -0.35, -1.05]],
  ];
  for (const side of [-1, 1]) {
    parts.push([
      extrudedPlate(
        [
          [4.4, side * 0.5],
          [0.6, side * 1.9],
          [0.2, side * 5.6],
          [-1.6, side * 5.6],
          [-2.8, side * 0.8],
        ],
        0.16,
      ),
      hull,
      [0, 0.2, 0],
    ]);
    parts.push([
      extrudedPlate(
        [
          [-4.6, side * 0.9],
          [-6.4, side * 3.4],
          [-7.4, side * 3.4],
          [-6.9, side * 0.9],
        ],
        0.12,
      ),
      dark,
      [0, 0, 0],
    ]);
    parts.push([
      extrudedPlate(
        [
          [-2.7, 0],
          [-4.6, -2.9],
          [-5.8, -2.9],
          [-5.4, 0],
        ],
        0.12,
      ),
      light,
      [0, 0.4, side * 0.95],
      [HALF_PI + side * 0.35, 0, 0],
    ]);
    parts.push([cylinder(0.11, 0.11, 2.8, 5), '#e6ebee', [-0.6, 0.1, side * 5.75], [0, 0, HALF_PI]]);
    parts.push(
      [cylinder(0.45, 0.45, 0.06, 10), '#f4f6f8', [-0.9, 0.24, side * 3.6]],
      [cylinder(0.24, 0.24, 0.08, 8), '#1f58b0', [-0.9, 0.24, side * 3.6]],
    );
  }
  const group = groupOf(
    [mergeParts(parts), matteMaterial],
    [
      mergeParts([
        [new THREE.SphereGeometry(0.62, 7, 5), '#e0a83c', [2.7, 0.72, 0], [0, 0, 0], [2.1, 0.9, 0.8]],
      ]),
      matteMaterial,
    ],
  );
  const fire = new THREE.Mesh(
    mergeParts([
      [cone(0.5, 3.4, 6), '#ffb040', [-8.6, -0.05, 0.72], [0, 0, HALF_PI]],
      [cone(0.5, 3.4, 6), '#ffb040', [-8.6, -0.05, -0.72], [0, 0, HALF_PI]],
      [cone(0.26, 2, 5), '#dff0ff', [-7.9, -0.05, 0.72], [0, 0, HALF_PI]],
      [cone(0.26, 2, 5), '#dff0ff', [-7.9, -0.05, -0.72], [0, 0, HALF_PI]],
    ]),
    glowingMaterial,
  );
  group.add(fire);
  group.userData.fire = fire;
  return group;
}

const missileGeometry = mergeParts([
  [cylinder(0.2, 0.2, 3, 6), '#f0f3f5', [0, 0, 0], [0, 0, HALF_PI]],
  [cone(0.2, 0.7, 6), '#ff5a3c', [1.85, 0, 0], [0, 0, -HALF_PI]],
  [box(0.8, 0.04, 1.4), '#8d99a3', [-1.1, 0, 0]],
  [box(0.8, 1.4, 0.04), '#8d99a3', [-1.1, 0, 0]],
]);
const missileFlame = mergeParts([[cone(0.3, 2.2, 6), '#ffc860', [-2.6, 0, 0], [0, 0, HALF_PI]]]);

export const createMissile = () => groupOf([missileGeometry, matteMaterial], [missileFlame, glowingMaterial]);
