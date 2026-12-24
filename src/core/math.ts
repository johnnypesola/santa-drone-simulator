import * as THREE from 'three';

export const HALF_PI = Math.PI / 2;

export const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

export const vec3 = (x: number, y: number, z = 0) => new THREE.Vector3(x, y, z);

export const smoothstep = (from: number, to: number, value: number) => {
  value = clamp((value - from) / (to - from), 0, 1);
  return value * value * (3 - 2 * value);
};

export const easeInOut = (t: number) => t * t * (3 - 2 * t);
