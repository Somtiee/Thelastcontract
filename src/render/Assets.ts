// The one asset loader. glTF with meshopt geometry (decoder bundled in this chunk, wasm inlined — no network) and
// KTX2 textures (Basis transcoder served from the game's own origin: public/assets/decoders/basis/). Loaded only from
// the game chunk, never before the title.

import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { KTX2Loader } from 'three/examples/jsm/loaders/KTX2Loader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

let loader: GLTFLoader | null = null;
let ktx2: KTX2Loader | null = null;
const cache = new Map<string, Promise<GLTF>>();

/** Resolve a path under public/ against the page, so the build works from any folder (Vite base './'). */
export function assetUrl(path: string): string {
  return new URL(path.replace(/^\//, ''), document.baseURI).href;
}

export function gltfLoader(renderer: THREE.WebGLRenderer): GLTFLoader {
  if (loader) return loader;
  ktx2 = new KTX2Loader().setTranscoderPath(assetUrl('assets/decoders/basis/')).detectSupport(renderer);
  loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).setKTX2Loader(ktx2);
  return loader;
}

export function loadGltf(renderer: THREE.WebGLRenderer, path: string): Promise<GLTF> {
  let p = cache.get(path);
  if (!p) {
    p = gltfLoader(renderer).loadAsync(assetUrl(path));
    cache.set(path, p);
    p.catch(() => cache.delete(path));
  }
  return p;
}

export function disposeLoaders(): void { ktx2?.dispose(); ktx2 = null; loader = null; cache.clear(); }
