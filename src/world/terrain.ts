import { BOUNDS_KM, CELL_SIZE, UNITS_PER_KM } from './geo';
import type { Paint } from '../graphics/textures';
import { CITIES, NORTH_POLE } from './cities';
import { COUNTRIES, LAKES } from './finlandData';
import { clamp, smoothstep } from '../core/math';
import { valueNoise } from './noise';

export const GRID_WIDTH = (BOUNDS_KM.x1 - BOUNDS_KM.x0) / 2 + 1;

export const GRID_HEIGHT = (BOUNDS_KM.z1 - BOUNDS_KM.z0) / 2 + 1;

export const GRID_LEFT = BOUNDS_KM.x0 / 2;

export const GRID_TOP = BOUNDS_KM.z0 / 2;

/** One number for each square of the terrain. */
type Grid = Float32Array | Uint8Array;

export const createCanvasContext = (width: number, height: number) => {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas.getContext('2d', { willReadFrequently: true })!;
};

export const traceRings = (ctx: CanvasRenderingContext2D, rings: number[][]) => {
  ctx.beginPath();
  for (const ring of rings) {
    ctx.moveTo(ring[0] / 10, ring[1] / 10);
    for (let i = 2; i < ring.length; i += 2) {
      ctx.lineTo(ring[i] / 10, ring[i + 1] / 10);
    }
    ctx.closePath();
  }
  ctx.fill('evenodd');
};

const rasterize = (paint: Paint) => {
  const ctx = createCanvasContext(GRID_WIDTH, GRID_HEIGHT);
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, GRID_WIDTH, GRID_HEIGHT);
  ctx.setTransform(0.5, 0, 0, 0.5, -GRID_LEFT + 0.5, -GRID_TOP + 0.5);
  paint(ctx);
  const pixels = ctx.getImageData(0, 0, GRID_WIDTH, GRID_HEIGHT).data;
  const mask = new Uint8Array(GRID_WIDTH * GRID_HEIGHT);
  for (let i = 0; i < mask.length; i++) {
    mask[i] = pixels[i * 4];
  }
  return mask;
};

// the real one is another 1,900 km away, which nobody has time for
export const drawPolarCap = (ctx: CanvasRenderingContext2D) => {
  ctx.beginPath();
  for (let i = 0; i < 24; i++) {
    const angle = (i / 24) * 6.283;
    const radius = 30 + 3 * Math.sin(i * 1.9);
    ctx.lineTo(
      NORTH_POLE.x / UNITS_PER_KM + Math.cos(angle) * radius,
      NORTH_POLE.z / UNITS_PER_KM + Math.sin(angle) * radius,
    );
  }
  ctx.fill();
};

const landMask = rasterize((ctx) => {
  ctx.fillStyle = '#fff';
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 1.5;
  for (const country in COUNTRIES) {
    traceRings(ctx, COUNTRIES[country]);
    ctx.stroke();
  }
  drawPolarCap(ctx);
});

export const finlandMask = rasterize((ctx) => {
  ctx.fillStyle = '#fff';
  traceRings(ctx, COUNTRIES.Finland);
});

export const lakeMask = rasterize((ctx) => {
  ctx.fillStyle = '#fff';
  for (const [, rings] of LAKES) {
    traceRings(ctx, rings);
  }
});

const LAND = 0;

export const ICE = 1;

export const SEA = 2;

export const surfaceGrid = new Uint8Array(GRID_WIDTH * GRID_HEIGHT);

export const heightGrid = new Float32Array(GRID_WIDTH * GRID_HEIGHT);

export const townGrid = new Float32Array(GRID_WIDTH * GRID_HEIGHT);

export const shoreDistance = new Uint8Array(GRID_WIDTH * GRID_HEIGHT).fill(40);

for (const c of CITIES) {
  const R = c.r / CELL_SIZE + 3;
  for (let j = Math.floor(c.z / CELL_SIZE - R); j <= c.z / CELL_SIZE + R; j++) {
    for (let i = Math.floor(c.x / CELL_SIZE - R); i <= c.x / CELL_SIZE + R; i++) {
      const k = (j - GRID_TOP) * GRID_WIDTH + i - GRID_LEFT;
      townGrid[k] = Math.max(
        townGrid[k],
        1 - smoothstep(c.r * 0.75, c.r + 40, Math.hypot(i * CELL_SIZE - c.x, j * CELL_SIZE - c.z)),
      );
    }
  }
}

for (let j = 0; j < GRID_HEIGHT; j++) {
  for (let i = 0; i < GRID_WIDTH; i++) {
    const k = j * GRID_WIDTH + i;
    const lat = 65 - ((j + GRID_TOP) * 2) / 111.2;
    const X = i + GRID_LEFT;
    const Z = j + GRID_TOP;
    if (landMask[k] < 128) {
      surfaceGrid[k] = SEA;
    } else if (lakeMask[k] > 110) {
      surfaceGrid[k] = ICE;
    } else if (townGrid[k] < 0.05) {
      const wet =
        0.165 +
        0.075 * smoothstep(60.6, 61.4, lat) * (1 - smoothstep(63.6, 64.6, lat)) * smoothstep(-90, -10, X);
      if (valueNoise(X * 0.23, Z * 0.16, 21) * 0.7 + valueNoise(X * 0.5, Z * 0.42, 22) * 0.3 < wet) {
        surfaceGrid[k] = ICE;
      }
    } // the thousands of lakes too small for the map data
    if (surfaceGrid[k]) {
      shoreDistance[k] = 0;
    }
  }
}

