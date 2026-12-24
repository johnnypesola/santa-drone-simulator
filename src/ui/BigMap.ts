import { byId } from '../core/dom';
import { clamp } from '../core/math';
import { CITIES } from '../world/cities';
import { UNITS_PER_KM, WORLD_EDGE } from '../world/geo';
import { drawPaperMap, prepareMapCanvas } from './mapCanvas';
import {
  drawArrow,
  drawCityDot,
  drawLabel,
  drawObstacle,
  drawPresent,
  drawThundercloud,
  drawTick,
} from './mapSymbols';
import type { ToPixel } from '../core/types';
import type { GameState } from '../game/GameState';
import type { Surroundings } from '../game/Surroundings';

/** The part of the country that is shown, in kilometres. */
const VIEW = { x0: -375, z0: -870, width: 680 };
/** How close to the edge of the world a click can take the sleigh. */
const EDGE = 80;

/** The map of the whole country. The game stands still while it is open, and a click travels there. */
export class BigMap {
  private readonly screen = byId('map');
  private readonly canvas = byId<HTMLCanvasElement>('bigmap');
  private readonly closeButton = byId('closemap');
  /** Pixels per kilometre. */
  private scale = 1;

  constructor(
    private readonly state: GameState,
    private readonly surroundings: Surroundings,
    private readonly onOpen: () => void,
    private readonly travel: (x: number, z: number) => void,
  ) {
    byId('maps').addEventListener('click', () => this.open());
    byId('mini').addEventListener('click', () => this.open());
    this.closeButton.addEventListener('click', () => {
      this.close();
      this.closeButton.blur();
    });
    this.canvas.addEventListener('click', (event) => this.travelTo(event));
    const redraw = () => {
      if (this.isOpen) {
        this.draw();
      }
    };
    addEventListener('resize', redraw);
    void document.fonts?.ready.then(redraw);
  }

  get isOpen() {
    return !this.screen.hidden;
  }
  open() {
    if (!this.state.flying) {
      return;
    }
    this.screen.hidden = false;
    this.onOpen();
    this.draw();
    this.closeButton.focus();
  }
  close() {
    this.screen.hidden = true;
  }
  toggle() {
    if (this.isOpen) {
      this.close();
    } else {
      this.open();
    }
  }

  private travelTo({ clientX, clientY }: MouseEvent) {
    const { left, top } = this.canvas.getBoundingClientRect();
    let x = ((clientX - left) / this.scale + VIEW.x0) * UNITS_PER_KM;
    let z = ((clientY - top) / this.scale + VIEW.z0) * UNITS_PER_KM;
    const reach = (16 / this.scale) * UNITS_PER_KM;
    const city = CITIES.find((c) => Math.hypot(c.x - x, c.z - z) < reach);
    if (city) {
      // start outside the city, on the way in
      const { yaw } = this.state;
      x = city.x - Math.cos(yaw) * (city.r + 90);
      z = city.z + Math.sin(yaw) * (city.r + 90);
    }
    this.travel(
      clamp(x, WORLD_EDGE.x0 + EDGE, WORLD_EDGE.x1 - EDGE),
      clamp(z, WORLD_EDGE.z0 + EDGE, WORLD_EDGE.z1 - EDGE),
    );
    this.close();
  }

  private draw() {
    const { state, surroundings } = this;
    const { ctx, width } = prepareMapCanvas(this.canvas);
    const scale = (this.scale = width / VIEW.width);
    const toX: ToPixel = (x) => (x / UNITS_PER_KM - VIEW.x0) * scale;
    const toY: ToPixel = (z) => (z / UNITS_PER_KM - VIEW.z0) * scale;

    drawPaperMap(ctx, toX(0), toY(0), scale);
    const small = width < 330;
    for (const city of CITIES) {
      const x = toX(city.x);
      const y = toY(city.z);
      drawCityDot(ctx, x, y, city.r > 90 ? 8 : 5, 1.5);
      if (!small || city.r >= 95 || city.mark) {
        const onTheRight = x > width * 0.72;
        const labelX = x + (onTheRight ? -8 : 8);
        drawLabel(ctx, city.name, labelX, y + 5, small ? 15 : 18, onTheRight ? 'right' : 'left');
      }
    }
    for (const obstacle of surroundings.course.plan) {
      drawObstacle(ctx, obstacle, toX, toY, scale);
    }
    surroundings.drawOnMap(ctx, toX, toY, scale, true);
    for (const { p } of surroundings.hazards.storms.storms) {
      drawThundercloud(ctx, toX(p.x), toY(p.z), 9);
    }
    for (const chimney of state.chimneys) {
      if (chimney.done) {
        drawTick(ctx, toX(chimney.x), toY(chimney.z));
      } else {
        drawPresent(ctx, toX(chimney.x), toY(chimney.z), 14);
      }
    }
    drawArrow(ctx, toX(state.pos.x), toY(state.pos.z), 12, state.yaw);
  }
}
