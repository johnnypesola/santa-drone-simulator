import * as THREE from 'three';
import type { Triple } from '../graphics/geometry';
import type { DamageZone } from './wireframe';

interface Placement {
  p?: Triple;
  r?: Triple;
  s?: Triple;
}

export const addPart = (
  parent: THREE.Object3D,
  geometry: THREE.BufferGeometry,
  material: THREE.Material,
  zone: DamageZone | 'hull',
  placement: Placement = {},
) => {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.userData.zone = zone;
  if (placement.p) {
    mesh.position.set(...placement.p);
  }
  if (placement.r) {
    mesh.rotation.set(...placement.r);
  }
  if (placement.s) {
    mesh.scale.set(...placement.s);
  }
  parent.add(mesh);
  return mesh;
};
