import { UNITS_PER_KM } from '../world/geo';
import type { ToPixel } from '../core/types';
import type { Obstacle } from '../hazards/ObstacleCourse';

type Context = CanvasRenderingContext2D;

const OUTLINE = '#06141f';
const BLACK = '#06090b';
const RED = '#ff3018';
const YELLOW = '#ffe15a';

/** A filled square with its middle at x and y. */
export function drawSquare(ctx: Context, x: number, y: number, size: number, color: string) {
  ctx.fillStyle = color;
  ctx.fillRect(x - size / 2, y - size / 2, size, size);
}

export function drawCityDot(ctx: Context, x: number, y: number, size: number, border: number) {
  drawSquare(ctx, x, y, size + border * 2, OUTLINE);
  drawSquare(ctx, x, y, size, '#ffcf5a');
}

export function drawHelipad(ctx: Context, x: number, y: number) {
  drawSquare(ctx, x, y, 4, BLACK);
  drawSquare(ctx, x, y, 2, '#fff');
}

/** Storm fronts, power lines and masts. Caves and bridges have symbols of their own. */
export function drawObstacle(ctx: Context, obstacle: Obstacle, toX: ToPixel, toY: ToPixel, scale: number) {
  if (obstacle.type === 'cave' || obstacle.type === 'bridge') {
    return;
  }
  if (obstacle.type === 'mast') {
    for (const [x, z] of obstacle.at) {
      ctx.fillStyle = BLACK;
      ctx.fillRect(toX(x) - 2.5, toY(z) - 5, 5, 8);
      ctx.fillStyle = RED;
      ctx.fillRect(toX(x) - 1, toY(z) - 4, 2, 6);
    }
    return;
  }
  const halfLength = ((obstacle.type === 'front' ? 430 : 450) / UNITS_PER_KM) * scale;
  const x = toX(obstacle.x);
  const y = toY(obstacle.z);
  ctx.lineCap = 'butt';
  ctx.beginPath();
  ctx.moveTo(x - obstacle.cx * halfLength, y - obstacle.cz * halfLength);
  ctx.lineTo(x + obstacle.cx * halfLength, y + obstacle.cz * halfLength);
  ctx.strokeStyle = BLACK;
  if (obstacle.type === 'front') {
    ctx.lineWidth = Math.max(6, 26 * scale);
    ctx.stroke();
    ctx.strokeStyle = '#4c5468';
    ctx.lineWidth = Math.max(4, 26 * scale - 3);
    ctx.stroke();
  } else {
    ctx.lineWidth = 1.6;
    ctx.setLineDash([5, 3]);
    ctx.stroke();
    ctx.setLineDash([]);
  }
}

const CLOUD_PUFFS = [
  [-0.5, 0.1, 0.62],
  [0.5, 0.1, 0.62],
  [0, -0.25, 0.8],
];

export function drawThundercloud(ctx: Context, x: number, y: number, size: number) {
  const drawPuffs = (color: string, border: number) => {
    ctx.fillStyle = color;
    for (const [dx, dy, radius] of CLOUD_PUFFS) {
      ctx.beginPath();
      ctx.arc(x + dx * size, y + dy * size, radius * size + border, 0, 7);
      ctx.fill();
    }
  };
  drawPuffs(OUTLINE, 1.5);
  drawPuffs('#5c6480', 0);
  ctx.fillStyle = YELLOW;
  ctx.beginPath();
  ctx.moveTo(x + size * 0.2, y - size * 0.2);
  ctx.lineTo(x - size * 0.35, y + size * 0.55);
  ctx.lineTo(x, y + size * 0.5);
  ctx.lineTo(x - size * 0.2, y + size * 1.25);
  ctx.lineTo(x + size * 0.42, y + size * 0.3);
  ctx.lineTo(x + size * 0.05, y + size * 0.32);
  ctx.closePath();
  ctx.fill();
}

/** A present that still has to be delivered. */
export function drawPresent(ctx: Context, x: number, y: number, size: number) {
  const left = x - size / 2;
  const top = y - size / 2;
  drawSquare(ctx, x, y, size + 4, OUTLINE);
  drawSquare(ctx, x, y, size, RED);
  ctx.fillStyle = YELLOW;
  ctx.fillRect(x - 1, top, 2, size);
  if (size > 9) {
    ctx.fillRect(left, top, size, 3);
    ctx.fillRect(x - 4, top - 4, 3, 3);
    ctx.fillRect(x + 1, top - 4, 3, 3);
  }
}

/** A present that has been delivered. */
export function drawTick(ctx: Context, x: number, y: number) {
  ctx.lineWidth = 6;
  ctx.strokeStyle = OUTLINE;
  ctx.beginPath();
  ctx.moveTo(x - 6, y);
  ctx.lineTo(x - 1, y + 5);
  ctx.lineTo(x + 7, y - 6);
  ctx.stroke();
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#2fbf62';
  ctx.stroke();
}

/** Santa, pointing the way the sleigh flies. */
export function drawArrow(ctx: Context, x: number, y: number, size: number, yaw: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-yaw + Math.PI / 2);
  ctx.beginPath();
  ctx.moveTo(0, -size);
  ctx.lineTo(size * 0.7, size * 0.8);
  ctx.lineTo(0, size * 0.4);
  ctx.lineTo(-size * 0.7, size * 0.8);
  ctx.closePath();
  ctx.lineWidth = 3;
  ctx.strokeStyle = OUTLINE;
  ctx.stroke();
  ctx.fillStyle = RED;
  ctx.fill();
  ctx.restore();
}

export function drawLabel(
  ctx: Context,
  text: string,
  x: number,
  y: number,
  fontSize: number,
  align: CanvasTextAlign,
) {
  ctx.font = `${fontSize}px VT323, "Courier New", monospace`;
  ctx.textAlign = align;
  ctx.lineWidth = 4;
  ctx.lineJoin = 'round';
  ctx.strokeStyle = OUTLINE;
  ctx.strokeText(text, x, y);
  ctx.fillStyle = '#fff';
  ctx.fillText(text, x, y);
}
