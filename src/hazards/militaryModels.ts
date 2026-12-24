import * as THREE from 'three';
import { box, cone, cylinder, matteMesh } from '../graphics/geometry';
import { HALF_PI } from '../core/math';
import { MILITARY } from '../config';
import type { Part } from '../graphics/geometry';

export const redLightMaterial = new THREE.MeshBasicMaterial({ color: '#ff2a18', fog: false });

export const whiteLightMaterial = new THREE.MeshBasicMaterial({ color: '#fff4d8', fog: false });

export const satelliteBeamMaterial = new THREE.MeshBasicMaterial({
  color: '#7fe0b0',
  transparent: true,
  opacity: 0.1,
  blending: THREE.AdditiveBlending,
  depthWrite: false,
  fog: false,
  side: THREE.DoubleSide,
});

export function createBunker() {
  const group = new THREE.Group();
  const concrete = '#6d7270';
  const metal = '#4e5452';
  group.add(
    matteMesh(
      [cylinder(9, 12, 4, 8), concrete, [0, 1.6, 0]],
      [cylinder(6, 9, 2, 8), '#c9d8df', [0, 4.4, 0]],
      [box(5, 3.4, 4), metal, [10.5, 1.4, 0]],
      [box(0.3, 2.4, 2), '#15191a', [13.05, 1.2, 0]],
      [box(2.6, 0.5, 0.5), '#0c0f10', [-8.8, 2.6, 0]],
      [cylinder(0.3, 0.4, 7, 5), metal, [0, 8, 4]],
    ),
  );
  const dish = new THREE.Group();
  dish.position.set(0, 12, 4);
  dish.add(
    matteMesh(
      [box(0.5, 2.6, 6), '#7d8684', [0, 0, 0], [0, 0, 0.25]],
      [box(1.4, 0.4, 0.4), metal, [0.8, 0, 0]],
    ),
  );
  group.add(dish);
  const gun = new THREE.Group();
  gun.position.set(0, 6, -2);
  gun.add(
    matteMesh(
      [box(1.6, 1.4, 4), '#3f4a40', [0, 0, 0]],
      ...[-1.4, 0, 1.4].map((z): Part => [
        cylinder(0.42, 0.42, 5, 6),
        '#d7dcd6',
        [1, 1.1, z],
        [0, 0, -HALF_PI * 0.55],
      ]),
    ),
  );
  group.add(gun);
  const lamp = new THREE.Mesh(box(1, 1, 1), redLightMaterial);
  lamp.position.set(0, 14.5, 4);
  group.add(lamp);
  group.userData = { dish, gun, lamp };
  return group;
}

export function createDrone() {
  // a plain grey delta wing with a lawnmower engine
  const group = new THREE.Group();
  const wing = new THREE.BufferGeometry();
  wing.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(
      [
        3.4, 0, 0, -2.4, 0.25, 3.6, -2.4, 0.25, -3.6, 3.4, 0, 0, -2.4, -0.25, -3.6, -2.4, -0.25, 3.6, -2.4,
        0.25, 3.6, -2.4, -0.25, 3.6, -2.4, -0.25, -3.6, -2.4, 0.25, 3.6, -2.4, -0.25, -3.6, -2.4, 0.25, -3.6,
      ],
      3,
    ),
  );
  group.add(
    matteMesh(
      [wing, '#8b9190'],
      [cylinder(0.55, 0.55, 5.6, 7), '#737a7a', [0.2, 0.1, 0], [0, 0, HALF_PI]],
      [cone(0.55, 1.3, 7), '#5b6262', [3.6, 0.1, 0], [0, 0, -HALF_PI]],
      [box(1.4, 1.5, 0.15), '#737a7a', [-2, 0.4, 3.5]],
      [box(1.4, 1.5, 0.15), '#737a7a', [-2, 0.4, -3.5]],
      [box(0.7, 0.7, 1), '#22282a', [-2.7, 0.2, 0]],
    ),
  );
  const prop = matteMesh([box(0.1, 2.6, 0.22), '#1b2021']);
  prop.position.set(-3.2, 0.1, 0);
  const eye = new THREE.Mesh(box(0.4, 0.4, 0.4), redLightMaterial);
  eye.position.set(3, 0.55, 0);
  group.add(prop, eye);
  group.userData.prop = prop;
  group.scale.setScalar(1.25);
  group.rotation.order = 'YZX';
  return group;
}

export function createSubmarine() {
  const hull = '#22292c';
  const group = new THREE.Group();
  group.add(
    matteMesh(
      [cylinder(4, 4, 44, 9), hull, [0, 0, 0], [0, 0, HALF_PI]],
      [new THREE.SphereGeometry(4, 9, 6), hull, [22, 0, 0], [0, 0, 0], [1.6, 1, 1]],
      [cone(4, 12, 9), hull, [-28, 0, 0], [0, 0, HALF_PI]],
      [box(9, 8, 3), '#2b3337', [4, 7, 0]],
      [box(3.4, 0.4, 8), hull, [5, 8.4, 0]],
      [cylinder(0.2, 0.2, 6, 5), '#4c565a', [5, 13.5, 0.5]],
      [cylinder(0.15, 0.15, 4.6, 5), '#4c565a', [3, 13, -0.6]],
      [box(0.9, 0.5, 0.5), '#4c565a', [5.3, 16.5, 0.5]],
      [box(0.2, 1.2, 1.2), '#8f1d16', [7.2, 8, 1.5]],
      ...[-6, -10, -14].map((x): Part => [cylinder(1.3, 1.3, 0.5, 8), '#12171a', [x, 4, 0]]),
    ),
  );
  const lamp = new THREE.Mesh(box(0.7, 0.7, 0.7), whiteLightMaterial);
  lamp.position.set(5, 11.6, 0);
  group.add(lamp);
  return group;
}

export function createSatellite() {
  const group = new THREE.Group();
  const satellite = new THREE.Group();
  satellite.add(
    matteMesh(
      [box(5, 6, 5), '#b79a4a'],
      [box(15, 0.3, 5), '#27406e', [-11, 0, 0]],
      [box(15, 0.3, 5), '#27406e', [11, 0, 0]],
      [cylinder(2.4, 0.5, 2, 8), '#aab2b4', [0, -4, 0]],
    ),
  );
  const light = new THREE.Mesh(box(1.6, 1.6, 1.6), redLightMaterial);
  light.position.y = 4;
  satellite.add(light);
  satellite.position.y = 215;
  satellite.rotation.z = 0.3;
  const beamCone = new THREE.Mesh(
    new THREE.CylinderGeometry(3, MILITARY.satReach, 215, 18, 1, true).translate(0, 107, 0),
    satelliteBeamMaterial,
  );
  group.add(satellite, beamCone);
  group.userData = { s: satellite, cone: beamCone };
  return group;
}
