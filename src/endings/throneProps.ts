import * as THREE from 'three';
import { type Part, box, cone, cylinder, matteMesh, sphere, stretchBetween } from '../graphics/geometry';
import { vec3 } from '../core/math';

export const RED_COLOR = '#a81c1c';

export const FUR_COLOR = '#ece7da';

export const SKIN_COLOR = '#e0a07a';

export const GOLD_COLOR = '#d9a236';

export const WOOD_COLOR = '#4a2c18';

// All figures here face +Z, towards the camera.
export function createCourtElf(coat: string, pose: 'stand' | 'kneel' = 'stand') {
  const group = new THREE.Group();
  const top = new THREE.Group();
  const hat = coat === RED_COLOR ? '#2c6a44' : RED_COLOR;
  const kneeling = pose === 'kneel';
  const hipHeight = kneeling ? 0.75 : 1.25;
  if (kneeling) {
    group.add(
      matteMesh(
        [box(0.32, 0.3, 1), '#3a2a20', [-0.24, 0.16, -0.25]],
        [box(0.32, 0.3, 1), '#3a2a20', [0.24, 0.16, -0.25]],
        [box(0.3, 0.26, 0.5), '#6d4a28', [-0.24, 0.14, -0.95]],
        [box(0.3, 0.26, 0.5), '#6d4a28', [0.24, 0.14, -0.95]],
      ),
    );
  } else {
    group.add(
      matteMesh(
        [box(0.3, 1.2, 0.3), '#3a2a20', [-0.22, 0.6, 0]],
        [box(0.3, 1.2, 0.3), '#3a2a20', [0.22, 0.6, 0]],
        [box(0.32, 0.25, 0.7), '#6d4a28', [-0.22, 0.13, 0.16]],
        [box(0.32, 0.25, 0.7), '#6d4a28', [0.22, 0.13, 0.16]],
      ),
    );
  }
  top.position.set(0, hipHeight - 0.4, kneeling ? -0.35 : 0);
  top.add(
    matteMesh(
      [cylinder(0.42, 0.56, 1.2, 8), coat, [0, 0.7, 0]],
      [cylinder(0.58, 0.58, 0.16, 8), GOLD_COLOR, [0, 0.3, 0]],
      [cylinder(0.5, 0.4, 0.16, 8), FUR_COLOR, [0, 1.3, 0]],
      [sphere(0.42), SKIN_COLOR, [0, 1.7, 0]],
      [cone(0.14, 0.5, 4), SKIN_COLOR, [-0.52, 1.75, 0], [0, 0, 1.3]],
      [cone(0.14, 0.5, 4), SKIN_COLOR, [0.52, 1.75, 0], [0, 0, -1.3]],
      [sphere(0.09, 5, 4), '#d8604a', [0, 1.66, 0.42]],
      [box(0.08, 0.1, 0.05), '#15171c', [-0.15, 1.8, 0.39]],
      [box(0.08, 0.1, 0.05), '#15171c', [0.15, 1.8, 0.39]],
      [cone(0.45, 1.1, 8), hat, [0, 2.45, -0.08], [-0.2, 0, 0]],
      [cylinder(0.46, 0.46, 0.16, 8), FUR_COLOR, [0, 2, 0]],
      [sphere(0.12, 5, 4), GOLD_COLOR, [0, 3, -0.2]],
    ),
  );
  const arms = [-1, 1].map((s) => {
    const arm = matteMesh([cylinder(0.13, 0.15, 1, 6), coat]);
    arm.userData.from = vec3(s * 0.45, 1.15, 0);
    arm.userData.hand = matteMesh([sphere(0.15, 6, 4), SKIN_COLOR]);
    top.add(arm, arm.userData.hand);
    return arm;
  });
  const reach = (i: number, x: number, y: number, z: number) => {
    const hand = vec3(x, y, z);
    stretchBetween(arms[i], arms[i].userData.from, hand);
    arms[i].userData.hand.position.copy(hand);
  };
  reach(0, -0.6, 0.35, 0.3);
  reach(1, 0.6, 0.35, 0.3);
  group.add(top);
  group.userData = { top, reach };
  return group;
}

export function createPalmLeaf() {
  // a palm leaf on a long pole, held at the origin
  const parts: Part[] = [[cylinder(0.07, 0.09, 6.4, 6), '#7a5a30', [0, 2.6, 0]]];
  for (let i = 0; i < 13; i++) {
    const along = i / 12;
    const y = 5 + along * 4.2;
    const length = Math.sin(0.35 + along * 2.6) * 1.75;
    for (const side of [-1, 1]) {
      parts.push([
        box(length, 0.3, 0.06),
        i % 2 ? '#2f7a3c' : '#439a4c',
        [side * length * 0.46, y + length * 0.18, -0.05 * i],
        [0, side * 0.15, side * 0.42],
      ]);
    }
  }
  parts.push([cylinder(0.05, 0.1, 4.4, 5), '#8fae4a', [0, 7, -0.3], [-0.12, 0, 0]]);
  const group = new THREE.Group();
  group.add(matteMesh(...parts));
  return group;
}
