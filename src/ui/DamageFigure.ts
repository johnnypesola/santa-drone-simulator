import { byId } from '../core/dom';
import { DAMAGE_ZONES, buildWireframe } from '../models/wireframe';
import type { GameState } from '../game/GameState';

const WIREFRAME = buildWireframe();
const HEALTHY = [120, 150, 132];
const BROKEN = [200, 24, 12];
/** Drawn at half size, for the coarse look. */
const RESOLUTION = 0.5;
/** How far the camera looks down on the figure. */
const TILT = 0.42;

/** The height of one heartbeat on the trace, for a phase from 0 to 1. */
function heartTrace(phase: number) {
  if (phase < 0.06) {
    return -phase * 60;
  }
  if (phase < 0.12) {
    return (phase - 0.06) * 260 - 3.6;
  }
  if (phase < 0.2) {
    return 12 - (phase - 0.12) * 150;
  }
  if (phase > 0.4 && phase < 0.52) {
    return -Math.sin(((phase - 0.4) / 0.12) * Math.PI) * 3;
  }
  return 0;
}

function describe(worst: number): [text: string, color: string] {
  if (worst > 0.7) {
    return ['Danger', '#c8281a'];
  }
  return worst > 0.3 ? ['Caution', '#c08a2c'] : ['Fine', '#6f9a72'];
}

/** The turning wireframe in the corner: the redder a part is, the worse it is damaged. */
export class DamageFigure {
  private readonly canvas = byId<HTMLCanvasElement>('wire');
  private readonly label = byId('state');

  constructor(private readonly state: GameState) {}

  draw(dt: number) {
    const { canvas, label } = this;
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    if (!width) {
      return;
    }
    if (canvas.width !== Math.round(width * RESOLUTION)) {
      canvas.width = Math.round(width * RESOLUTION);
      canvas.height = Math.round(height * RESOLUTION);
    }
    const ctx = canvas.getContext('2d')!;
    ctx.setTransform(RESOLUTION, 0, 0, RESOLUTION, 0, 0);
    ctx.clearRect(0, 0, width, height);
    ctx.lineWidth = 1.7;
    ctx.lineJoin = 'round';

    const [text, color] = describe(this.state.worst);
    if (label.textContent !== text) {
      label.textContent = text;
    }
    label.style.color = color;
    ctx.strokeStyle = color;
    this.drawHeartbeat(ctx, width, height);
    this.drawSleigh(ctx, width, height, dt);
  }

  private drawHeartbeat(ctx: CanvasRenderingContext2D, width: number, height: number) {
    const { worst, time, mode } = this.state;
    const rate = 1.1 + worst * 2.4;
    const strength = mode === 'falling' ? 0 : 1 - worst * 0.35;
    ctx.beginPath();
    for (let i = 0; i <= 60; i++) {
      const along = i / 60;
      const phase = (((along * 3.2 - time * rate * 0.5) % 1) + 1) % 1;
      ctx.lineTo(width * 0.36 + along * width * 0.6, height * 0.15 + heartTrace(phase) * strength * -1.7);
    }
    ctx.stroke();
  }

  private drawSleigh(ctx: CanvasRenderingContext2D, width: number, height: number, dt: number) {
    const { damage, flash, time } = this.state;
    const turn = -0.42 + Math.sin(time * 0.5) * 0.2;
    const cosTurn = Math.cos(turn);
    const sinTurn = Math.sin(turn);
    const cosTilt = Math.cos(TILT);
    const sinTilt = Math.sin(TILT);
    const scale = Math.min(width / 9.9, height / 5.2);
    for (const [zone] of DAMAGE_ZONES) {
      const harm = damage[zone];
      flash[zone] = Math.max(0, flash[zone] - dt);
      if (flash[zone] > 0) {
        ctx.strokeStyle = '#fff';
      } else {
        const rgb = HEALTHY.map((from, i) =>
          Math.round(from + (BROKEN[i] - from) * Math.min(1, harm * 1.15)),
        );
        const blinkedOff = harm >= 1 && Math.sin(time * 9) < 0;
        ctx.strokeStyle = `rgba(${rgb},${blinkedOff ? 0.3 : 0.62 + harm * 0.38})`;
      }
      ctx.beginPath();
      const points = WIREFRAME[zone];
      for (let i = 0; i < points.length; i += 3) {
        const x = points[i] - 3.15;
        const y = points[i + 1] - 1.15;
        const z = points[i + 2];
        const across = x * cosTurn + z * sinTurn;
        const deep = -x * sinTurn + z * cosTurn;
        const px = width / 2 + across * scale;
        const py = height / 2 + height * 0.1 - (y * cosTilt - deep * sinTilt) * scale;
        // two points for each line
        if (i % 6) {
          ctx.lineTo(px, py);
        } else {
          ctx.moveTo(px, py);
        }
      }
      ctx.stroke();
    }
  }
}
