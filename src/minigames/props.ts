import * as THREE from 'three';
import { type Part, box, cone, cylinder, matteMesh, sphere, stretchBetween } from '../graphics/geometry';
import { snowTexture } from '../graphics/snow';
import { HALF_PI } from '../core/math';
import { applyPs1Look } from '../graphics/ps1';
import { randomBetween } from '../core/random';
import { spruceMaterial, treeGeometry } from '../graphics/trees';

/** Puts something in the room and hands it back. */
export type AddToRoom = <T extends THREE.Object3D>(object: T) => T;

type MakePart = (...parts: Part[]) => THREE.Mesh;

export type Arm = ReturnType<typeof createArm>;

export const SKIN_COLOR = '#e0906e';

export const FUR_COLOR = '#ece7da';

export const LOG_COLOR = '#8a5a34';

export const DARK_WOOD_COLOR = '#3a2416';

export const createBeam = (color: string) =>
  new THREE.Mesh(
    new THREE.CylinderGeometry(1.2, 2.2, 150, 6, 1, true).translate(0, 80, 0),
    new THREE.MeshBasicMaterial({
      color: color,
      transparent: true,
      opacity: 0.3,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
      side: THREE.DoubleSide,
    }),
  );

// Two arms out of two limbs and a mitten each.
export function createArm(makePart: MakePart, sleeve: string, glove: string, thickness = 1) {
  const upper = makePart([cylinder(0.27 * thickness, 0.33 * thickness, 1, 7), sleeve]);
  const lower = makePart([cylinder(0.22 * thickness, 0.27 * thickness, 1, 7), sleeve]);
  const hand = makePart([sphere(0.3 * thickness, 7, 5), glove]);
  return { a: upper, b: lower, h: hand, parts: [upper, lower, hand] };
}

export function poseArm(arm: Arm, shoulder: THREE.Vector3, elbow: THREE.Vector3, hand: THREE.Vector3) {
  stretchBetween(arm.a, shoulder, elbow);
  stretchBetween(arm.b, elbow, hand);
  arm.h.position.copy(hand);
}

// A frozen lake at night: ice with a round hole in it, snowdrifts and a ring of dark forest.
const iceTexture = snowTexture.clone();

iceTexture.repeat.set(14, 14);

iceTexture.needsUpdate = true;

export function addFrozenLake(add: AddToRoom, r: number, deep = 0) {
  // deep: clear water, so that what is under it can be seen; r = 0: a snowfield without a hole
  const ice = add(
    new THREE.Mesh(
      new THREE.RingGeometry(r, 90, 28, 5).rotateX(-HALF_PI),
      applyPs1Look(new THREE.MeshLambertMaterial({ map: iceTexture, color: '#9fbccb' }), 0),
    ),
  );
  let water: THREE.Mesh<THREE.CircleGeometry, THREE.MeshLambertMaterial> | null = null;
  if (r) {
    add(
      new THREE.Mesh(
        new THREE.CylinderGeometry(r, r * 0.94, 1.4, 28, 1, true).translate(0, -0.7, 0),
        applyPs1Look(new THREE.MeshLambertMaterial({ color: '#7fb4c8', side: THREE.DoubleSide })),
      ),
    );
    water = add(
      new THREE.Mesh(
        new THREE.CircleGeometry(r, 28).rotateX(-HALF_PI),
        applyPs1Look(new THREE.MeshLambertMaterial({ color: '#0b2430', emissive: '#041018' })),
      ),
    );
    water.position.y = -0.42;
  }
  if (deep && water) {
    water.material.transparent = true;
    water.material.opacity = 0.58;
    water.material.depthWrite = false;
    water.material.color.set('#1d5468');
    add(
      new THREE.Mesh(
        new THREE.CylinderGeometry(r * 0.97, r * 0.8, deep, 20, 1, true).translate(0, -1.3 - deep / 2, 0),
        applyPs1Look(new THREE.MeshLambertMaterial({ color: '#173c4c', side: THREE.DoubleSide })),
      ),
    );
    const b = add(
      new THREE.Mesh(
        new THREE.CircleGeometry(r, 20).rotateX(-HALF_PI),
        new THREE.MeshBasicMaterial({ color: '#03090c' }),
      ),
    );
    b.position.y = -1.2 - deep;
  }
  const P: Part[] = [];
  if (r) {
    for (let i = 0; i < 26; i++) {
      const a = (i / 26) * 6.283 + randomBetween(-0.1, 0.1);
      const d = r + randomBetween(0.05, 0.4);
      P.push([
        sphere(randomBetween(0.2, 0.42), 5, 4),
        i % 2 ? '#dfeaf0' : '#b9ced9',
        [Math.cos(a) * d, 0.02, Math.sin(a) * d],
        [0, 0, 0],
        [1.4, 0.6, 1.2],
      ]);
    }
  }
  for (let i = 0; i < 12; i++) {
    const a = -randomBetween(0.1, 3.04);
    const d = randomBetween(24, 44);
    P.push([
      sphere(1, 7, 5),
      '#a9c0cd',
      [Math.cos(a) * d, -0.4, Math.sin(a) * d],
      [0, 0, 0],
      [randomBetween(5, 10), randomBetween(1, 2.4), randomBetween(3, 6)],
    ]);
  }
  add(matteMesh(...P));
  for (let i = 0; i < 46; i++) {
    const a = -randomBetween(-0.25, 3.4);
    const d = randomBetween(34, 62);
    const t = add(new THREE.Mesh(treeGeometry, spruceMaterial));
    const h = randomBetween(9, 17);
    t.position.set(Math.cos(a) * d, -0.4, Math.sin(a) * d);
    t.scale.set(h * 0.62, h, h * 0.62);
    t.rotation.y = randomBetween(0, 3);
  }
  return { ice, water };
}

