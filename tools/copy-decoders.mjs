#!/usr/bin/env node
// Copies three's Basis (KTX2) transcoder into public/ so KTX2Loader fetches it from the game's own origin, never a CDN
// (OpenGame's Three.js troubleshooting lists missing decoders as a top cause of hosted failures). Run after a three
// upgrade. The meshopt decoder needs no copy: three ships it as an ES module with its wasm inlined, and the game chunk
// bundles it.
import { copyFileSync, mkdirSync } from 'node:fs';
const src = 'node_modules/three/examples/jsm/libs/basis/';
const dst = 'public/assets/decoders/basis/';
mkdirSync(dst, { recursive: true });
for (const f of ['basis_transcoder.js', 'basis_transcoder.wasm']) copyFileSync(src + f, dst + f);
console.log('[decoders] basis transcoder → ' + dst);
