import { byId } from '../core/dom';
import { CITIES, NORTH_POLE } from '../world/cities';
import { UNITS_PER_KM } from '../world/geo';
import { HELIPADS } from '../world/placement';
import { drawPaperMap, prepareMapCanvas } from './mapCanvas';
import {
  drawArrow,
  drawCityDot,
  drawHelipad,
  drawLabel,
  drawObstacle,
  drawPresent,
  drawThundercloud,
} from './mapSymbols';
import type { ToPixel } from '../core/types';
import type { GameState } from '../game/GameState';
import type { Surroundings } from '../game/Surroundings';

/** How many kilometres the map shows from side to side. */
const SPAN = 210;

/** The small map in the corner, with the sleigh always in the middle. */
export class MiniMap {
  private readonly canvas = byId<HTMLCanvasElement>('mini');

  constructor(
    private readonly state: GameState,
    private readonly surroundings: Surroundings,
  ) {}

  draw() {
    const { ctx, width, height } = prepareMapCanvas(this.canvas);
    if (!width) {
      return;
    }
    const { state, surroundings } = this;
    const { course, hazards } = surroundings;
    const scale = width / SPAN;
    const middleX = width / 2;
    const middleY = height / 2;
    const eastKm = state.pos.x / UNITS_PER_KM;
    const southKm = state.pos.z / UNITS_PER_KM;
    const toX: ToPixel = (x) => middleX + (x / UNITS_PER_KM - eastKm) * scale;
    const toY: ToPixel = (z) => middleY + (z / UNITS_PER_KM - southKm) * scale;
    const isVisible = (x: number, y: number, margin = 0) =>
      x > -margin && y > -margin && x < width + margin && y < height + margin;

    ctx.fillStyle = '#0b1a22';
    ctx.fillRect(0, 0, width, height);
    drawPaperMap(ctx, toX(0), toY(0), scale);
    for (const city of CITIES) {
      const x = toX(city.x);
      const y = toY(city.z);
      if (!isVisible(x, y)) {
        continue;
      }
      drawCityDot(ctx, x, y, city.r > 90 ? 6 : 4, 1);
      if (city.r >= 70) {
        const onTheRight = x > width * 0.6;
        drawLabel(ctx, city.name, x + (onTheRight ? -6 : 6), y + 4, 16, onTheRight ? 'right' : 'left');
      }
    }
    for (const obstacle of course.plan) {
      drawObstacle(ctx, obstacle, toX, toY, scale);
    }
    for (const helipad of HELIPADS) {
      const x = toX(helipad.x);
      const y = toY(helipad.z);
      if (isVisible(x, y)) {
        drawHelipad(ctx, x, y);
      }
    }
    surroundings.drawOnMap(ctx, toX, toY, scale, false);
    for (const { p } of hazards.storms.storms) {
      const x = toX(p.x);
      const y = toY(p.z);
      if (isVisible(x, y, 12)) {
        drawThundercloud(ctx, x, y, 10);
      }
    }
    ctx.fillStyle = '#ff5ad0';
    for (const witch of hazards.witches.positions()) {
      ctx.fillRect(toX(witch.x) - 2, toY(witch.z) - 2, 5, 5);
    }
    this.drawGoals(ctx, middleX, middleY, scale);
    drawArrow(ctx, middleX, middleY, 9, state.yaw);
  }

  /** What is too far away for the map sits smaller at its edge. */
  private drawGoals(ctx: CanvasRenderingContext2D, middleX: number, middleY: number, scale: number) {
    const { pos, remaining, flying } = this.state;
    for (const goal of remaining.length ? remaining : flying ? [NORTH_POLE] : []) {
      const dx = ((goal.x - pos.x) / UNITS_PER_KM) * scale;
      const dy = ((goal.z - pos.z) / UNITS_PER_KM) * scale;
      const tooFar = Math.max(Math.abs(dx), Math.abs(dy)) / (middleX - 10);
      const shrink = Math.max(1, tooFar);
      drawPresent(ctx, middleX + dx / shrink, middleY + dy / shrink, tooFar > 1 ? 7 : 11);
    }
  }
}
