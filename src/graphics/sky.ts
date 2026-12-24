import * as THREE from 'three';
import { pixelTexture } from './textures';
import { randomBetween, seededRandom } from '../core/random';
import { DOUBLE_SIDE, applyPs1Look } from './ps1';
import { MOON_DIRECTION, NIGHT_COLOR } from './night';

const moonTexture = pixelTexture(96, (ctx: CanvasRenderingContext2D) => {
  for (let y = 0; y < 96; y++) {
    for (let x = 0; x < 96; x++) {
      const height = Math.sin(x * 0.13 + 2) * Math.cos(y * 0.11) + 0.6 * Math.sin(x * 0.05 - y * 0.16 + 1);
      const shade = height > 0.55 ? 0 : height > 0.25 ? 1 : 2;
      ctx.fillStyle = [
        ['#6f7268', '#64675f'],
        ['#96988a', '#878a7d'],
        ['#cfccb2', '#bfbda4'],
      ][shade][seededRandom() < 0.75 ? 0 : 1];
      ctx.fillRect(x, y, 1, 1);
    }
  }
  for (const [x, y, radius] of [
    [30, 64, 5],
    [62, 30, 4],
    [70, 66, 7],
    [44, 20, 3],
    [22, 38, 4],
    [52, 78, 3],
  ]) {
    ctx.fillStyle = '#5a5e58';
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, 7);
    ctx.fill();
    ctx.fillStyle = '#dcd9c2';
    ctx.beginPath();
    ctx.arc(x + 1, y + 1, radius - 1.6, 0, 7);
    ctx.fill();
  }
});

const haloTexture = pixelTexture(64, (ctx: CanvasRenderingContext2D) => {
  for (let y = 0; y < 64; y++) {
    for (let x = 0; x < 64; x++) {
      const distance = Math.hypot(x - 31.5, y - 31.5) / 32;
      const glow = Math.max(0, 1 - distance) ** 2 * 0.55;
      ctx.fillStyle = `rgb(${(120 * glow) | 0},${(135 * glow) | 0},${(135 * glow) | 0})`;
      ctx.fillRect(x, y, 1, 1);
    }
  }
});

export type Sky = ReturnType<typeof createSky>;

