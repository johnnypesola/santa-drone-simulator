import * as THREE from 'three';
import { TUNE } from '../config';
import { byId } from '../core/dom';
import { screenResolution } from './ps1';
import type { Particles } from './Particles';

/** The canvas that the world is drawn on: few pixels, scaled up to the whole window. */
export class Viewport {
  readonly canvas = byId<HTMLCanvasElement>('view');
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(60, 1, 0.5, 900);
  /** Size of the window, in CSS pixels. */
  width = 0;
  height = 0;
  private readonly renderer = new THREE.WebGLRenderer({
    canvas: this.canvas,
    antialias: false,
    powerPreference: 'high-performance',
  });

  /** Half the height of the picture, one unit in front of the camera. */
  get slope() {
    return Math.tan((this.camera.fov * Math.PI) / 360);
  }

  fit(puffs: Particles) {
    const width = innerWidth;
    const height = innerHeight;
    if (width === this.width && height === this.height) {
      return;
    }
    this.width = width;
    this.height = height;
    const scale = Math.min(1, TUNE.pixels / Math.min(width, height));
    this.renderer.setPixelRatio(1);
    this.renderer.setSize(Math.round(width * scale), Math.round(height * scale), false);
    screenResolution.value.set(width * scale, height * scale);
    this.camera.aspect = width / height;
    this.camera.fov = width < height ? 78 : 60;
    this.camera.updateProjectionMatrix();
    puffs.setPixelScale((height * scale) / 2 / this.slope);
  }
  render() {
    this.renderer.render(this.scene, this.camera);
  }
}
