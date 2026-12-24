import * as THREE from 'three';
import { pixelTexture } from './textures';
import { randomBetween, seededRandom } from '../core/random';
import { HALF_PI } from '../core/math';
import { DOUBLE_SIDE, applyPs1Look } from './ps1';

const spruceTexture = pixelTexture(48, (ctx) => {
  const greens = ['#14261f', '#1b3228', '#0c1a16'];
  for (let y = 2; y < 44; y++) {
    const tier = ((y - 2) % 10) / 10;
    const halfWidth = 2 + (y / 44) * 13 + tier * 6;
    for (let x = -halfWidth; x <= halfWidth; x++) {
      ctx.fillStyle = tier < 0.28 && seededRandom() < 0.75 ? '#a9b7bd' : greens[(seededRandom() * 3) | 0];
      ctx.fillRect((24 + x) | 0, y, 1, 1);
    }
  }
  ctx.fillStyle = '#5a3a22';
  ctx.fillRect(22, 44, 4, 4);
});

// dead birches between the spruces
const birchTexture = pixelTexture(48, (ctx) => {
  const limb = (x: number, y: number, angle: number, length: number, width: number) => {
    for (let i = 0; i < length; i++) {
      x += Math.cos(angle);
      y += Math.sin(angle);
      ctx.fillStyle = seededRandom() < 0.2 ? '#23282b' : width > 1 ? '#8b9290' : '#565d5e';
      ctx.fillRect(x | 0, y | 0, width, 1);
      angle += (seededRandom() - 0.5) * 0.22;
      if (length > 6 && i > length * 0.3 && seededRandom() < 0.22) {
        limb(x, y, angle + (seededRandom() < 0.5 ? -1 : 1) * randomBetween(0.5, 1.1), (length - i) * 0.62, 1);
      }
    }
  };
  limb(23, 47, -HALF_PI, 43, 2);
});

const litFromAbove = <T extends THREE.Material>(material: T) => {
  applyPs1Look(material);
  const applyBase = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    applyBase(shader, renderer);
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <normal_fragment_begin>',
      'float faceDirection=1.; vec3 normal=normalize(vNormal); vec3 nonPerturbedNormal=normal;',
    );
  };
  material.customProgramCacheKey = () => 'tree';
  return material;
};

export const spruceMaterial = litFromAbove(
  new THREE.MeshLambertMaterial({ map: spruceTexture, alphaTest: 0.5, side: DOUBLE_SIDE }),
);

export const birchMaterial = litFromAbove(
  new THREE.MeshLambertMaterial({ map: birchTexture, alphaTest: 0.5, side: DOUBLE_SIDE }),
);

export const treeGeometry = (() => {
  const positions = [];
  const uvs = [];
  const normals = [];
  const indices = [];
  for (const plane of [0, 1]) {
    const base = plane * 4;
    const dx = plane ? 0 : 0.4;
    const dz = plane ? 0.4 : 0;
    positions.push(-dx, -0.04, -dz, dx, -0.04, dz, dx, 1, dz, -dx, 1, -dz);
    uvs.push(0, 0, 1, 0, 1, 1, 0, 1);
    for (let k = 0; k < 4; k++) {
      normals.push(0, 1, 0);
    }
    indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setIndex(indices);
  return geometry;
})();
