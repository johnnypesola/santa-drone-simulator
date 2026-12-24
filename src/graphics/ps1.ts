import * as THREE from 'three';

export const DOUBLE_SIDE = THREE.DoubleSide;

export const screenResolution = { value: new THREE.Vector2(400, 270) };

/** Gives a material the look of a nineties console: vertices that wobble on a grid, and few, dithered colours. */
export const applyPs1Look = <T extends THREE.Material>(material: T, snapVertices = 1) => {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uRes = screenResolution;
    shader.vertexShader =
      'uniform vec2 uRes;\n' +
      shader.vertexShader.replace(
        '#include <fog_vertex>',
        (snapVertices
          ? 'vec4 sn=gl_Position; if(sn.w>.1) sn.xy=floor(sn.xy/sn.w*uRes*.45+.5)/(uRes*.45)*sn.w; gl_Position=sn;\n'
          : '') + '#include <fog_vertex>',
      );
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <dithering_fragment>',
      'ivec2 q=ivec2(gl_FragCoord.xy)&3; int b[16]=int[16](0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5); float d=(float(b[q.y*4+q.x])+.5)/16.; gl_FragColor.rgb=floor(gl_FragColor.rgb*20.+d)/20.;',
    );
  };
  material.customProgramCacheKey = () => 'ps1' + snapVertices;
  return material;
};

export const matteMaterial = applyPs1Look(
  new THREE.MeshLambertMaterial({ vertexColors: true, side: DOUBLE_SIDE }),
);

export const glowingMaterial = applyPs1Look(
  new THREE.MeshBasicMaterial({ vertexColors: true, side: DOUBLE_SIDE }),
);
