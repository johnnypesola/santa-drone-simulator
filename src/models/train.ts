import * as THREE from 'three';
import { buildSled } from './sled';
import { buildReindeer } from './reindeer';
import { addPart } from './addPart';
import { loft } from './loft';
import { vec3 } from '../core/math';
import { trainDetail, trainMaterials } from './trainMaterials';
import type { TrainDetail, TrainMaterials } from './trainMaterials';

const TEAM_POSITIONS = [
  [-0.7, 0.52],
  [-0.7, -0.52],
  [1.4, 0.52],
  [1.4, -0.52],
  [3.5, 0],
];

const SLED_X = -3.9;

function buildTrain(detail: TrainDetail, materials: TrainMaterials) {
  const group = new THREE.Group();
  const sled = buildSled(detail, materials);
  const deer = TEAM_POSITIONS.map(([x, z], i) => {
    const d = buildReindeer(detail, materials, i === 4);
    d.position.set(x, 0, z);
    d.userData.i = i;
    group.add(d);
    return d;
  });
  sled.position.x = SLED_X;
  group.add(sled);
  const addCord = (pts: number[][], r = 0.013) =>
    addPart(
      group,
      loft(
        pts.map((p) => [...p, r, r]),
        { radial: 4, samples: detail.smp ? 40 : 8 },
      ),
      materials.leather,
      'reindeer',
    );
  const k = detail.fat ? 1.6 : 1;
  addCord(
    [
      [SLED_X + 1.1, 0.55, 0],
      [-2, 0.62, 0],
      [0, 0.72, 0],
      [2, 0.78, 0],
      [3, 0.82, 0],
      [4.05, 0.92, 0],
    ],
    0.018 * k,
  );
  TEAM_POSITIONS.slice(0, 4).forEach(([x, z]) =>
    addCord(
      [
        [x - 1.2, 0.66, 0],
        [x - 0.3, 0.82, z * 0.55],
        [x + 0.5, 0.95, z * 0.7],
      ],
      0.012 * k,
    ),
  );
  for (const s of [-1, 1]) {
    addCord(
      [
        [SLED_X + 0.55, 1.23, s * 0.16],
        [-2.2, 1.18, s * 0.3],
        [-0.2, 1.34, s * 0.26],
        [2, 1.4, s * 0.14],
        [3.4, 1.3, s * 0.16],
        [4.6, 1.44, s * 0.08],
      ],
      0.01 * k,
    );
  }
  group.traverse((o) => {
    if (o instanceof THREE.Mesh) {
      o.geometry.computeBoundingSphere();
    }
  });
  return { g: group, sled, deer, nose: vec3(3.5 + 1.38, 1.41, 0) };
}

export type Train = ReturnType<typeof createTrain>;

/** The sleigh with Santa in it, and five reindeer in front. */
export const createTrain = () => {
  const train = buildTrain(trainDetail, trainMaterials);
  const noseLight = new THREE.PointLight('#ff3018', 5, 5, 1.6);
  noseLight.position.copy(train.nose);
  train.g.add(noseLight);
  return { ...train, light: noseLight };
};