for (const c of CITIES) {
  if (c.mark) {
    for (let j = -2; j <= 2; j++) {
      for (let i = -2; i <= 2; i++) {
        const k =
          (Math.round(c.z / CELL_SIZE) + j - GRID_TOP) * GRID_WIDTH +
          Math.round(c.x / CELL_SIZE) +
          i -
          GRID_LEFT;
        surfaceGrid[k] = LAND;
        shoreDistance[k] = Math.max(shoreDistance[k], 40);
      }
    }
  }
} // solid ground under every landmark

// how far every square is from the shore: once forwards over the grid, and once backwards
for (const [a, s] of [
  [1, 1],
  [GRID_WIDTH * GRID_HEIGHT - 2, -1],
]) {
  for (let k = a; k !== (s > 0 ? GRID_WIDTH * GRID_HEIGHT : -1) && k >= 0; k += s) {
    for (const n of [k - s, k - GRID_WIDTH * s]) {
      if (n >= 0 && n < GRID_WIDTH * GRID_HEIGHT) {
        shoreDistance[k] = Math.min(shoreDistance[k], shoreDistance[n] + 1);
      }
    }
  }
}

for (let j = 0; j < GRID_HEIGHT; j++) {
  for (let i = 0; i < GRID_WIDTH; i++) {
    const k = j * GRID_WIDTH + i;
    if (surfaceGrid[k]) {
      continue;
    }
    const X = i + GRID_LEFT;
    const Z = j + GRID_TOP;
    const lat = 65 - (Z * 2) / 111.2;
    // much steeper than the real thing: long ridges in the south and east, a flat west coast, and proper fells in Lapland
    const fell = smoothstep(66.3, 68.2, lat);
    const plain =
      (1 - smoothstep(-95, -45, X)) * smoothstep(61.8, 62.6, lat) * (1 - smoothstep(64.6, 65.4, lat));
    const hilly = (0.62 + 0.38 * smoothstep(60.4, 62, lat)) * (1 - 0.85 * plain) * (1 - fell * 0.5);
    const ridge = (f: number, s: number) => 1 - Math.abs(2 * valueNoise(X * f, Z * f, s) - 1);
    heightGrid[k] =
      1.3 +
      Math.min(1, shoreDistance[k] / 5) *
        (1 - townGrid[k] * 0.85) *
        (valueNoise(X * 0.09, Z * 0.09, 3) * 14 * hilly +
          valueNoise(X * 0.25, Z * 0.25, 4) * 5 +
          hilly * ridge(0.075, 6) ** 3 * 62 +
          fell * (ridge(0.06, 7) ** 2 * 85 + valueNoise(X * 0.1, Z * 0.1, 5) ** 2 * 85));
  }
}

// no slope steeper than Santa can climb: 11 units up for every 16 along
for (let k = GRID_WIDTH; k < GRID_WIDTH * GRID_HEIGHT; k++) {
  heightGrid[k] = Math.min(heightGrid[k], heightGrid[k - 1] + 11, heightGrid[k - GRID_WIDTH] + 11);
}

for (let k = GRID_WIDTH * (GRID_HEIGHT - 1) - 1; k >= 0; k--) {
  heightGrid[k] = Math.min(heightGrid[k], heightGrid[k + 1] + 11, heightGrid[k + GRID_WIDTH] + 11);
}

export const gridAt = (grid: Grid, column: number, row: number) =>
  grid[clamp(row - GRID_TOP, 0, GRID_HEIGHT - 1) * GRID_WIDTH + clamp(column - GRID_LEFT, 0, GRID_WIDTH - 1)];

export function groundHeight(x: number, z: number) {
  const gridX = x / CELL_SIZE;
  const gridZ = z / CELL_SIZE;
  const column = Math.floor(gridX);
  const row = Math.floor(gridZ);
  const fx = gridX - column;
  const fz = gridZ - row;
  if (fx + fz <= 1) {
    const corner = gridAt(heightGrid, column, row);
    return (
      corner +
      (gridAt(heightGrid, column + 1, row) - corner) * fx +
      (gridAt(heightGrid, column, row + 1) - corner) * fz
    );
  }
  const corner = gridAt(heightGrid, column + 1, row + 1);
  return (
    corner +
    (gridAt(heightGrid, column, row + 1) - corner) * (1 - fx) +
    (gridAt(heightGrid, column + 1, row) - corner) * (1 - fz)
  );
}

export const gridNear = (grid: Grid, x: number, z: number) =>
  gridAt(grid, Math.round(x / CELL_SIZE), Math.round(z / CELL_SIZE));

export const isDryGround = (x: number, z: number, radius: number) => {
  for (const [dx, dz] of [
    [0, 0],
    [radius, 0],
    [-radius, 0],
    [0, radius],
    [0, -radius],
  ]) {
    if (gridNear(surfaceGrid, x + dx, z + dz)) {
      return false;
    }
  }
  return true;
};

export const isSea = (x: number, z: number) => gridNear(surfaceGrid, x, z) === SEA;

export const isLake = (x: number, z: number) => gridNear(surfaceGrid, x, z) === ICE;
