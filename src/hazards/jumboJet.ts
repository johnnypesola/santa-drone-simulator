import * as THREE from 'three';
import { pixelTexture } from '../graphics/textures';
import { type Part, box, cone, cylinder, mergeParts } from '../graphics/geometry';
import { HALF_PI } from '../core/math';
import { matteMaterial } from '../graphics/ps1';

// The logo: a man called Brian, drawn by someone who was in a hurry.
function drawBrian(ctx: CanvasRenderingContext2D, x: number, y: number, scale: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  const oval = (c: string, a: number, b: number, w: number, h: number) => {
    ctx.fillStyle = c;
    ctx.beginPath();
    ctx.ellipse(a, b, w, h, 0, 0, 7);
    ctx.fill();
  };
  oval('#ff4fa0', 0, 0, 15, 15);
  oval('#7a4a1c', 0, -5, 11, 9);
  oval('#f2b48c', 0, 1, 9.5, 10.5);
  oval('#f2b48c', -10, 1, 2.6, 3.4);
  oval('#f2b48c', 10, 1, 2.6, 3.4);
  oval('#fff', -4, -2, 3.6, 3);
  oval('#fff', 4.5, -3, 2.6, 3.8);
  oval('#111', -3, -1.4, 1.3, 1.3);
  oval('#111', 3.8, -4, 1.3, 1.3);
  oval('#e0785a', 0.5, 2, 2, 3);
  ctx.fillStyle = '#5a3210';
  ctx.fillRect(-7, 4.6, 14, 2.6);
  ctx.fillRect(-8, 6, 3, 3);
  ctx.fillRect(6, 5.4, 3, 3);
  ctx.fillStyle = '#fff';
  ctx.fillRect(-4.6, 7.4, 9.6, 2.6);
  ctx.fillStyle = '#111';
  ctx.fillRect(-1.6, 7.4, 1, 2.6);
  ctx.fillRect(2, 7.4, 1.8, 2.6);
  ctx.fillStyle = '#7a4a1c';
  for (let i = 0; i < 4; i++) {
    ctx.fillRect(-6 + i * 3.4, -15 + (i % 2) * 2, 1.4, 6);
  }
  ctx.restore();
}

const liveryTexture = pixelTexture(
  256,
  (g) => {
    g.fillStyle = '#e4e2cf';
    g.fillRect(0, 0, 256, 32);
    g.fillStyle = '#7bbf1f';
    g.fillRect(0, 25, 256, 7);
    g.fillStyle = '#7a3fa0';
    g.fillRect(0, 23, 256, 2);
    g.textBaseline = 'middle';
    [...'BRIANAIR'].forEach((c, i) => {
      g.save();
      g.translate(98 + i * 17, 11 + [0, 2, -1, 2, 0, 3, -2, 1][i]);
      g.rotate([-0.12, 0.1, 0, -0.16, 0.12, 0, 0.2, -0.1][i]);
      g.font = `bold ${[22, 18, 20, 23, 17, 21, 19, 24][i]}px "Comic Sans MS","Comic Neue",cursive,sans-serif`;
      g.lineWidth = 4;
      g.strokeStyle = '#7a3fa0';
      g.strokeText(c, -7, 0);
      g.fillStyle = '#ff7a00';
      g.fillText(c, -7, 0);
      g.restore();
    });
    drawBrian(g, 74, 13, 0.82);
    for (let x = 6; x < 250; x += 5) {
      g.fillStyle = Math.random() < 0.7 ? '#ffd98a' : '#3a3a36';
      if (x < 56 || x > 236) {
        g.fillRect(x, 14, 2, 3);
      }
    }
  },
  32,
);

const tailTexture = pixelTexture(64, (g) => {
  g.fillStyle = '#7bbf1f';
  g.fillRect(0, 0, 64, 64);
  g.fillStyle = '#7a3fa0';
  for (let i = -2; i < 6; i++) {
    g.fillRect(i * 14, 54, 7, 10);
  }
  drawBrian(g, 32, 28, 1.7);
});

const litSkin = (map: THREE.Texture, glow: number) =>
  new THREE.MeshLambertMaterial({
    map,
    emissive: '#ffffff',
    emissiveMap: map,
    emissiveIntensity: glow,
    side: THREE.DoubleSide,
  });

