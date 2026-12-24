import * as THREE from 'three';
import { byId, bySelector } from '../core/dom';
import { clamp } from '../core/math';
import { NORTH_POLE } from '../world/cities';
import { UNITS_PER_KM } from '../world/geo';
import { groundHeight } from '../world/terrain';
import type { Threat } from '../core/types';
import type { GameState } from '../game/GameState';
import type { Viewport } from '../graphics/Viewport';

/** The sign that points to the next chimney, and the warning signs that point to what is coming. */
export class DirectionMarkers {
  private readonly sign = byId('next');
  private readonly distance = bySelector(this.sign, 'b');
  private readonly name = bySelector(this.sign, 'span');
  private readonly warnings = [...document.querySelectorAll<HTMLElement>('.warn')];
  private readonly point = new THREE.Vector3();

  constructor(
    private readonly state: GameState,
    private readonly viewport: Viewport,
  ) {}

  update(threats: () => Threat[]) {
    const { flying } = this.state;
    this.sign.hidden = !flying;
    if (flying) {
      this.showGoal();
    }
    this.showWarnings(flying ? threats() : []);
  }

  /** Where a point is on the screen, from -1 to 1. Something behind the camera is far out to one side. */
  private project(x: number, y: number, z: number) {
    const { camera, slope } = this.viewport;
    const point = this.point.set(x, y, z).applyMatrix4(camera.matrixWorldInverse);
    const depth = Math.max(1, Math.abs(point.z));
    const screenX = point.x / (depth * slope * camera.aspect);
    const behind = point.z > -1;
    return {
      x: behind ? (screenX >= 0 ? 2 : -2) : screenX,
      y: point.y / (depth * slope),
      behind,
    };
  }
  private put(element: HTMLElement, x: number, y: number) {
    element.style.left = ((x + 1) / 2) * this.viewport.width + 'px';
    element.style.top = ((1 - y) / 2) * this.viewport.height + 'px';
  }

  private showGoal() {
    const { state, viewport } = this;
    const goal = state.goal;
    const height = 'top' in goal ? goal.top + 3 : groundHeight(NORTH_POLE.x, NORTH_POLE.z) + 46;
    const { x, y, behind } = this.project(goal.x, Math.max(height, 0), goal.z);
    const edge = 1 - (viewport.width < 600 ? 200 : 270) / viewport.width;
    this.put(this.sign, clamp(x, -edge, edge), behind ? 0 : clamp(y, -0.1, 0.6));

    const km = state.distanceTo(goal) / UNITS_PER_KM;
    const text = `${km < 10 ? km.toFixed(1) : Math.round(km)} km`;
    if (Math.abs(x) <= edge) {
      this.distance.textContent = '▼ ' + text;
    } else {
      this.distance.textContent = x < 0 ? '◀ ' + text : text + ' ▶';
    }
    this.name.textContent = goal.name;
  }

  private showWarnings(threats: Threat[]) {
    this.warnings.forEach((element, i) => {
      const threat = threats.at(i);
      element.hidden = !threat;
      if (threat) {
        const { x, y, behind } = this.project(threat.p.x, threat.p.y + 5, threat.p.z);
        this.put(element, clamp(x, -0.93, 0.93), behind ? -0.2 : clamp(y, -0.3, 0.7));
        element.classList.toggle('now', threat.state === 'swoop');
      }
    });
  }
}
