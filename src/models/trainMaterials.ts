import * as THREE from 'three';
import { flatMaterial, pixelTexture, speckledTexture, texturedMaterial } from '../graphics/textures';
import { seededRandom } from '../core/random';
import { DOUBLE_SIDE, applyPs1Look } from '../graphics/ps1';

const plankTexture = (background: string, gap: string, grain: string) =>
  pixelTexture(32, (ctx) => {
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, 32, 32);
    for (let y = 0; y < 32; y += 8) {
      ctx.fillStyle = gap;
      ctx.fillRect(0, y, 32, 1);
      ctx.fillStyle = grain;
      for (let i = 0; i < 9; i++) {
        ctx.fillRect(
          (seededRandom() * 32) | 0,
          (y + 2 + seededRandom() * 5) | 0,
          (1 + seededRandom() * 5) | 0,
          1,
        );
      }
    }
  });

const hullTexture = pixelTexture(128, (ctx) => {
  ctx.fillStyle = '#a81c1c';
  ctx.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 700; i++) {
    ctx.fillStyle = ['#8a1316', '#c22a24', '#96181a'][i % 3];
    ctx.fillRect((seededRandom() * 128) | 0, (seededRandom() * 128) | 0, 2, 1);
  }
  const letterO = ['111', '101', '101', '101', '111'];
  const letterH = ['101', '101', '111', '101', '101'];
  const dash = ['000', '000', '111', '000', '000'];
  for (const flipped of [0, 1]) {
    ctx.save();
    if (flipped) {
      ctx.translate(128, 128);
      ctx.rotate(Math.PI);
    }
    ctx.fillStyle = '#e8b83a';
    ctx.fillRect(4, 5, 120, 2);
    ctx.fillRect(4, 30, 120, 2);
    [letterO, letterH, dash, letterH, letterO, letterH].forEach((glyph, i) =>
      glyph.forEach((row, y) =>
        [...row].forEach((bit, x) => {
          if (bit === '1') {
            ctx.fillStyle = '#f6ecd0';
            ctx.fillRect(29 + i * 12 + x * 3, 11 + y * 3, 3, 3);
          }
        }),
      ),
    );
    ctx.restore();
  }
});

export type TrainMaterials = typeof trainMaterials;

export const trainMaterials = {
  paint: texturedMaterial(hullTexture, { side: DOUBLE_SIDE }),
  inner: texturedMaterial(plankTexture('#5e3a22', '#3a2212', '#7a5030'), { side: DOUBLE_SIDE }),
  back: texturedMaterial(plankTexture('#8e1a1a', '#5c0e10', '#b02c26'), { side: DOUBLE_SIDE }),
  trim: flatMaterial('#e0ac34'),
  runner: texturedMaterial(plankTexture('#b98a3a', '#7d5a20', '#dcb45a')),
  seat: texturedMaterial(speckledTexture('#4a2c1c', ['#5d3a26', '#38200f'])),
  sack: texturedMaterial(speckledTexture('#8d6a3c', ['#a37f4c', '#6f5230'])),
  rope: flatMaterial('#d8c48c'),
  gift1: texturedMaterial(speckledTexture('#2c8a4c', ['#37a05c', '#1f6e3b'])),
  gift2: texturedMaterial(speckledTexture('#2f62b8', ['#4076cc', '#234c94'])),
  gift3: texturedMaterial(speckledTexture('#d9d2c0', ['#c2baa4', '#fff'])),
  rib1: flatMaterial('#e03a2c'),
  rib2: flatMaterial('#f0cc4c'),
  coat: texturedMaterial(speckledTexture('#c02020', ['#d63830', '#a01518'], 32, 400)),
  black: flatMaterial('#1c1c26'),
  gold: flatMaterial('#f0c040'),
  fur: texturedMaterial(speckledTexture('#eeeae0', ['#cfcabd', '#fff'])),
  mitt: flatMaterial('#24242e'),
  skin: texturedMaterial(speckledTexture('#e0a07a', ['#d0906a', '#eab08c'])),
  cheek: flatMaterial('#d8604a'),
  beard: texturedMaterial(speckledTexture('#f2f0ea', ['#d4d2cc', '#fff'])),
  deer: texturedMaterial(speckledTexture('#ffffff', ['#d8d0c8', '#b8b0a8', '#fff']), { vertexColors: true }),
  antler: flatMaterial('#cdb48a'),
  leather: flatMaterial('#6a1a14'),
  nose: applyPs1Look(new THREE.MeshBasicMaterial({ color: '#ff3018' })),
};

export type TrainDetail = typeof trainDetail;

/** How crude the sleigh and the reindeer are: few corners and thick limbs. */
export const trainDetail = {
  nu: 4,
  nv: 4,
  rad: 5,
  smp: 0,
  fat: 1.25,
  head: 1.2,
  deerFat: 1.05,
  deerHead: 1.15,
  deerCol: ['#8a5c3a', '#7c5030', '#d8c4a4', '#3c281c', '#b0926c'],
};
