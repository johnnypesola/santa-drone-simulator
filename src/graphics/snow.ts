import * as THREE from 'three';
import { speckledTexture } from './textures';
import { applyPs1Look } from './ps1';
import { MOON_DIRECTION } from './night';

export const snowTexture = speckledTexture('#c9dbe6', ['#b2c9d8', '#dcebf2', '#9fb9ca'], 64, 1700);

export const snowMaterial = applyPs1Look(
  new THREE.MeshLambertMaterial({ map: snowTexture, vertexColors: true }),
  0,
);

{
  const base = snowMaterial.onBeforeCompile;
  // moonlight glitters on anything darker than snow: ice and open sea
  snowMaterial.onBeforeCompile = (sh, renderer) => {
    base(sh, renderer);
    sh.uniforms.uMoon = { value: MOON_DIRECTION };
    sh.vertexShader =
      'varying vec3 vW;\n' +
      sh.vertexShader.replace(
        '#include <fog_vertex>',
        'vW=(modelMatrix*vec4(position,1.)).xyz;\n#include <fog_vertex>',
      );
    sh.fragmentShader =
      'varying vec3 vW; uniform vec3 uMoon;\n' +
      sh.fragmentShader.replace(
        '#include <opaque_fragment>',
        `if(vColor.r<.5){ vec3 e=normalize(vW-cameraPosition); vec2 c=floor(vW.xz*.7); float n=fract(sin(dot(c,vec2(12.98,78.23)))*43758.5); vec3 r=reflect(e,normalize(vec3((n-.5)*.22,1.,(fract(n*57.)-.5)*.22))); float s=pow(max(dot(r,uMoon),0.),46.); outgoingLight+=vec3(1.,.97,.86)*s*.8; }\n#include <opaque_fragment>`,
      );
  };
  snowMaterial.customProgramCacheKey = () => 'snow';
}
