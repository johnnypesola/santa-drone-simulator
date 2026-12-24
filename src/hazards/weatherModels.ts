import * as THREE from 'three';
import { pixelTexture } from '../graphics/textures';
import { randomBetween } from '../core/random';
import { box, cone, cylinder, matteMesh } from '../graphics/geometry';
import { DOUBLE_SIDE, applyPs1Look } from '../graphics/ps1';

export const STORM_GREY = new THREE.Color('#46545d');

// driven snow seen from outside: a bank of soft, torn clouds standing on the ground
const puffTexture = pixelTexture(64, (g) => {
  for (let i = 0; i < 90; i++) {
    const a = Math.random() * 6.28;
    const d = Math.random() ** 0.7 * 20;
    const x = 32 + Math.cos(a) * d;
    const y = 33 + Math.sin(a) * d * 0.8;
    const r = 5 + Math.random() * 8;
    const q = g.createRadialGradient(x, y, 0, x, y, r);
    const c = (150 + Math.random() * 90) | 0;
    q.addColorStop(0, `rgba(${c},${c + 10},${c + 15},.24)`);
    q.addColorStop(1, `rgba(${c},${c + 10},${c + 15},0)`);
    g.fillStyle = q;
    g.fillRect(0, 0, 64, 64);
  }
});

export function createStormBank() {
  const group = new THREE.Group();
  group.userData.bank = Array.from({ length: 34 }, (_, i) => {
    const sprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: puffTexture,
        color: ['#7f909b', '#9fb0ba', '#5f707b'][i % 3],
        transparent: true,
        opacity: 0,
        fog: false,
        depthWrite: false,
      }),
    );
    group.add(sprite);
    return {
      m: sprite,
      a: (i / 34) * 6.2832 * 2,
      y: i % 2 ? randomBetween(8, 40) : randomBetween(50, 105),
      w: randomBetween(105, 165),
      v: randomBetween(0.03, 0.07),
      q: randomBetween(0.72, 0.9),
    };
  });
  group.visible = false;
  return group;
}

// the funnel: rings that lean and turn, with things in it that used to be somewhere else
const createDebris = () => [
  matteMesh([cone(1.6, 6, 6), '#1c3226', [0, 0, 0]], [cylinder(0.25, 0.25, 2, 5), '#3a2416', [0, -3.6, 0]]),
  matteMesh([box(5, 0.3, 0.6), '#6a4428', [0, 0, 0]]),
  matteMesh(
    [box(3.4, 0.3, 2.4), '#8a2a22', [0, 0.6, 0], [0.5, 0, 0]],
    [box(3.4, 0.3, 2.4), '#7a241c', [0, 0.6, 1.9], [-0.5, 0, 0]],
  ),
  matteMesh([box(1.2, 1, 1.4), '#d8a428', [0, 0, 0]], [cylinder(0.1, 0.1, 2.4, 5), '#3a2416', [0, -1.6, 0]]),
  matteMesh(
    [box(2.6, 0.2, 0.3), '#c8b07a', [0, 0, 0], [0, 0.5, 0]],
    [box(2.6, 0.2, 0.3), '#c8b07a', [0, 0, 0], [0, -0.5, 0]],
  ),
  matteMesh([box(0.9, 0.8, 2.2), '#5a5f62', [0, 0, 0]], [box(1, 0.2, 0.5), '#c8281a', [0, -0.3, 1.4]]),
];

export const FUNNEL_RINGS = 13;

export const FUNNEL_SIDES = 12;

export function createFunnel() {
  const positions = new Float32Array((FUNNEL_RINGS + 1) * (FUNNEL_SIDES + 1) * 3);
  const colors: number[] = [];
  const indices: number[] = [];
  for (let ring = 0; ring <= FUNNEL_RINGS; ring++) {
    for (let side = 0; side <= FUNNEL_SIDES; side++) {
      const k = ring / FUNNEL_RINGS;
      const l = (side % 4 ? (side % 2 ? 0.13 : 0.2) : 0.36) + (ring % 2 ? 0.06 : 0);
      colors.push(l * 0.9, l, l * 1.08, k > 0.97 ? 0 : k < 0.04 ? 0.5 : 0.84 - k * 0.3);
      if (ring < FUNNEL_RINGS && side < FUNNEL_SIDES) {
        const a = ring * (FUNNEL_SIDES + 1) + side;
        indices.push(a, a + 1, a + FUNNEL_SIDES + 1, a + 1, a + FUNNEL_SIDES + 2, a + FUNNEL_SIDES + 1);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 4));
  g.setIndex(indices);
  const m = new THREE.Mesh(
    g,
    applyPs1Look(
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        transparent: true,
        depthWrite: false,
        fog: false,
        side: DOUBLE_SIDE,
      }),
    ),
  );
  m.frustumCulled = false;
  m.renderOrder = 2;
  const group = new THREE.Group();
  const junk = createDebris();
  group.add(m, ...junk);
  group.visible = false;
  Object.assign(group.userData, {
    m,
    p: positions,
    junk: junk.map((q, i) => ({ q, a: i * 1.1, y: 8 + i * 9, v: randomBetween(2, 3.4) })),
  });
  return group;
}
