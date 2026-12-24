// Procedural surface textures drawn on a canvas at load (no image request, nothing to download). Blocks carry metre
// UVs (Blocks.worldUv), so `repeat` is 1 / the tile's size in metres. jsdom has no 2D context: every function still
// returns a usable texture there.

import * as THREE from 'three';

function canvas(size: number): [HTMLCanvasElement, CanvasRenderingContext2D | null] {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  return [c, c.getContext('2d')];
}

function finish(c: HTMLCanvasElement, metres: number, srgb = true): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(1 / metres, 1 / metres);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

function rng(seed: number): () => number {
  let s = seed >>> 0 || 1;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

/** Bone marble with soft grey-gold veins and 1 m tile joints; tiles seamlessly every `metres`. */
export function marbleTexture(base = '#e4ddcf', metres = 2, seed = 7, joints = true): THREE.CanvasTexture {
  const S = 512;
  const [c, x] = canvas(S);
  if (!x) return finish(c, metres);
  const r = rng(seed);
  x.fillStyle = base; x.fillRect(0, 0, S, S);
  // Cloudy mottling: big soft blobs a shade either side of the base.
  for (let i = 0; i < 70; i++) {
    const px = r() * S, py = r() * S, rad = 30 + r() * 110, light = r() < 0.5;
    for (const [ox, oy] of [[0, 0], [S, 0], [-S, 0], [0, S], [0, -S]] as Array<[number, number]>) {
      const g = x.createRadialGradient(px + ox, py + oy, 0, px + ox, py + oy, rad);
      g.addColorStop(0, light ? 'rgba(255,252,244,0.10)' : 'rgba(150,140,125,0.08)'); g.addColorStop(1, 'rgba(0,0,0,0)');
      x.fillStyle = g; x.fillRect(px + ox - rad, py + oy - rad, rad * 2, rad * 2);
    }
  }
  // Veins: wandering lines drawn 9 times (wrapped) so the tile repeats without a seam.
  const vein = (w: number, alpha: number, col: string) => {
    let px = r() * S, py = r() * S, a = r() * Math.PI * 2;
    const pts: Array<[number, number]> = [[px, py]];
    for (let k = 0; k < 90; k++) { a += (r() - 0.5) * 0.6; px += Math.cos(a) * 7; py += Math.sin(a) * 7; pts.push([px, py]); }
    x.strokeStyle = col; x.globalAlpha = alpha; x.lineWidth = w; x.lineJoin = 'round';
    for (let ox = -1; ox <= 1; ox++) for (let oy = -1; oy <= 1; oy++) {
      x.beginPath(); pts.forEach(([u, v], j) => (j ? x.lineTo(u + ox * S, v + oy * S) : x.moveTo(u + ox * S, v + oy * S))); x.stroke();
    }
    x.globalAlpha = 1;
  };
  x.filter = 'blur(2px)';
  for (let i = 0; i < 7; i++) vein(3 + r() * 4, 0.16, '#8f8676');
  x.filter = 'none';
  for (let i = 0; i < 9; i++) vein(0.8 + r() * 1.2, 0.45, '#7d7362');
  for (let i = 0; i < 3; i++) vein(1.2, 0.35, '#b89548');   // a thread of gold
  if (joints) {
    x.strokeStyle = 'rgba(60,52,40,0.55)'; x.lineWidth = 2;
    const step = S / metres;
    for (let t = 0; t <= S; t += step) { x.beginPath(); x.moveTo(t, 0); x.lineTo(t, S); x.stroke(); x.beginPath(); x.moveTo(0, t); x.lineTo(S, t); x.stroke(); }
  }
  return finish(c, metres);
}

/** A night city seen through tall windows: towers in silhouette, lit windows, a horizon glow and rain streaks.
 *  `metres` wide by `tall` metres high; map the pane's bottom at `bottomY`. Used as an emissive map. */
export function nightCityTexture(metres = 8, tall = 6, bottomY = 0, seed = 11): THREE.CanvasTexture {
  const W = 1024, H = 768;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d');
  const t = new THREE.CanvasTexture(c);
  t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.ClampToEdgeWrapping;
  t.repeat.set(1 / metres, 1 / tall); t.offset.set(0, -bottomY / tall);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  if (!x) return t;
  const r = rng(seed);
  const sky = x.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#04060d'); sky.addColorStop(0.55, '#0b1430'); sky.addColorStop(0.85, '#283a6a'); sky.addColorStop(1, '#3a3350');
  x.fillStyle = sky; x.fillRect(0, 0, W, H);
  // Three depths of towers, nearer ones taller and darker, all wrapped horizontally.
  for (const [count, minH, maxH, col, lit] of [[34, 0.12, 0.3, '#121a33', 0.25], [22, 0.2, 0.48, '#0b1024', 0.4], [12, 0.3, 0.7, '#060914', 0.55]] as const) {
    for (let i = 0; i < count; i++) {
      const bw = 24 + r() * 60, bx = r() * W, bh = H * (minH + r() * (maxH - minH)), by = H - bh;
      for (const ox of [0, -W, W]) {
        x.fillStyle = col; x.fillRect(bx + ox, by, bw, bh);
        for (let wy = by + 8; wy < H - 6; wy += 9) for (let wx = bx + 4; wx < bx + bw - 4; wx += 7) {
          if (r() > lit) continue;
          const warm = r() < 0.55;
          x.fillStyle = warm ? `rgba(255,${180 + (r() * 50) | 0},110,${0.55 + r() * 0.4})` : `rgba(150,${200 + (r() * 40) | 0},255,${0.45 + r() * 0.4})`;
          x.fillRect(wx + ox, wy, 3, 4);
        }
      }
    }
  }
  // The Glass District's beacons and a low haze of city light.
  for (let i = 0; i < 9; i++) { x.fillStyle = 'rgba(255,60,90,0.9)'; const bx = r() * W, by = H * (0.3 + r() * 0.4); x.fillRect(bx, by, 3, 3); }
  const haze = x.createLinearGradient(0, H * 0.7, 0, H);
  haze.addColorStop(0, 'rgba(255,170,110,0)'); haze.addColorStop(1, 'rgba(255,170,110,0.22)');
  x.fillStyle = haze; x.fillRect(0, H * 0.7, W, H * 0.3);
  // Rain on the glass.
  x.strokeStyle = 'rgba(190,210,255,0.14)'; x.lineWidth = 1;
  for (let i = 0; i < 420; i++) { const rx = r() * W, ry = r() * H, len = 10 + r() * 30; x.beginPath(); x.moveTo(rx, ry); x.lineTo(rx - 2, ry + len); x.stroke(); }
  return t;
}