const liveryMaterial = litSkin(liveryTexture, 0.42);

const tailMaterial = litSkin(tailTexture, 0.5);

const createLightMaterial = (c: string) => new THREE.MeshBasicMaterial({ color: c, fog: false });

const createFin = (points: [number, number][]) => {
  const geometry = new THREE.ShapeGeometry(new THREE.Shape(points.map((p) => new THREE.Vector2(...p))));
  const u = geometry.attributes.uv;
  const p = geometry.attributes.position;
  for (let i = 0; i < u.count; i++) {
    u.setXY(i, (p.getX(i) + 13) / 13, p.getY(i) / 13);
  }
  return geometry;
};

export function createJumboJet() {
  const group = new THREE.Group();
  const body = '#c9c8b8';
  const metal = '#8c8e86';
  const parts: Part[] = [
    [cylinder(4.4, 4.4, 52, 12), body, [0, 0, 0], [0, 0, HALF_PI]],
    [new THREE.SphereGeometry(4.4, 12, 8), body, [26, 0, 0], [0, 0, 0], [1.9, 1, 1]],
    [cone(4.4, 14, 12), body, [-33, 0.6, 0], [0, 0, HALF_PI]],
    [new THREE.SphereGeometry(3.4, 10, 7), body, [15, 2.9, 0], [0, 0, 0], [3.6, 1, 1]],
    [box(1.6, 1.1, 5), '#1a2228', [30.6, 1.6, 0], [0, 0, -0.5]],
  ];
  const wingPlate = (pts: [number, number][], y: number): Part => {
    const s = new THREE.ExtrudeGeometry(new THREE.Shape(pts.map((p) => new THREE.Vector2(...p))), {
      depth: 0.9,
      bevelEnabled: false,
    });
    s.rotateX(HALF_PI);
    return [s, metal, [0, y, 0]];
  };
  for (const s of [-1, 1]) {
    parts.push(
      wingPlate(
        [
          [11, s * 3],
          [-9, s * 32],
          [-14, s * 32],
          [-7, s * 3],
        ],
        -1.4,
      ),
      wingPlate(
        [
          [-29, s * 2],
          [-37, s * 12],
          [-40, s * 12],
          [-37, s * 2],
        ],
        2,
      ),
    );
    for (const [a, b] of [
      [4, 12],
      [-3, 21],
    ]) {
      parts.push(
        [cylinder(1.7, 1.4, 6, 9), '#7bbf1f', [a, -4, s * b], [0, 0, -HALF_PI]],
        [cylinder(1.3, 1.3, 0.2, 9), '#15191a', [a + 3.05, -4, s * b], [0, 0, HALF_PI]],
      );
    }
  }
  group.add(new THREE.Mesh(mergeParts(parts), matteMaterial));
  for (const s of [-1, 1]) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(50, 6.4), liveryMaterial);
    m.position.set(0, 0.2, s * 4.5);
    if (s < 0) {
      m.rotation.y = Math.PI;
    }
    group.add(m);
  }
  for (const s of [-1, 1]) {
    const t = new THREE.Mesh(
      createFin([
        [-1, 0],
        [-8, 13],
        [-13, 13],
        [-12, 0],
      ]),
      tailMaterial,
    );
    t.position.set(-26, 3, s * 0.3);
    group.add(t);
  }
  const nav: THREE.Mesh[] = [];
  for (const [c, a, b, e] of [
    ['#ff2a18', -11, -1.5, -32.5],
    ['#35e06a', -11, -1.5, 32.5],
    ['#ffffff', -40, 2, 0],
    ['#ff2a18', 0, 5.2, 0],
  ] as const) {
    const l = new THREE.Mesh(box(1.5, 1.5, 1.5), createLightMaterial(c));
    l.position.set(a, b, e);
    group.add(l);
    nav.push(l);
  }
  for (const s of [-1, 1]) {
    const l = new THREE.Mesh(box(0.6, 1.5, 1.5), createLightMaterial('#fff4d0'));
    l.position.set(10, -2, s * 5);
    group.add(l);
  }
  group.userData.nav = nav;
  group.rotation.order = 'YZX';
  group.visible = false;
  return group;
}
