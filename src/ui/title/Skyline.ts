// Title key art, composed procedurally: three parallax layers of Veyra's skyline at night.
// Far: the Glass District's cold towers. Mid: Old Veyra and the Underline, sodium and magenta practicals.
// Near: rooftops, a water tower and the Spire's lamp at the vanishing line. Rendered once per resize; 0 image bytes.

export interface SkylineLayers { far: HTMLCanvasElement; mid: HTMLCanvasElement; near: HTMLCanvasElement; sky: HTMLCanvasElement }

function rng(seed: number): () => number {
  let s = seed >>> 0;
  return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

const W_PAD = 1.06; // layers are a little wider than the screen so parallax never shows an edge

function canvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = Math.ceil(w * W_PAD); c.height = Math.ceil(h * W_PAD);
  return [c, c.getContext('2d')!];
}

function windowGrid(g: CanvasRenderingContext2D, r: () => number, x: number, y: number, w: number, h: number,
  opts: { cell: number; lit: number; colors: string[]; alpha: number }) {
  // Lights come in runs along a floor (a lit flat, an office), not as scattered dots; most floors are dark.
  const cw = opts.cell, ch = opts.cell * 1.7;
  const col = opts.colors[Math.floor(r() * opts.colors.length)]!; // one building, mostly one light colour
  for (let wy = y + ch; wy < y + h - ch; wy += ch) {
    if (r() > opts.lit * 2.2) continue;
    let wx = x + cw * 0.8;
    while (wx < x + w - cw) {
      const run = 1 + Math.floor(r() * 4);
      const on = r() < 0.45;
      for (let k = 0; k < run && wx < x + w - cw; k++, wx += cw * 1.5) {
        if (!on) continue;
        g.globalAlpha = opts.alpha * (0.5 + r() * 0.5);
        g.fillStyle = r() < 0.85 ? col : opts.colors[Math.floor(r() * opts.colors.length)]!;
        g.fillRect(Math.round(wx), Math.round(wy), Math.max(1, Math.round(cw * 0.8)), Math.max(1, Math.round(ch * 0.42)));
      }
    }
  }
  g.globalAlpha = 1;
}

