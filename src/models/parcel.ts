import { box, mergeParts } from '../graphics/geometry';

export const parcelGeometry = mergeParts([
  [box(1, 0.8, 0.9), '#a67c50'],
  [box(1.03, 0.83, 0.14), '#c22a24'],
  [box(0.14, 0.83, 0.93), '#c22a24'],
]);
