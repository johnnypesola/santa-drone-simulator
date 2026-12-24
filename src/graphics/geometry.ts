import * as THREE from 'three';
import { matteMaterial } from './ps1';
import { vec3 } from '../core/math';

/** One piece of a model: a shape, its colour, and where it goes. */
export type Part = [
  geometry: THREE.BufferGeometry,
  color: THREE.ColorRepresentation,
  position?: Triple,
  rotation?: Triple,
  scale?: Triple,
];

export type Triple = [x: number, y: number, z: number];

const transformer = new THREE.Object3D();

/** Joins parts into one geometry, with the colours in the vertices. */
export function mergeParts(parts: Part[]) {
  const positions: number[] = [];
  const colors: number[] = [];
  const color = new THREE.Color();
  const origin: Triple = [0, 0, 0];
  const fullSize: Triple = [1, 1, 1];
  for (const [geometry, partColor, position = origin, rotation = origin, scale = fullSize] of parts) {
    const g = geometry.index ? geometry.toNonIndexed() : geometry.clone();
    transformer.position.set(...position);
    transformer.rotation.set(...rotation);
    transformer.scale.set(...scale);
    transformer.updateMatrix();
    g.applyMatrix4(transformer.matrix);
    const points = g.attributes.position.array;
    color.set(partColor);
    for (let i = 0; i < points.length; i += 3) {
      positions.push(points[i], points[i + 1], points[i + 2]);
      colors.push(color.r, color.g, color.b);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  g.computeVertexNormals();
  return g;
}

export const box = (a: number, b: number, c: number) => new THREE.BoxGeometry(a, b, c);

export const cylinder = (a: number, b: number, h: number, n = 6) => new THREE.CylinderGeometry(a, b, h, n);

export const cone = (r: number, h: number, n = 6) => new THREE.ConeGeometry(r, h, n);

export const extrudedPlate = (points: [number, number][], thickness: number) => {
  const geometry = new THREE.ExtrudeGeometry(new THREE.Shape(points.map((p) => new THREE.Vector2(...p))), {
    depth: thickness,
    bevelEnabled: false,
  });
  geometry.rotateX(Math.PI / 2);
  return geometry;
};

export const groupOf = (...parts: [geometry: THREE.BufferGeometry, material: THREE.Material][]) => {
  const group = new THREE.Group();
  parts.forEach(([geometry, material]) => group.add(new THREE.Mesh(geometry, material)));
  return group;
};

export const sphere = (radius: number, widthSegments = 10, heightSegments = 7) =>
  new THREE.SphereGeometry(radius, widthSegments, heightSegments);

export const matteMesh = (...parts: Part[]) => new THREE.Mesh(mergeParts(parts), matteMaterial);

const UP_AXIS = vec3(0, 1, 0);

const limbDirection = vec3(0, 0, 0);

/** Places a limb that is one unit long so that it reaches between two points. */
export function stretchBetween(limb: THREE.Object3D, from: THREE.Vector3, to: THREE.Vector3) {
  limbDirection.subVectors(to, from);
  limb.position.copy(from).addScaledVector(limbDirection, 0.5);
  limb.scale.y = limbDirection.length();
  limb.quaternion.setFromUnitVectors(UP_AXIS, limbDirection.normalize());
}
