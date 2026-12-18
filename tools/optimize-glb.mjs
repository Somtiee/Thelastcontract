#!/usr/bin/env node
// GLB optimiser for every shipped model (bible §12.1). Offline only; src/ never imports this.
//   node tools/optimize-glb.mjs in.glb out.glb
//
// Steps: dedup → prune (bones kept) → textures (resize to ≤1024, KTX2: ETC1S for colour, UASTC for normals)
//        → reorder + quantise + meshopt (EXT_meshopt_compression, KHR_mesh_quantization).
// The runtime decodes meshopt with three's bundled MeshoptDecoder and KTX2 with the Basis transcoder served from
// public/assets/decoders/basis/ (copied by tools/copy-decoders.mjs). KTX1 (ETC/PVRTC) textures fail OpenGame
// packaging, so this tool never writes them.
//
// KTX2 encoding needs the `toktx` CLI from KTX-Software on PATH. If a model has textures and toktx is missing, the
// tool stops rather than ship uncompressed textures. (Wraith has no textures: its look is vertex colour + emissive.)

import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, KHRTextureBasisu } from '@gltf-transform/extensions';
import { dedup, prune, meshopt, resample } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

function hasToktx() {
  try { execFileSync('toktx', ['--version'], { stdio: 'ignore' }); return true; } catch { return false; }
}

async function ktx2(doc) {
  const textures = doc.getRoot().listTextures();
  if (!textures.length) return 0;
  if (!hasToktx()) throw new Error(`${textures.length} texture(s) need KTX2, but toktx (KTX-Software) is not on PATH. Install it, or ship the model without textures.`);
  const dir = mkdtempSync(join(tmpdir(), 'ktx2-'));
  const mats = doc.getRoot().listMaterials();
  const normalTex = new Set(mats.map(m => m.getNormalTexture()).filter(Boolean));
  // Data textures (metal/rough, occlusion) are linear; only colour and emissive are sRGB.
  const linearTex = new Set(mats.flatMap(m => [m.getMetallicRoughnessTexture(), m.getOcclusionTexture()]).filter(Boolean));
  try {
    for (const [i, tex] of textures.entries()) {
      const ext = tex.getMimeType() === 'image/png' ? 'png' : 'jpg';
      const src = join(dir, `t${i}.${ext}`), out = join(dir, `t${i}.ktx2`);
      writeFileSync(src, tex.getImage());
      const isNormal = normalTex.has(tex);
      const args = ['--t2', '--genmipmap', '--resize', '1024x1024', '--assign_oetf', isNormal || linearTex.has(tex) ? 'linear' : 'srgb'];
      if (isNormal) args.push('--encode', 'uastc', '--uastc_quality', '2', '--zcmp', '18');
      else args.push('--encode', 'etc1s', '--clevel', '2', '--qlevel', '160');
      execFileSync('toktx', [...args, out, src]);
      tex.setImage(readFileSync(out)).setMimeType('image/ktx2');
    }
    doc.createExtension(KHRTextureBasisu).setRequired(true);
  } finally { rmSync(dir, { recursive: true, force: true }); }
  return textures.length;
}

export async function optimizeGlb(inPath, outPath) {
  await MeshoptEncoder.ready;
  await MeshoptDecoder.ready;
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({
    'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder
  });
  const doc = await io.read(inPath);
  await doc.transform(dedup(), prune({ keepLeaves: true, keepAttributes: true, keepExtras: true }), resample({ tolerance: 1e-4 }));
  const textures = await ktx2(doc);
  await doc.transform(meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
  await io.write(outPath, doc);
  return { textures };
}

// CLI
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const [inPath, outPath] = process.argv.slice(2);
  if (!inPath || !outPath) { console.error('usage: node tools/optimize-glb.mjs in.glb out.glb'); process.exit(2); }
  optimizeGlb(inPath, outPath).then(r => console.log(`[optimize-glb] ${outPath} (${r.textures} KTX2 textures)`))
    .catch(e => { console.error('[optimize-glb]', e.message); process.exit(1); });
}