export function renderSkyline(w: number, h: number, seed = 214): SkylineLayers {
  const r = rng(seed);
  const s = h / 1080;                       // reference scale
  const horizon = h * 0.7;

  // Sky: deep night blue with a sodium glow low over Old Veyra and a cold cyan bloom over the Glass District.
  const [sky, gs] = canvas(w, h);
  const W = sky.width, H = sky.height;
  const base = gs.createLinearGradient(0, 0, 0, H);
  base.addColorStop(0, '#030305'); base.addColorStop(0.45, '#070A14'); base.addColorStop(0.72, '#101626'); base.addColorStop(1, '#05060A');
  gs.fillStyle = base; gs.fillRect(0, 0, W, H);
  const glow = (cx: number, cy: number, rad: number, col: string, a: number) => {
    const gr = gs.createRadialGradient(cx, cy, 0, cx, cy, rad);
    gr.addColorStop(0, col.replace('A', String(a))); gr.addColorStop(1, col.replace('A', '0'));
    gs.fillStyle = gr; gs.fillRect(0, 0, W, H);
  };
  glow(W * 0.24, horizon, W * 0.42, 'rgba(255,154,60,A)', 0.16);   // Old Veyra sodium
  glow(W * 0.78, horizon * 0.95, W * 0.4, 'rgba(127,216,255,A)', 0.12); // Glass District cyan
  glow(W * 0.55, horizon * 1.05, W * 0.22, 'rgba(255,61,139,A)', 0.09);  // Underline magenta under the haze
  glow(W * 0.79, horizon - 450 * s, W * 0.1, 'rgba(216,178,90,A)', 0.12);   // Spire lamp

  for (const [bx, ang, a] of [[0.9, -0.5, 0.05], [0.66, 0.32, 0.035]] as const) {
    gs.save(); gs.translate(W * bx, horizon); gs.rotate(ang);
    const beam = gs.createLinearGradient(0, 0, 0, -H);
    beam.addColorStop(0, `rgba(180,225,255,${a})`); beam.addColorStop(1, 'rgba(180,225,255,0)');
    gs.fillStyle = beam; gs.beginPath(); gs.moveTo(-3 * s, 0); gs.lineTo(3 * s, 0); gs.lineTo(70 * s, -H); gs.lineTo(-70 * s, -H); gs.closePath(); gs.fill();
    gs.restore();
  }

  // Far layer: tall, thin Glass towers, steel blue with sparse cool windows, fogged.
  const [far, gf] = canvas(w, h);
  for (let x = -20 * s; x < W; ) {
    const bw = (26 + r() * 64) * s;
    const bh = (180 + r() * 380) * s * (x > W * 0.55 ? 1.25 : 0.85);
    const top = horizon - bh;
    gf.fillStyle = r() < 0.5 ? '#0C1320' : '#0E1726';
    gf.fillRect(x, top, bw, H - top);
    if (r() < 0.35) { gf.fillRect(x + bw * 0.45, top - 40 * s, Math.max(1, 1.2 * s), 40 * s); }
    windowGrid(gf, r, x, top, bw, bh, { cell: 3 * s, lit: 0.07, colors: ['#7FD8FF', '#EAF4FF', '#9FB8D0'], alpha: 0.45 });
    if (bh > 360 * s && r() < 0.5) { gf.fillStyle = 'rgba(255,80,80,.8)'; gf.fillRect(x + bw / 2 - s, top - 2 * s, 2 * s, 2 * s); } // aviation light
    x += bw + (2 + r() * 10) * s;
  }
  const fogF = gf.createLinearGradient(0, horizon - 420 * s, 0, horizon + 40 * s);
  fogF.addColorStop(0, 'rgba(14,20,34,.15)'); fogF.addColorStop(1, 'rgba(18,25,42,.92)');
  gf.fillStyle = fogF; gf.fillRect(0, 0, W, H);

  // The Spire: a slim lamp tower at the centre-right, bone and gold, the only warm-white light high in the sky.
  const sx = W * 0.79, sTop = horizon - 470 * s;
  gf.fillStyle = '#121a2a';
  gf.beginPath();
  gf.moveTo(sx - 22 * s, horizon); gf.lineTo(sx - 9 * s, sTop + 60 * s); gf.lineTo(sx - 4 * s, sTop); gf.lineTo(sx + 4 * s, sTop);
  gf.lineTo(sx + 9 * s, sTop + 60 * s); gf.lineTo(sx + 22 * s, horizon); gf.closePath(); gf.fill();
  // rim light: the lamp's own glow catching the Spire's edges, fading down the shaft
  const rim = gf.createLinearGradient(0, sTop, 0, sTop + 380 * s);
  rim.addColorStop(0, 'rgba(243,238,228,.55)'); rim.addColorStop(1, 'rgba(216,178,90,0)');
  gf.strokeStyle = rim; gf.lineWidth = Math.max(1, 1.1 * s);
  gf.beginPath(); gf.moveTo(sx - 4 * s, sTop); gf.lineTo(sx - 9 * s, sTop + 60 * s); gf.lineTo(sx - 22 * s, horizon);
  gf.moveTo(sx + 4 * s, sTop); gf.lineTo(sx + 9 * s, sTop + 60 * s); gf.lineTo(sx + 22 * s, horizon); gf.stroke();
  gf.fillStyle = 'rgba(216,178,90,.5)';
  for (let k = 1; k < 7; k++) gf.fillRect(sx - 1.5 * s, sTop + 60 * s + k * 48 * s, 3 * s, 2 * s); // stair lights up the shaft
  const lamp = gf.createRadialGradient(sx, sTop + 22 * s, 0, sx, sTop + 22 * s, 70 * s);
  lamp.addColorStop(0, 'rgba(243,238,228,.95)'); lamp.addColorStop(0.08, 'rgba(216,178,90,.6)'); lamp.addColorStop(1, 'rgba(216,178,90,0)');
  gf.fillStyle = lamp; gf.fillRect(sx - 80 * s, sTop - 60 * s, 160 * s, 170 * s);
  gf.fillStyle = '#F3EEE4'; gf.fillRect(sx - 2 * s, sTop + 16 * s, 4 * s, 10 * s);

  // Mid layer: Old Veyra tenements (left) and the Underline's edge (right), warmer practicals, laundry lines.
  const [mid, gm] = canvas(w, h);
  const midBase = horizon + 70 * s;
  for (let x = -30 * s; x < W; ) {
    const left = x < W * 0.5;
    const bw = (60 + r() * 110) * s;
    const bh = (110 + r() * 220) * s;
    const top = midBase - bh;
    gm.fillStyle = left ? '#08090D' : '#09070C';
    gm.fillRect(x, top, bw, H - top);
    gm.fillStyle = left ? '#14100E' : '#120A14';
    gm.fillRect(x, top, bw, 3 * s);
    windowGrid(gm, r, x, top, bw, bh, {
      cell: 5 * s, lit: left ? 0.14 : 0.1,
      colors: left ? ['#FF9A3C', '#FFB547', '#FFD9A0', '#2F8F83'] : ['#FF3D8B', '#FFB547', '#B0123A', '#FF9A3C'], alpha: 0.85
    });
    if (!left && r() < 0.3) { // a neon sign: a thin vertical bar of magenta or amber
      const nx = x + bw * (0.15 + r() * 0.6), ny = top + bh * (0.15 + r() * 0.4), nh = (30 + r() * 60) * s;
      const col = r() < 0.6 ? '255,61,139' : '255,181,71';
      gm.fillStyle = `rgba(${col},.95)`; gm.fillRect(nx, ny, 3 * s, nh);
      const ng = gm.createRadialGradient(nx, ny + nh / 2, 0, nx, ny + nh / 2, 46 * s);
      ng.addColorStop(0, `rgba(${col},.32)`); ng.addColorStop(1, `rgba(${col},0)`);
      gm.fillStyle = ng; gm.fillRect(nx - 50 * s, ny - 20 * s, 100 * s, nh + 40 * s);
    }
    if (left && r() < 0.35) { // laundry line between tenements
      gm.strokeStyle = 'rgba(184,198,214,.18)'; gm.lineWidth = Math.max(1, s);
      gm.beginPath(); gm.moveTo(x + bw, top + 30 * s); gm.quadraticCurveTo(x + bw + 18 * s, top + 44 * s, x + bw + 36 * s, top + 32 * s); gm.stroke();
    }
    x += bw + (r() * 6) * s;
  }
  const fogM = gm.createLinearGradient(0, midBase - 260 * s, 0, midBase + 60 * s);
  fogM.addColorStop(0, 'rgba(10,12,20,0)'); fogM.addColorStop(1, 'rgba(10,12,20,.82)');
  gm.fillStyle = fogM; gm.fillRect(0, 0, W, H);

  // Near layer: black rooftops, a water tower, antenna, and the wet ledge highlight along the bottom.
  const [near, gn] = canvas(w, h);
  const nearBase = H * 0.86;
  gn.fillStyle = '#030305';
  gn.beginPath(); gn.moveTo(0, H);
  const roofs: [number, number, number][] = [];
  for (let x = 0; x < W; ) {
    const bw = (120 + r() * 260) * s;
    const top = nearBase - (r() * 90) * s;
    gn.lineTo(x, top); gn.lineTo(x + bw, top);
    roofs.push([x, bw, top]);
    x += bw;
  }
  gn.lineTo(W, H); gn.closePath(); gn.fill();
  // water tower on the left roof
  const tx = W * 0.12, ty = nearBase - 150 * s;
  gn.fillRect(tx, ty, 64 * s, 54 * s);
  gn.beginPath(); gn.moveTo(tx - 4 * s, ty); gn.lineTo(tx + 32 * s, ty - 24 * s); gn.lineTo(tx + 68 * s, ty); gn.closePath(); gn.fill();
  gn.fillRect(tx + 8 * s, ty + 54 * s, 3 * s, 70 * s); gn.fillRect(tx + 53 * s, ty + 54 * s, 3 * s, 70 * s);
  // antennas
  for (const ax of [0.34, 0.71, 0.88]) { gn.fillRect(W * ax, nearBase - 160 * s, Math.max(1, 1.5 * s), 120 * s); }
  // wet roof edges: short highlights that catch the district light on each side
  for (const [x, bw, top] of roofs) {
    const warm = x < W * 0.45;
    const grad = gn.createLinearGradient(x, 0, x + bw, 0);
    const c = warm ? '255,154,60' : '127,216,255';
    grad.addColorStop(0, `rgba(${c},0)`); grad.addColorStop(0.5, `rgba(${c},${0.12 + r() * 0.16})`); grad.addColorStop(1, `rgba(${c},0)`);
    gn.fillStyle = grad; gn.fillRect(x, top, bw, Math.max(1, s));
  }

  return { far, mid, near, sky };
}
