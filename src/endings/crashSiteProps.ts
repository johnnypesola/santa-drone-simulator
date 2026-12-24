import * as THREE from 'three';
import { createCanvas } from '../graphics/textures';
import { box, matteMesh } from '../graphics/geometry';

export const policeTapeMaterial = (() => {
  const { canvas: c, ctx: g } = createCanvas(128, 16);
  g.fillStyle = '#e9edf0';
  g.fillRect(0, 0, 128, 16);
  g.fillStyle = '#1c56b0';
  g.fillRect(0, 0, 18, 16);
  g.fillRect(64, 0, 18, 16);
  g.font = 'bold 11px sans-serif';
  g.fillText('POLIISI', 20, 12);
  g.fillText('POLIS', 86, 12);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  t.magFilter = t.minFilter = THREE.NearestFilter;
  t.generateMipmaps = false;
  return new THREE.MeshLambertMaterial({ map: t, side: THREE.DoubleSide });
})();

export function createAntler() {
  const color = '#a48a62';
  return matteMesh(
    [box(1.5, 0.1, 0.1), color, [0, 0.3, 0], [0, 0, 0.35]],
    [box(0.7, 0.08, 0.08), color, [0.3, 0.7, 0], [0, 0, 1.1]],
    [box(0.6, 0.08, 0.08), color, [0.75, 0.85, 0.05], [0.3, 0, 1.4]],
    [box(0.5, 0.08, 0.08), color, [-0.2, 0.45, 0], [0, 0.4, 1.2]],
  );
}
