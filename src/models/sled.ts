import * as THREE from 'three';
import { BOX_HULL, RUNNER_PROFILE, backGeometry, hullGeometry, hullSection } from './hull';
import { addPart } from './addPart';
import { loft, sampleCurve } from './loft';
import { buildSanta } from './santa';
import type { TrainDetail, TrainMaterials } from './trainMaterials';

export function buildSled(detail: TrainDetail, materials: TrainMaterials) {
  const sled = new THREE.Group();
  const hull = BOX_HULL;
  const thickness = detail.fat || 1;
  const radial = detail.rad;
  const smooth = detail.smp;
  const ball = (r: number, d = 1) =>
    new THREE.SphereGeometry(r, Math.max(5, radial * d), Math.max(4, (radial * d * 0.7) | 0));
  addPart(sled, hullGeometry(hull, detail.nu, detail.nv, 0), materials.paint, 'hull');
  addPart(sled, hullGeometry(hull, detail.nu, detail.nv, 0.04), materials.inner, 'hull');
  addPart(sled, backGeometry(hull, detail.nv, 0), materials.back, 'cargo');
  for (const s of [0, detail.nv]) {
    // rim along the top edge
    const r = [];
    for (let i = 0; i <= 8; i++) {
      const p = hullSection(hull, hull.x[0] + ((hull.x[1] - hull.x[0]) * i) / 8, detail.nv)[s];
      r.push([p.x, p.y + 0.01, p.z, 0.028 * thickness, 0.034 * thickness]);
    }
    addPart(sled, loft(r, { radial: radial > 6 ? 8 : 4, samples: smooth ? 40 : 0 }), materials.trim, 'hull');
  }
  const f = hullSection(hull, hull.x[1], detail.nv);
  addPart(
    sled,
    loft(
      [
        [f[0].x, f[0].y, f[0].z, 0.035 * thickness, 0.035 * thickness],
        [f[0].x + 0.03, f[0].y + 0.02, 0, 0.035 * thickness, 0.035 * thickness],
        [f[detail.nv].x, f[detail.nv].y, f[detail.nv].z, 0.035 * thickness, 0.035 * thickness],
      ],
      { radial: radial > 6 ? 8 : 4, samples: smooth ? 10 : 0 },
    ),
    materials.trim,
    'bow',
  );

  for (const s of [-1, 1]) {
    // runners and struts
    const z = s * 0.44;
    const profile = RUNNER_PROFILE.filter((_, i) => [0, 2, 4, 5, 6, 7, 8].includes(i));
    addPart(
      sled,
      loft(
        profile.map((p) => [p[0], p[1], z, 0.034 * thickness, 0.045 * thickness]),
        { radial: radial > 6 ? 10 : 4, samples: smooth ? 80 : 0 },
      ),
      materials.runner,
      'runners',
    );
    for (const x of [-0.9, -0.1, 0.7]) {
      addPart(
        sled,
        loft(
          [
            [x - 0.04, 0.06, z, 0.03 * thickness, 0.035 * thickness],
            [x + 0.02, 0.32, z * 0.94, 0.026 * thickness, 0.03 * thickness],
            [x, 0.62, z * 0.82, 0.036 * thickness, 0.04 * thickness],
          ],
          { radial: radial > 6 ? 8 : 4, samples: smooth ? 8 : 0 },
        ),
        materials.runner,
        'runners',
      );
    }
  }
  for (const x of [-0.9, -0.1, 0.7]) {
    addPart(
      sled,
      new THREE.BoxGeometry(0.07 * thickness, 0.06 * thickness, 0.86),
      materials.runner,
      'runners',
      { p: [x, 0.36, 0] },
    );
  }

  const seatW = sampleCurve(hull.wid, 0) * 1.62; // bench
  addPart(
    sled,
    smooth
      ? loft(
          [
            [-0.34, 0.8, 0, 0.02, seatW / 2 - 0.04],
            [-0.32, 0.8, 0, 0.085, seatW / 2],
            [0.2, 0.8, 0, 0.085, seatW / 2],
            [0.23, 0.8, 0, 0.02, seatW / 2 - 0.04],
          ],
          { radial: 20, samples: 12 },
        )
      : new THREE.BoxGeometry(0.55, 0.16, seatW),
    materials.seat,
    'cabin',
    smooth ? {} : { p: [-0.06, 0.8, 0] },
  );
  addPart(
    sled,
    smooth
      ? loft(
          [
            [-0.36, 0.78, 0, 0.06, seatW / 2],
            [-0.42, 1.05, 0, 0.07, seatW / 2],
            [-0.47, 1.3, 0, 0.06, seatW / 2 - 0.06],
            [-0.48, 1.36, 0, 0.01, seatW / 2 - 0.12],
          ],
          { radial: 20, samples: 14 },
        )
      : new THREE.BoxGeometry(0.12, 0.6, seatW),
    materials.seat,
    'cabin',
    smooth ? {} : { p: [-0.42, 1.05, 0] },
  );
  buildCargo(sled, detail, materials);
  buildSanta(sled, detail, materials, ball);
  return sled;
}

function buildCargo(sled: THREE.Group, detail: TrainDetail, materials: TrainMaterials) {
  const parcel = (
    x: number,
    y: number,
    z: number,
    a: number,
    b: number,
    c: number,
    ry: number,
    m: THREE.Material,
    rib: THREE.Material,
  ) => {
    const p = new THREE.Group();
    p.position.set(x, y, z);
    p.rotation.set(0, ry, 0);
    sled.add(p);
    addPart(p, new THREE.BoxGeometry(a, b, c), m, 'cargo');
    const t = 0.06;
    addPart(p, new THREE.BoxGeometry(t, b + 0.015, c + 0.015), rib, 'cargo');
    addPart(p, new THREE.BoxGeometry(a + 0.015, b + 0.015, t), rib, 'cargo');
  };

  addPart(
    sled,
    loft(
      [
        [-0.8, 0.55, 0, 0.12, 0.12],
        [-0.8, 0.66, 0, 0.3, 0.36],
        [-0.82, 0.95, 0, 0.32, 0.4],
        [-0.84, 1.25, 0.02, 0.25, 0.3],
        [-0.86, 1.45, 0.02, 0.1, 0.12],
        [-0.87, 1.5, 0.02, 0.07, 0.08],
        [-0.88, 1.6, 0.03, 0.15, 0.17],
        [-0.88, 1.62, 0.03, 0.03, 0.03],
      ],
      { radial: detail.rad + 4, samples: detail.smp ? 30 : 0 },
    ),
    materials.sack,
    'cargo',
  );
  addPart(sled, new THREE.TorusGeometry(0.085, 0.02, 5, 12), materials.rope, 'cargo', {
    p: [-0.87, 1.5, 0.02],
    r: [Math.PI / 2, 0, 0],
  });
  parcel(-0.72, 1.28, 0.34, 0.3, 0.22, 0.24, 0.3, materials.gift1, materials.rib1);
  parcel(-0.98, 1.42, -0.24, 0.26, 0.24, 0.28, -0.4, materials.gift2, materials.rib2);
  parcel(-1.08, 1.3, 0.28, 0.22, 0.3, 0.2, 0.15, materials.gift3, materials.rib1);
  parcel(0.7, 0.92, 0.15, 0.32, 0.24, 0.3, 0.25, materials.gift2, materials.rib2);
  parcel(0.74, 0.92, -0.18, 0.26, 0.2, 0.24, -0.3, materials.gift1, materials.rib1);
}
