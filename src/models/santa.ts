import * as THREE from 'three';
import { addPart } from './addPart';
import { loft } from './loft';
import type { TrainDetail, TrainMaterials } from './trainMaterials';

export function buildSanta(
  sled: THREE.Group,
  detail: TrainDetail,
  materials: TrainMaterials,
  sphere: (radius: number, detail?: number) => THREE.BufferGeometry,
) {
  const radial = detail.rad;
  const smooth = detail.smp;
  const addLoft = (r: number[][], m: THREE.Material, n = 0) =>
    addPart(sled, loft(r, { radial: n || radial, samples: smooth ? r.length * 4 : 0 }), m, 'santa');
  addLoft(
    [
      [-0.02, 0.84, 0, 0.1, 0.12],
      [0, 0.88, 0, 0.25, 0.28],
      [0.03, 1.02, 0, 0.31, 0.32],
      [0.03, 1.16, 0, 0.31, 0.32],
      [-0.01, 1.33, 0, 0.24, 0.28],
      [-0.03, 1.47, 0, 0.16, 0.21],
      [-0.02, 1.56, 0, 0.06, 0.08],
    ],
    materials.coat,
    radial + 4,
  );
  addPart(sled, new THREE.TorusGeometry(0.315, 0.035, 6, radial * 2 + 4), materials.black, 'santa', {
    p: [0.03, 1.08, 0],
    r: [Math.PI / 2, 0, 0],
    s: [1, 1.03, 1.3],
  });
  addPart(sled, new THREE.BoxGeometry(0.03, 0.1, 0.12), materials.gold, 'santa', { p: [0.365, 1.08, 0] });
  addLoft(
    [
      [0.35, 0.92, 0, 0.03, 0.05],
      [0.36, 1.08, 0, 0.02, 0.05],
      [0.33, 1.22, 0, 0.03, 0.05],
      [0.22, 1.38, 0, 0.03, 0.05],
    ],
    materials.fur,
    6,
  );
  addPart(sled, new THREE.TorusGeometry(0.14, 0.06, 6, radial + 4), materials.fur, 'santa', {
    p: [-0.02, 1.5, 0],
    r: [Math.PI / 2, 0.15, 0],
  });
  for (const s of [-1, 1]) {
    addLoft(
      [
        [-0.03, 1.42, s * 0.2, 0.1, 0.1],
        [0.05, 1.28, s * 0.34, 0.1, 0.1],
        [0.18, 1.17, s * 0.37, 0.085, 0.085],
        [0.33, 1.2, s * 0.27, 0.07, 0.07],
        [0.4, 1.21, s * 0.22, 0.065, 0.065],
      ],
      materials.coat,
    );
    addLoft(
      [
        [0.385, 1.21, s * 0.235, 0.085, 0.085],
        [0.44, 1.215, s * 0.195, 0.085, 0.085],
      ],
      materials.fur,
      radial,
    );
    addPart(sled, sphere(0.075), materials.mitt, 'santa', { p: [0.5, 1.225, s * 0.16], s: [1.2, 0.95, 0.9] });
    addLoft(
      [
        [0.02, 0.95, s * 0.14, 0.14, 0.13],
        [0.3, 1, s * 0.17, 0.125, 0.12],
        [0.46, 0.95, s * 0.18, 0.1, 0.1],
        [0.5, 0.78, s * 0.18, 0.09, 0.09],
      ],
      materials.coat,
    );
    addPart(sled, new THREE.CylinderGeometry(0.1, 0.1, 0.06, radial + 2), materials.fur, 'santa', {
      p: [0.505, 0.79, s * 0.18],
    });
    addLoft(
      [
        [0.5, 0.79, s * 0.18, 0.08, 0.08],
        [0.51, 0.72, s * 0.16, 0.08, 0.08],
        [0.53, 0.67, s * 0.16, 0.07, 0.08],
        [0.62, 0.67, s * 0.16, 0.055, 0.07],
        [0.68, 0.68, s * 0.16, 0.02, 0.03],
      ],
      materials.black,
    );
  }
  const head = new THREE.Group();
  head.position.set(0.02, 1.58, 0);
  head.scale.setScalar(detail.head || 1);
  head.name = 'head';
  sled.add(head);
  const addHeadLoft = (r: number[][], m: THREE.Material, n = 0) =>
    addPart(head, loft(r, { radial: n || radial, samples: smooth ? r.length * 4 : 0 }), m, 'santa');
  addPart(head, sphere(0.125, 1.5), materials.skin, 'santa', { p: [0.02, 0.1, 0], s: [1, 1.12, 0.95] });
  addPart(head, sphere(0.032), materials.cheek, 'santa', { p: [0.158, 0.095, 0] });
  addHeadLoft(
    [
      [0.1, 0.09, 0, 0.02, 0.08],
      [0.13, 0.04, 0, 0.06, 0.135],
      [0.165, -0.05, 0, 0.075, 0.14],
      [0.19, -0.16, 0, 0.055, 0.1],
      [0.2, -0.25, 0, 0.01, 0.02],
    ],
    materials.beard,
    radial + 2,
  );
  addPart(head, sphere(0.11), materials.beard, 'santa', { p: [-0.03, 0.05, 0], s: [1, 1.1, 1.25] });
  for (const s of [-1, 1]) {
    addPart(head, sphere(0.045), materials.beard, 'santa', {
      p: [0.15, 0.055, s * 0.05],
      s: [0.7, 0.6, 1.4],
      r: [s * 0.3, 0, 0],
    });
    addPart(head, sphere(0.014), materials.black, 'santa', { p: [0.132, 0.135, s * 0.045] });
    addPart(head, sphere(0.024), materials.beard, 'santa', {
      p: [0.13, 0.17, s * 0.048],
      s: [0.6, 0.5, 1.3],
    });
    addPart(head, sphere(0.028), materials.cheek, 'santa', {
      p: [0.112, 0.085, s * 0.07],
      s: [0.6, 0.8, 0.9],
    });
  }
  addPart(head, new THREE.TorusGeometry(0.115, 0.036, 6, radial + 6), materials.fur, 'santa', {
    p: [0.01, 0.19, 0],
    r: [Math.PI / 2, -0.14, 0],
  });
  addHeadLoft(
    [
      [0.01, 0.19, 0, 0.125, 0.12],
      [-0.01, 0.27, 0, 0.115, 0.11],
      [-0.07, 0.36, 0.01, 0.085, 0.08],
      [-0.17, 0.39, 0.03, 0.055, 0.055],
      [-0.27, 0.33, 0.05, 0.032, 0.032],
      [-0.32, 0.24, 0.06, 0.018, 0.018],
    ],
    materials.coat,
  );
  addPart(head, sphere(0.055), materials.fur, 'santa', { p: [-0.33, 0.2, 0.06] });
}
