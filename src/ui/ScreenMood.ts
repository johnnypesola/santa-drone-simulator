import { byId } from '../core/dom';
import { reducedMotion } from '../core/motion';
import type { GameState } from '../game/GameState';

/** Film grain, dark corners, and red that creeps in from the edges with every heartbeat. */
export class ScreenMood {
  private readonly film = byId('film');
  private readonly blood = byId('blood');
  private grainLeft = 0;

  constructor(private readonly state: GameState) {
    const canvas = byId<HTMLCanvasElement>('grain');
    const ctx = canvas.getContext('2d')!;
    const noise = ctx.createImageData(160, 160);
    for (let i = 0; i < noise.data.length; i += 4) {
      noise.data.fill(Math.random() * 255, i, i + 3);
      noise.data[i + 3] = 255;
    }
    ctx.putImageData(noise, 0, 0);
    document.body.style.setProperty('--grain', `url(${canvas.toDataURL()})`);
  }

  tick(dt: number) {
    const calm = reducedMotion.matches;
    if (!calm && (this.grainLeft -= dt) < 0) {
      this.grainLeft = 0.07;
      const x = (Math.random() * 320) | 0;
      const y = (Math.random() * 320) | 0;
      this.film.style.backgroundPosition = `${x}px ${y}px`;
    }
    const { flying, worst, heartbeat } = this.state;
    const pulse = calm ? 1 : 0.75 + 0.35 * Math.max(0, heartbeat);
    const red = flying && worst > 0.5 ? (worst - 0.4) * pulse : 0;
    this.blood.style.opacity = Math.min(0.9, red).toFixed(2);
  }
}
