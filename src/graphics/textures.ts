import * as THREE from 'three';
import { seededRandom } from '../core/random';
import { applyPs1Look } from './ps1';

export type Paint = (ctx: CanvasRenderingContext2D) => void;

export const createCanvas = (width: number, height: number) => {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  return { canvas, ctx };
};

export const pixelTexture = (width: number, paint: Paint, height = width) => {
  const { canvas, ctx } = createCanvas(width, height);
  paint(ctx);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.magFilter = texture.minFilter = THREE.NearestFilter;
  texture.generateMipmaps = false;
  return texture;
};

export const speckledTexture = (background: string, specks: string[], size = 32, count = 260) =>
  pixelTexture(size, (ctx) => {
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < count; i++) {
      ctx.fillStyle = specks[i % specks.length];
      ctx.fillRect((seededRandom() * size) | 0, (seededRandom() * size) | 0, 1, 1);
    }
  });

export const texturedMaterial = (map: THREE.Texture, options: THREE.MeshLambertMaterialParameters = {}) =>
  applyPs1Look(new THREE.MeshLambertMaterial({ map, ...options }));

export const flatMaterial = (color: string) => applyPs1Look(new THREE.MeshLambertMaterial({ color }));
