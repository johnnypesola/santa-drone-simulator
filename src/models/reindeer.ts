import * as THREE from 'three';
import { addPart } from './addPart';
import { loft } from './loft';
import type { TrainDetail, TrainMaterials } from './trainMaterials';

export const BODY_RINGS = [
  [-0.76, 1.05, 0.02, 0.02],
  [-0.72, 1.03, 0.13, 0.11],
  [-0.52, 1, 0.23, 0.19],
  [-0.2, 0.97, 0.24, 0.21],
  [0.1, 0.95, 0.27, 0.225],
  [0.38, 0.98, 0.28, 0.2],
  [0.56, 1.09, 0.23, 0.145],
  [0.7, 1.26, 0.17, 0.11],
  [0.82, 1.42, 0.125, 0.09],
  [0.92, 1.52, 0.11, 0.095],
  [1.04, 1.52, 0.1, 0.085],
  [1.17, 1.46, 0.068, 0.062],
  [1.27, 1.41, 0.055, 0.055],
  [1.32, 1.39, 0.02, 0.025],
];

export const ANTLER_BRANCHES = [
  [
    [0.93, 1.6, 0.05, 0.022],
    [0.86, 1.84, 0.19, 0.02],
    [0.8, 2.08, 0.33, 0.018],
    [0.9, 2.34, 0.37, 0.015],
    [1.08, 2.5, 0.29, 0.008],
  ],
  [
    [0.93, 1.68, 0.08, 0.015],
    [1.1, 1.76, 0.1, 0.013],
    [1.24, 1.92, 0.08, 0.006],
  ],
  [
    [0.81, 2.06, 0.32, 0.014],
    [0.68, 2.18, 0.37, 0.005],
  ],
  [
    [0.86, 2.24, 0.36, 0.014],
    [0.78, 2.44, 0.42, 0.005],
  ],
  [
    [0.96, 2.41, 0.36, 0.012],
    [0.98, 2.62, 0.37, 0.005],
  ],
];

interface Leg {
  upper: THREE.Object3D;
  lower: THREE.Object3D;
  isHind: boolean;
  /** Where in the stride this leg is, compared with the others. */
  phase: number;
}

