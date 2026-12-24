import { createCanvas } from '@napi-rs/canvas';

// The map and the textures are drawn on canvases while their modules load. Node has none, so this lends them some.
Object.assign(globalThis, { document: { createElement: () => createCanvas(1, 1) } });