export function createSky(scene: THREE.Scene, near = 40, far = 300) {
  const background = new THREE.Color('#070d12');
  const fog = new THREE.Fog(NIGHT_COLOR, near, far);
  scene.background = background;
  scene.fog = fog;
  const dome = new THREE.Group();
  dome.renderOrder = -1;
  scene.add(dome);
  const add = (geometry: THREE.BufferGeometry, m: THREE.Material) => {
    const o = new THREE.Mesh(geometry, m);
    o.frustumCulled = false;
    o.renderOrder = -5;
    dome.add(o);
    return o;
  };
  const hill = (r: number, n: number, h: number, c: string) => {
    const p = [];
    const ix = [];
    const col = [];
    const A = new THREE.Color(c);
    const B = new THREE.Color('#54646c');
    const N = new THREE.Color(NIGHT_COLOR);
    for (let i = 0; i <= n; i++) {
      const a = (i / n) * 6.2832;
      const k = i === n ? 0 : i;
      const hh = h * (0.35 + 0.65 * Math.abs(Math.sin(k * 2.1) * Math.cos(k * 0.73)));
      p.push(Math.cos(a) * r, -60, Math.sin(a) * r, Math.cos(a) * r, 4 + hh, Math.sin(a) * r);
      const T = hh > h * 0.62 ? B : A;
      col.push(N.r, N.g, N.b, T.r, T.g, T.b);
      if (i < n) {
        ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    geometry.setIndex(ix);
    return add(
      geometry,
      applyPs1Look(
        new THREE.MeshBasicMaterial({ vertexColors: true, side: DOUBLE_SIDE, fog: false, depthWrite: false }),
      ),
    );
  };
  const st = [];
  for (let i = 0; i < 320; i++) {
    const a = randomBetween(0, 6.28);
    const e = randomBetween(0.12, 1.4);
    st.push(Math.cos(a) * Math.cos(e) * 600, Math.sin(e) * 600, Math.sin(a) * Math.cos(e) * 600);
  }
  const sg = new THREE.BufferGeometry();
  sg.setAttribute('position', new THREE.Float32BufferAttribute(st, 3));
  const pts = new THREE.Points(
    sg,
    new THREE.PointsMaterial({
      color: '#5f6d76',
      size: 1,
      sizeAttenuation: false,
      fog: false,
      depthWrite: false,
    }),
  );
  pts.frustumCulled = false;
  pts.renderOrder = -8;
  dome.add(pts);
  const auroras = [0, 1, 2, 3].map((k) => {
    const p = [];
    const c = [];
    const ix = [];
    const n = 44;
    for (let i = 0; i <= n; i++) {
      const a = -Math.PI / 2 - 2 + (i / n) * 1.5 + k * 0.85;
      const r = 560;
      for (const u of [0, 1, 2]) {
        p.push(Math.cos(a) * r, 75 + k * 14 + u * 62 + Math.sin(i * 0.5 + k) * 20, Math.sin(a) * r);
        const q = [0, 0.42, 0][u] * (0.55 + 0.45 * Math.sin(i * 0.9 + k * 2)) * Math.sin((i / n) * Math.PI);
        c.push(0.05 * q, 0.2 * q, 0.13 * q);
      }
      if (i < n) {
        for (const u of [0, 1]) {
          const b = i * 3 + u;
          ix.push(b, b + 3, b + 1, b + 1, b + 3, b + 4);
        }
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
    geometry.setIndex(ix);
    const m = add(
      geometry,
      applyPs1Look(
        new THREE.MeshBasicMaterial({
          vertexColors: true,
          side: DOUBLE_SIDE,
          fog: false,
          transparent: true,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        }),
        0,
      ),
    );
    m.renderOrder = -7;
    m.userData.b = p.slice();
    return m;
  });
  const hills = [hill(540, 52, 62, '#12222c'), hill(440, 44, 30, '#0c1820')];
  const disc = new THREE.Mesh(
    new THREE.CircleGeometry(84, 28),
    new THREE.MeshBasicMaterial({ map: moonTexture, fog: false, depthWrite: false, depthTest: false }),
  );
  const halo = new THREE.Mesh(
    new THREE.PlaneGeometry(520, 520),
    new THREE.MeshBasicMaterial({
      map: haloTexture,
      fog: false,
      depthWrite: false,
      transparent: true,
      blending: THREE.AdditiveBlending,
    }),
  );
  for (const m of [disc, halo]) {
    m.position.copy(MOON_DIRECTION).multiplyScalar(575);
    m.lookAt(0, 0, 0);
    m.renderOrder = -6;
    m.frustumCulled = false;
    dome.add(m);
  }
  const hemi = new THREE.HemisphereLight('#7f9bb0', '#1c2830', 0.75);
  scene.add(hemi);
  const moon = new THREE.DirectionalLight('#c3d6e2', 1.7);
  moon.position.set(MOON_DIRECTION.x, 0.5, MOON_DIRECTION.z);
  scene.add(moon);
  // a grey winter morning, for the police
  const day = (on: boolean) => {
    dome.visible = !on;
    background.set(on ? '#a9b3b8' : '#070d12');
    fog.color.set(on ? '#a9b3b8' : NIGHT_COLOR);
    fog.near = on ? 30 : near;
    fog.far = on ? 170 : far;
    hemi.color.set(on ? '#dfe7ec' : '#7f9bb0');
    hemi.groundColor.set(on ? '#8a9296' : '#1c2830');
    hemi.intensity = on ? 2.1 : 0.75;
    moon.intensity = on ? 0.9 : 1.7;
  };
  return {
    day,
    tick(t: number, at: THREE.Vector3, fells = 1) {
      hills.forEach((h) => {
        h.scale.y = 0.12 + 0.88 * fells;
      });
      dome.position.set(at.x, at.y * 0.85, at.z);
      auroras.forEach((m, k) => {
        const a = m.geometry.attributes.position;
        const b = m.userData.b;
        for (let i = 0; i < a.count; i++) {
          a.array[i * 3 + 1] = b[i * 3 + 1] + Math.sin(t * 0.6 + ((i / 3) | 0) * 0.45 + k) * 14;
        }
        a.needsUpdate = true;
      });
    },
  };
}