export function buildReindeer(detail: TrainDetail, materials: TrainMaterials, isRudolf: boolean) {
  const group = new THREE.Group();
  const radial = detail.rad;
  const smooth = detail.smp;
  const k = detail.deerFat || 1;
  const headScale = detail.deerHead || 1;
  const colors = detail.deerCol;
  const sphere = (r: number) =>
    new THREE.SphereGeometry(r, Math.max(5, radial), Math.max(4, (radial * 0.7) | 0));
  const add = (
    geo: THREE.BufferGeometry,
    m: THREE.Material,
    o: Parameters<typeof addPart>[4] = {},
    to = group,
  ) => addPart(to, geo, m, 'reindeer', o);
  const rings = BODY_RINGS.map((b, i) => [
    b[0],
    b[1],
    0,
    b[2] * (i > 8 ? headScale : k),
    b[3] * (i > 8 ? headScale : k),
  ]);
  const coat = (_u: number, v: number, p: THREE.Vector3) => {
    const under = Math.abs(v - 0.5) < 0.16;
    const n = Math.sin(p.x * 31 + p.z * 47) * Math.sin(p.y * 37) * 0.5 + 0.5;
    if (p.x > 1.13) {
      return colors[3];
    }
    if (p.x > 0.86 && p.y > 1.3) {
      return n > 0.5 ? colors[0] : colors[1];
    }
    if (p.x > 0.5) {
      return n > 0.3 ? colors[2] : colors[4];
    }
    if (p.x < -0.68) {
      return colors[2];
    }
    if (under) {
      return colors[4];
    }
    return n > 0.55 ? colors[0] : colors[1];
  };
  add(loft(rings, { radial: radial + 4, samples: smooth ? 48 : 0, color: coat }), materials.deer);
  add(
    loft(
      [
        [0.86, 1.38, 0, 0.05, 0.05],
        [0.8, 1.22, 0, 0.1, 0.07],
        [0.7, 1.02, 0, 0.1, 0.08],
        [0.62, 0.82, 0, 0.03, 0.03],
      ],
      { radial: radial, samples: smooth ? 16 : 0, color: () => colors[2] },
    ),
    materials.deer,
  );
  add(
    loft(
      [
        [-0.73, 1.1, 0, 0.05, 0.045],
        [-0.8, 1.02, 0, 0.05, 0.04],
        [-0.81, 0.92, 0, 0.01, 0.01],
      ],
      { radial: Math.max(4, radial - 2), samples: smooth ? 8 : 0, color: () => colors[2] },
    ),
    materials.deer,
  );
  for (const s of [-1, 1]) {
    add(
      loft(
        [
          [0.9, 1.58, s * 0.07, 0.02, 0.015],
          [0.86, 1.63, s * 0.15, 0.035, 0.018],
          [0.82, 1.64, s * 0.23, 0.005, 0.005],
        ],
        { radial: Math.max(4, radial - 2), samples: smooth ? 8 : 0, color: () => colors[1] },
      ),
      materials.deer,
    );
    add(sphere(0.018), materials.black, { p: [1.08, 1.545, s * 0.077 * headScale] });
    ANTLER_BRANCHES.forEach(
      (b, i) =>
        (smooth || i < 3) &&
        add(
          loft(
            b.map((p) => [p[0], p[1], p[2] * s, p[3] * k, p[3] * k]),
            { radial: radial > 8 ? 7 : 4, samples: smooth ? b.length * 4 : 0 },
          ),
          materials.antler,
        ),
    );
  }
  const nose = add(
    sphere(isRudolf ? 0.062 * headScale : 0.04 * headScale),
    isRudolf ? materials.nose : materials.black,
    { p: [1.325, 1.41, 0] },
  );
  nose.name = 'nose';
  add(new THREE.TorusGeometry(0.2 * k, 0.025, 5, radial + 6), materials.leather, {
    p: [0.6, 1.14, 0],
    r: [0, Math.PI / 2, 0],
    s: [0.78, 1.2, 1],
  }).rotation.set(0, Math.PI / 2, 0);
  add(new THREE.TorusGeometry(0.25 * k, 0.018, 5, radial + 6), materials.leather, {
    p: [0.08, 0.95, 0],
    s: [0.9, 1.09, 1.6],
  }).rotation.set(0, Math.PI / 2, 0);
  for (let i = 0; i < 5; i++) {
    const a = -Math.PI / 2 + (i - 2) * 0.5;
    add(sphere(0.026), materials.gold, { p: [0.63, 1.12 + Math.sin(a) * 0.26 * k, Math.cos(a) * 0.18 * k] });
  }
  const legs: Leg[] = [];
  group.userData.legs = legs;
  for (const [x, y, isHind] of [
    [0.38, 0.9, false],
    [-0.5, 0.94, true],
  ] as const) {
    for (const s of [-1, 1]) {
      const upperLeg = new THREE.Group();
      const lowerLeg = new THREE.Group();
      upperLeg.position.set(x, y, s * 0.12);
      lowerLeg.position.y = -0.42;
      upperLeg.add(lowerLeg);
      group.add(upperLeg);
      const c = () => colors[1];
      const c2 = (u: number) => (u > 0.8 ? colors[3] : u > 0.55 ? colors[4] : colors[3]);
      add(
        loft(
          [
            [0, 0.1, 0, 0.1 * k, 0.06 * k],
            [0, -0.1, 0, (isHind ? 0.12 : 0.09) * k, 0.065 * k],
            [0, -0.42, 0, 0.042 * k, 0.036 * k],
          ],
          { radial: Math.max(4, radial - 2), samples: smooth ? 10 : 0, color: c },
        ),
        materials.deer,
        {},
        upperLeg,
      );
      add(
        loft(
          [
            [0, 0.02, 0, 0.042 * k, 0.036 * k],
            [0, -0.2, 0, 0.028 * k, 0.026 * k],
            [0, -0.36, 0, 0.034 * k, 0.032 * k],
            [0.02, -0.44, 0, 0.045 * k, 0.04 * k],
          ],
          { radial: Math.max(4, radial - 2), samples: smooth ? 12 : 0, color: c2 },
        ),
        materials.deer,
        {},
        lowerLeg,
      );
      legs.push({
        upper: upperLeg,
        lower: lowerLeg,
        isHind,
        phase: (isHind ? 2.4 : 0) + (s > 0 ? 0.55 : 0),
      });
    }
  }
  return group;
}

export function gallop(reindeer: THREE.Object3D, time: number) {
  for (const leg of reindeer.userData.legs as Leg[]) {
    const swing = Math.sin(time + leg.phase);
    const lift = Math.cos(time + leg.phase);
    leg.upper.rotation.z = leg.isHind ? -0.18 + swing * 0.62 : 0.12 + swing * 0.72;
    leg.lower.rotation.z = leg.isHind ? 0.25 + Math.max(0, lift) * 0.55 : -0.12 - Math.max(0, lift) * 1.15;
  }
}
