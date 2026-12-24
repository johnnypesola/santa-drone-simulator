import { PAPER_MAP } from '../world/paperMap';

/** Makes the canvas as sharp as the screen, and returns its size in CSS pixels. */
export function prepareMapCanvas(canvas: HTMLCanvasElement) {
  const sharpness = Math.min(2, devicePixelRatio || 1);
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  const ctx = canvas.getContext('2d')!;
  const pixelWidth = Math.round(width * sharpness);
  const pixelHeight = Math.round(height * sharpness);
  if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
    canvas.width = pixelWidth;
    canvas.height = pixelHeight;
  }
  ctx.setTransform(sharpness, 0, 0, sharpness, 0, 0);
  ctx.imageSmoothingEnabled = false;
  return { ctx, width, height };
}

/** Draws the country. x and y are where kilometre 0, 0 is on the canvas, scale is pixels per kilometre. */
export function drawPaperMap(ctx: CanvasRenderingContext2D, x: number, y: number, scale: number) {
  const { canvas, x0, z0 } = PAPER_MAP;
  ctx.drawImage(canvas, x + x0 * scale, y + z0 * scale, canvas.width * scale, canvas.height * scale);
}
