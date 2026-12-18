// Facade pass (Prompt 11 FINAL): the districts' walls and skyline blocks were bare boxes, so the city read as
// brown slabs. This patches their materials with a procedural window grid computed from world position and
// world normal in the shader: one bay is 3.2 m wide and one floor 3.6 m tall; each bay hashes to dark, warm
// sodium, cool tube light or a rare red neon room. Only vertical faces get windows, so roofs and streets stay
// as they were. No textures and no extra draw calls; collision is untouched.

import * as THREE from 'three';

interface WinOpts { lit: number; intensity: number; recess: number }

const PATCHED = '__crownfallWindows';

function patch(mat: THREE.Material, o: WinOpts): void {
  const m = mat as THREE.MeshStandardMaterial & { [PATCHED]?: boolean };
  if (m[PATCHED] || !(m as THREE.MeshStandardMaterial).isMeshStandardMaterial) return;
  m[PATCHED] = true;
  const prev = m.onBeforeCompile;
  m.onBeforeCompile = (shader, renderer) => {
    prev?.call(m, shader, renderer);
    shader.uniforms.uWinLit = { value: o.lit };
    shader.uniforms.uWinI = { value: o.intensity };
    shader.uniforms.uWinRecess = { value: o.recess };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWinPos;\nvarying vec3 vWinN;')
      .replace('#include <project_vertex>', `#include <project_vertex>
  vec4 winW = vec4(transformed, 1.0);
  vec3 winN = objectNormal;
  #ifdef USE_INSTANCING
    winW = instanceMatrix * winW;
    winN = mat3(instanceMatrix) * winN;
  #endif
  vWinPos = (modelMatrix * winW).xyz;
  vWinN = normalize(mat3(modelMatrix) * winN);`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
varying vec3 vWinPos;
varying vec3 vWinN;
uniform float uWinLit;
uniform float uWinI;
uniform float uWinRecess;
float winHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }`)
      .replace('#include <map_fragment>', `#include <map_fragment>
  vec3 wN = normalize(vWinN);
  float winSide = 1.0 - smoothstep(0.25, 0.4, abs(wN.y));
  float winU = abs(wN.x) > abs(wN.z) ? vWinPos.z : vWinPos.x;
  vec2 winG = vec2(winU / 3.2, vWinPos.y / 3.6);
  vec2 winCell = floor(winG);
  vec2 winF = fract(winG);
  float winIn = step(0.18, winF.x) * step(winF.x, 0.82) * step(0.24, winF.y) * step(winF.y, 0.74) * winSide;
  // Facing axis in the hash, so the two faces of a corner differ.
  float winH = winHash(winCell + (abs(wN.x) > abs(wN.z) ? vec2(17.0, 3.0) : vec2(0.0)) + floor(vWinPos.y / 40.0));
  diffuseColor.rgb *= mix(1.0, uWinRecess, winIn);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
  float winLit = step(1.0 - uWinLit, winH);
  float winT = winHash(winCell.yx + 9.0);
  vec3 winCol = winT < 0.68 ? vec3(1.0, 0.46, 0.12) : (winT < 0.94 ? vec3(0.25, 0.62, 1.0) : vec3(1.0, 0.12, 0.3));
  float winBlind = mix(0.35, 1.0, step(0.3, fract(winH * 7.13)));
  float winGrad = mix(0.75, 1.0, winF.y);
  totalEmissiveRadiance += winIn * winLit * winCol * winBlind * winGrad * uWinI;`);
  };
  m.customProgramCacheKey = () => `win-${o.lit}-${o.intensity}-${o.recess}`;
  m.needsUpdate = true;
}

/** Patch the level's building and skyline materials with lit windows. Returns how many materials changed. */
export function dressFacades(root: THREE.Object3D): number {
  let n = 0;
  const seen = new Set<THREE.Material>();
  root.traverse(o => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const mat of mats) {
      if (seen.has(mat)) continue;
      seen.add(mat);
      const name = mesh.name;
      // Walkable building blocks: windows, fewer lit (they are close to the camera).
      if (name === 'brick' || name === 'concrete') { patch(mat, { lit: 0.26, intensity: 1.5, recess: 0.35 }); n++; continue; }
      // Distant skyline blocks (instanced, no collision): denser light, so the city glows behind the action.
      if ((mesh as THREE.InstancedMesh).isInstancedMesh && mesh.userData.noCollide) { patch(mat, { lit: 0.34, intensity: 1.7, recess: 0.45 }); n++; }
    }
  });
  return n;
}