export function addLantern(add: AddToRoom, x: number, z: number, color = '#ffb060', power = 40) {
  add(
    matteMesh(
      [box(0.7, 0.12, 0.7), DARK_WOOD_COLOR, [x, 0.1, z]],
      [box(0.7, 0.12, 0.7), DARK_WOOD_COLOR, [x, 1.2, z]],
      ...[
        [-1, -1],
        [1, -1],
        [-1, 1],
        [1, 1],
      ].map(([a, b]): Part => [box(0.08, 1.1, 0.08), DARK_WOOD_COLOR, [x + a * 0.3, 0.65, z + b * 0.3]]),
    ),
  );
  const flame = add(
    new THREE.Mesh(new THREE.OctahedronGeometry(0.26), new THREE.MeshBasicMaterial({ color: '#ffd890' })),
  );
  flame.position.set(x, 0.6, z);
  const light = add(new THREE.PointLight(color, power, 40, 1.15));
  light.position.set(x, 2.2, z);
  return light;
}

// An elf in a quilted coat; the face looks along +z.
export function createElf(coat: string, trim = '#d9a236') {
  const group = new THREE.Group();
  group.add(
    matteMesh(
      [cylinder(0.42, 0.72, 1.5, 8), coat, [0, 1.15, 0]],
      [cylinder(0.74, 0.74, 0.16, 8), trim, [0, 0.46, 0]],
      [box(0.34, 0.4, 0.6), DARK_WOOD_COLOR, [-0.28, 0.2, 0.1]],
      [box(0.34, 0.4, 0.6), DARK_WOOD_COLOR, [0.28, 0.2, 0.1]],
      [sphere(0.5), SKIN_COLOR, [0, 2.3, 0]],
      [cone(0.17, 0.66, 4), SKIN_COLOR, [-0.62, 2.34, 0], [0, 0, 1.3]],
      [cone(0.17, 0.66, 4), SKIN_COLOR, [0.62, 2.34, 0], [0, 0, -1.3]],
      [cone(0.48, 1.2, 8), coat, [0, 3.12, -0.06], [-0.2, 0, 0]],
      [cylinder(0.5, 0.5, 0.17, 8), FUR_COLOR, [0, 2.64, 0]],
      [box(0.09, 0.12, 0.05), '#15171c', [-0.18, 2.38, 0.47]],
      [box(0.09, 0.12, 0.05), '#15171c', [0.18, 2.38, 0.47]],
      [sphere(0.12, 5, 4), '#d8604a', [0, 2.2, 0.52]],
    ),
  );
  return group;
}
