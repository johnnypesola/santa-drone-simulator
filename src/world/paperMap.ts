import { BOUNDS_KM } from './geo';
import {
  GRID_HEIGHT,
  GRID_LEFT,
  GRID_TOP,
  GRID_WIDTH,
  ICE,
  createCanvasContext,
  drawPolarCap,
  finlandMask,
  heightGrid,
  lakeMask,
  surfaceGrid,
  traceRings,
} from './terrain';
import { COUNTRIES, LAKES } from './finlandData';

function drawPaperMap() {
  const w = BOUNDS_KM.x1 - BOUNDS_KM.x0;
  const h = BOUNDS_KM.z1 - BOUNDS_KM.z0;
  const g = createCanvasContext(w, h);
  g.fillStyle = '#0b1a22';
  g.fillRect(0, 0, w, h);
  g.translate(-BOUNDS_KM.x0, -BOUNDS_KM.z0);
  for (const k in COUNTRIES) {
    g.fillStyle = k === 'Finland' ? '#8d9a96' : '#2b3a40';
    traceRings(g, COUNTRIES[k]);
  }
  g.fillStyle = 'rgba(70,84,84,.55)';
  for (let j = 0; j < GRID_HEIGHT; j++) {
    for (let i = 0; i < GRID_WIDTH; i++) {
      const k = j * GRID_WIDTH + i;
      if (heightGrid[k] > 42 && finlandMask[k] > 128) {
        for (let n = heightGrid[k] > 90 ? 2 : 1; n--;) {
          g.fillRect((i + GRID_LEFT) * 2 - 1, (j + GRID_TOP) * 2 - 1, 2, 2);
        }
      }
    }
  }
  g.fillStyle = '#294a58';
  for (let j = 0; j < GRID_HEIGHT; j++) {
    for (let i = 0; i < GRID_WIDTH; i++) {
      const k = j * GRID_WIDTH + i;
      if (surfaceGrid[k] === ICE && lakeMask[k] <= 110 && finlandMask[k] > 128) {
        g.fillRect((i + GRID_LEFT) * 2 - 1, (j + GRID_TOP) * 2 - 1, 2, 2);
      }
    }
  }
  for (const [, r] of LAKES) {
    traceRings(g, r);
  }
  g.fillStyle = '#c9cfca';
  drawPolarCap(g);
  g.strokeStyle = '#8f2418';
  g.lineWidth = 1.6;
  g.beginPath();
  for (const r of COUNTRIES.Finland) {
    g.moveTo(r[0] / 10, r[1] / 10);
    for (let i = 2; i < r.length; i += 2) {
      g.lineTo(r[i] / 10, r[i + 1] / 10);
    }
    g.closePath();
  }
  g.stroke();
  return g.canvas;
}

/** The map of Finland, one pixel for each kilometre, and where its corner is. */
export const PAPER_MAP = { x0: BOUNDS_KM.x0, z0: BOUNDS_KM.z0, canvas: drawPaperMap() };
