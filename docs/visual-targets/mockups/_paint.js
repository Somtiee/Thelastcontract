// Concept-target scene painter (reference only; never shipped).
// One-point-perspective street canyons, skylines and interiors for each district, with the bible §11 recipe:
// ~60% of the frame in deep shadow, practical lights as the only saturated colour, district fog, wet ground
// reflecting the practicals, rain. paint(canvas, presetName) draws at the canvas's size.

(function () {
  function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  const rgba = (hex, a) => { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16 & 255},${n >> 8 & 255},${n & 255},${a})`; };

  const PRESETS = {
    oldveyra: { sky: ['#05060A', '#0E0D12', '#1A120E'], fog: '#2A1A12', fogA: .55, wall: ['#0B0A0C', '#120E0D', '#0E0C0C'], lights: ['#FF9A3C', '#FFB547', '#FFD9A0'], accent: '#2F8F83', ground: '#07070A', laundry: true, shrine: true, tram: true, signs: 2, seed: 11 },
    underline: { sky: ['#030204', '#0A0610', '#120A14'], fog: '#1E0C1C', fogA: .6, wall: ['#0A070C', '#0E0810', '#09060B'], lights: ['#FF3D8B', '#FFB547', '#B0123A'], accent: '#FF3D8B', ground: '#050307', water: true, signs: 7, seed: 23 },
    glass: { sky: ['#04070C', '#0A1320', '#13233A'], fog: '#1B2A3A', fogA: .5, wall: ['#0B121C', '#0E1826', '#0A0F18'], lights: ['#7FD8FF', '#EAF4FF', '#9FB8D0'], accent: '#7FD8FF', ground: '#060A10', glassTowers: true, signs: 1, seed: 37 },
    spire: { sky: ['#03040A', '#0B1020', '#151B33'], fog: '#0B1020', fogA: .5, lights: ['#D8B25A', '#F3EEE4'], accent: '#D8B25A', spire: true, seed: 41 },
    rooftopWhite: { sky: ['#0A0E16', '#1B2A3A', '#5D7890'], fog: '#9FB8D0', fogA: .3, lights: ['#EAF4FF', '#7FD8FF'], accent: '#EAF4FF', rooftop: true, seed: 53 },
    velvet: { sky: ['#050206', '#14060C', '#2A0812'], fog: '#3A0A16', fogA: .45, lights: ['#B0123A', '#FFB547', '#FF3D8B'], accent: '#B0123A', club: true, seed: 61 },
    dawn: { sky: ['#1A2030', '#6B6070', '#E8A070'], fog: '#C89070', fogA: .25, wall: ['#14121A', '#1A1620', '#121018'], lights: ['#FF9A3C', '#F3EEE4'], accent: '#FF9A3C', bridge: true, seed: 71 }
  };

  function sky(g, W, H, p, horizon) {
    const gr = g.createLinearGradient(0, 0, 0, horizon);
    gr.addColorStop(0, p.sky[0]); gr.addColorStop(.6, p.sky[1]); gr.addColorStop(1, p.sky[2]);
    g.fillStyle = gr; g.fillRect(0, 0, W, H);
  }

  function skyline(g, W, horizon, r, cols, wall, lit) {
    for (let x = -10; x < W;) {
      const bw = 30 + r() * 90, bh = 80 + r() * 260;
      g.fillStyle = wall; g.fillRect(x, horizon - bh, bw, bh + 4);
      for (let y = horizon - bh + 8; y < horizon - 6; y += 9) {
        if (r() > lit) continue;
        for (let wx = x + 4; wx < x + bw - 4; wx += 7) if (r() < .5) { g.fillStyle = rgba(cols[(r() * cols.length) | 0], .35 + r() * .4); g.fillRect(wx, y, 3, 3); }
      }
      x += bw + r() * 8;
    }
  }

  function fog(g, W, H, p, y0, y1) {
    const f = g.createLinearGradient(0, y0, 0, y1);
    f.addColorStop(0, rgba(p.fog, 0)); f.addColorStop(.5, rgba(p.fog, p.fogA)); f.addColorStop(1, rgba(p.fog, 0));
    g.fillStyle = f; g.fillRect(0, y0, W, y1 - y0);
  }

  function glow(g, x, y, rad, col, a) {
    const gr = g.createRadialGradient(x, y, 0, x, y, rad);
    gr.addColorStop(0, rgba(col, a)); gr.addColorStop(1, rgba(col, 0));
    g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }

  function cone(g, x, y, len, spread, col, a) {
    const gr = g.createLinearGradient(x, y, x, y + len);
    gr.addColorStop(0, rgba(col, a)); gr.addColorStop(1, rgba(col, 0));
    g.fillStyle = gr; g.beginPath(); g.moveTo(x - 4, y); g.lineTo(x + 4, y); g.lineTo(x + spread, y + len); g.lineTo(x - spread, y + len); g.closePath(); g.fill();
  }

  // A canyon wall on one side, receding to the vanishing point, with windows, signs and practicals.
  function wallSide(g, W, H, p, r, side, vp, lights) {
    const s = side; // -1 left, +1 right
    const near = s < 0 ? 0 : W, far = vp.x + s * W * .06;
    const segs = 7;
    for (let i = 0; i < segs; i++) {
      const t0 = i / segs, t1 = (i + 1) / segs;
      const x0 = near + (far - near) * Math.pow(t0, .55), x1 = near + (far - near) * Math.pow(t1, .55);
      const topNear = -H * .2 - r() * H * .3, k0 = Math.pow(t0, .55), k1 = Math.pow(t1, .55);
      const y0t = topNear + (vp.y - H * .32 - topNear) * k0, y1t = topNear + (vp.y - H * .32 - topNear) * k1 - r() * 40;
      const y0b = H * 1.02 + (vp.y + 8 - H * 1.02) * k0, y1b = H * 1.02 + (vp.y + 8 - H * 1.02) * k1;
      g.fillStyle = p.wall[i % p.wall.length];
      g.beginPath(); g.moveTo(x0, y0t); g.lineTo(x1, y1t); g.lineTo(x1, y1b); g.lineTo(x0, y0b); g.closePath(); g.fill();
      // seam
      g.strokeStyle = 'rgba(0,0,0,.6)'; g.lineWidth = 2; g.beginPath(); g.moveTo(x1, y1t); g.lineTo(x1, y1b); g.stroke();
      // windows on floors, in runs
      const floors = 9;
      for (let f = 1; f < floors; f++) {
        if (r() > .32) continue;
        const ft = f / floors;
        const ya = y0t + (y0b - y0t) * ft, yb = y1t + (y1b - y1t) * ft;
        const n = 3 + (r() * 3 | 0);
        const col = p.lights[(r() * p.lights.length) | 0];
        for (let k = 0; k < n; k++) {
          if (r() < .4) continue;
          const u = (k + .3) / n, u2 = (k + .7) / n;
          const xa = x0 + (x1 - x0) * u, xb = x0 + (x1 - x0) * u2;
          const yA = ya + (yb - ya) * u, yB = ya + (yb - ya) * u2;
          const hh = (y0b - y0t) / floors * .42 * (1 - k0 * .7);
          g.fillStyle = rgba(col, .55 + r() * .4);
          g.beginPath(); g.moveTo(xa, yA); g.lineTo(xb, yB); g.lineTo(xb, yB + hh); g.lineTo(xa, yA + hh); g.closePath(); g.fill();
          // windows do not cast street reflections; only practicals do
        }
      }
      // practical: a streetlamp or sign close to the camera
      if (i < 4 && r() < .7) {
        const lx = x0 + (x1 - x0) * .5, ly = y0b - (y0b - y0t) * (.28 + r() * .1);
        const col = p.lights[0];
        const sz = (1 - k0) * 1.0;
        if (p.signs && r() < Math.min(.9, p.signs / 6 + .2)) {
          const sc = p.lights[(r() * p.lights.length) | 0];
          g.fillStyle = rgba(sc, .95); g.fillRect(lx - 3 * sz, ly - 70 * sz, 7 * sz, 120 * sz);
          glow(g, lx, ly - 10 * sz, 120 * sz, sc, .35);
          lights.push([lx, ly - 10 * sz, sc, 60 * sz]);
        } else {
          glow(g, lx, ly, 90 * sz, col, .5);
          g.fillStyle = rgba('#FFFFFF', .9); g.fillRect(lx - 3 * sz, ly - 2 * sz, 6 * sz, 4 * sz);
          cone(g, lx, ly, (y0b - ly) * .9, 70 * sz, col, .12);
          lights.push([lx, ly, col, 80 * sz]);
        }
      }
    }
  }

  function reflections(g, W, H, groundY, lights, water) {
    // Wet ground: every practical drops a long vertical smear below the horizon.
    g.save(); g.filter = 'blur(10px)'; g.globalCompositeOperation = 'lighter';
    for (const [x, y, col, rad] of lights) {
      if (y > groundY) continue;
      const ry = groundY + (groundY - y) * .35;
      const len = (H - groundY) * (water ? .9 : .6);
      const gr = g.createLinearGradient(0, ry - len * .1, 0, ry + len);
      gr.addColorStop(0, rgba(col, water ? .5 : .4)); gr.addColorStop(1, rgba(col, 0));
      g.fillStyle = gr; g.fillRect(x - rad * .22, ry - len * .1, rad * .44, len);
    }
    g.restore();
  }

  function rain(g, W, H, r, n, a) {
    g.strokeStyle = `rgba(190,215,240,${a})`; g.lineWidth = 1; g.beginPath();
    for (let i = 0; i < n; i++) { const x = r() * W, y = r() * H, l = 10 + r() * 28; g.moveTo(x, y); g.lineTo(x - l * .18, y - l); }
    g.stroke();
  }

  function wraith(g, x, y, sc, rim) {
    // Wraith from behind: long charcoal coat, high collar, glowing harness line down the spine.
    g.save(); g.translate(x, y); g.scale(sc, sc);
    g.fillStyle = '#050507';
    g.beginPath();
    g.moveTo(-14, -168); g.quadraticCurveTo(-24, -170, -26, -150); // collar
    g.lineTo(-34, -120); g.lineTo(-40, -60); g.lineTo(-48, 10); g.lineTo(-30, 14); g.lineTo(-18, -8);
    g.lineTo(-14, 60); g.lineTo(-4, 62); g.lineTo(0, 0); g.lineTo(4, 62); g.lineTo(14, 60); g.lineTo(18, -8);
    g.lineTo(30, 14); g.lineTo(48, 10); g.lineTo(40, -60); g.lineTo(34, -120); g.lineTo(26, -150);
    g.quadraticCurveTo(24, -170, 14, -168); g.closePath(); g.fill();
    g.beginPath(); g.arc(0, -180, 12, 0, Math.PI * 2); g.fill(); // head
    // rim light from the district key
    g.strokeStyle = rgba(rim, .55); g.lineWidth = 1.5;
    g.beginPath(); g.moveTo(26, -150); g.lineTo(34, -120); g.lineTo(40, -60); g.lineTo(48, 10); g.stroke();
    // spine harness line
    const sp = g.createLinearGradient(0, -165, 0, -20);
    sp.addColorStop(0, 'rgba(200,235,255,.95)'); sp.addColorStop(1, 'rgba(127,216,255,.15)');
    g.strokeStyle = sp; g.lineWidth = 2.2; g.beginPath(); g.moveTo(0, -165); g.lineTo(0, -20); g.stroke();
    g.shadowColor = 'rgba(127,216,255,.8)'; g.shadowBlur = 14; g.stroke(); g.shadowBlur = 0;
    g.restore();
  }

  function figure(g, x, y, sc, col) { // a contract person or NPC silhouette, facing camera
    g.save(); g.translate(x, y); g.scale(sc, sc); g.fillStyle = '#060507';
    g.beginPath(); g.moveTo(-22, -140); g.lineTo(-30, -40); g.lineTo(-26, 60); g.lineTo(26, 60); g.lineTo(30, -40); g.lineTo(22, -140); g.closePath(); g.fill();
    g.beginPath(); g.arc(0, -156, 13, 0, Math.PI * 2); g.fill();
    g.strokeStyle = rgba(col, .5); g.lineWidth = 1.4; g.beginPath(); g.moveTo(22, -140); g.lineTo(30, -40); g.lineTo(26, 60); g.stroke();
    g.restore();
  }

  function paint(canvas, name, opts = {}) {
    const p = PRESETS[name];
    const W = canvas.width, H = canvas.height, g = canvas.getContext('2d');
    const r = rng(p.seed + (opts.seed || 0));
    const lights = [];
    const vp = { x: W * (opts.vpx || .52), y: H * (opts.vpy || .58) };

    if (p.spire) {
      sky(g, W, H, p, H);
      skyline(g, W, H * .82, r, ['#7FD8FF', '#FF9A3C', '#FF3D8B'], '#070912', .1);
      // the Spire from below: bone-white lamp tower, spiral stair lights, gold crown chamber glow
      const x = W * .5, top = H * .08, base = H * .95;
      g.fillStyle = '#0E1222';
      g.beginPath(); g.moveTo(x - 140, base); g.lineTo(x - 46, top + 160); g.lineTo(x - 26, top); g.lineTo(x + 26, top); g.lineTo(x + 46, top + 160); g.lineTo(x + 140, base); g.closePath(); g.fill();
      g.strokeStyle = rgba('#F3EEE4', .45); g.lineWidth = 1.5;
      g.beginPath(); g.moveTo(x - 26, top); g.lineTo(x - 46, top + 160); g.lineTo(x - 140, base); g.moveTo(x + 26, top); g.lineTo(x + 46, top + 160); g.lineTo(x + 140, base); g.stroke();
      for (let k = 0; k < 26; k++) { const t = k / 26, yy = top + 180 + t * (base - top - 200), w = 46 + t * 90; const xx = x + Math.sin(k * 1.3) * w * .8; g.fillStyle = rgba('#D8B25A', .7 - t * .4); g.fillRect(xx - 3, yy, 6, 3); }
      glow(g, x, top + 50, 260, '#D8B25A', .5); glow(g, x, top + 50, 60, '#F3EEE4', .9);
      g.fillStyle = '#F3EEE4'; g.fillRect(x - 10, top + 36, 20, 26);
      fog(g, W, H, p, H * .6, H);
      for (const [cx, col] of [[.18, '#7FD8FF'], [.5, '#FF3D8B'], [.82, '#FF9A3C']]) glow(g, W * cx, H * .9, W * .2, col, .12);
      rain(g, W, H, r, 700, .18);
      return;
    }

    if (p.rooftop) { // Ending A: Ministry rooftop, white light from the Spire, Wraith in uniform facing the city
      sky(g, W, H, p, H * .62);
      skyline(g, W, H * .62, r, ['#EAF4FF', '#7FD8FF'], '#1B2A3A', .22);
      glow(g, W * .72, H * .2, W * .35, '#EAF4FF', .45); g.fillStyle = '#FFFFFF'; g.fillRect(W * .72 - 3, H * .2 - 30, 6, 60);
      fog(g, W, H, p, H * .45, H * .75);
      g.fillStyle = '#0A0E14'; g.fillRect(0, H * .66, W, H);
      g.fillStyle = rgba('#EAF4FF', .5); g.fillRect(0, H * .66, W, 2);
      reflections(g, W, H, H * .66, [[W * .72, H * .2, '#EAF4FF', 160]], false);
      wraith(g, W * (opts.wx || .38), H * (opts.wy || .9), opts.ws || 2.4, '#EAF4FF');
      rain(g, W, H, r, 250, .12);
      return;
    }

    if (p.club) { // Ending B: the Velvet Lock, crimson, Lucien's chair, Wraith in shadow behind it
      g.fillStyle = '#040203'; g.fillRect(0, 0, W, H);
      for (let i = 0; i < 7; i++) { const x = W * (.1 + i * .13); glow(g, x, H * .18, 140, '#B0123A', .35); g.fillStyle = rgba('#FFB547', .9); g.fillRect(x - 2, H * .16, 4, 8); cone(g, x, H * .18, H * .7, 120, '#B0123A', .08); }
      const arch = g.createRadialGradient(W * .5, H * .45, 40, W * .5, H * .45, W * .5);
      arch.addColorStop(0, 'rgba(176,18,58,.35)'); arch.addColorStop(1, 'rgba(176,18,58,0)'); g.fillStyle = arch; g.fillRect(0, 0, W, H);
      // the chair (high back) and a raised glass
      g.fillStyle = '#0A0406'; g.fillRect(W * .44, H * .42, W * .12, H * .4); g.fillRect(W * .42, H * .72, W * .16, H * .06);
      g.strokeStyle = rgba('#B0123A', .7); g.lineWidth = 2; g.strokeRect(W * .44, H * .42, W * .12, H * .4);
      glow(g, W * .62, H * .48, 40, '#FFB547', .7); g.fillStyle = rgba('#FFB547', .9); g.fillRect(W * .62 - 3, H * .46, 6, 14);
      figure(g, W * .5, H * .56, 1.6, '#B0123A'); // Wraith's shape behind the chair, in shadow
      g.fillStyle = 'rgba(4,2,3,.55)'; g.fillRect(W * .44, H * .3, W * .12, H * .3);
      for (let i = 0; i < 40; i++) figure(g, r() * W, H * (.86 + r() * .1), .9 + r() * .4, '#FF3D8B'); // the packed room
      fog(g, W, H, p, H * .3, H * .9);
      return;
    }

    sky(g, W, H, p, vp.y);
    if (p.glassTowers) {
      skyline(g, W, vp.y, r, p.lights, '#0E1826', .25);
      for (let i = 0; i < 9; i++) { // mirrored towers rising out of frame
        const x = W * (i / 9) + r() * 40, w = 90 + r() * 120;
        const gr = g.createLinearGradient(x, 0, x + w, 0);
        gr.addColorStop(0, '#0B1420'); gr.addColorStop(.5, '#1B2A3A'); gr.addColorStop(1, '#0A111A');
        if (Math.abs(x + w / 2 - vp.x) < W * .12) continue;
        g.fillStyle = gr; g.fillRect(x, -10, w, vp.y + 20 - r() * 60);
        for (let y = 20; y < vp.y; y += 22) { g.fillStyle = rgba('#7FD8FF', r() < .25 ? .35 : .05); g.fillRect(x + 6, y, w - 12, 1); }
      }
      // sky-bridge
      g.fillStyle = '#0E1826'; g.fillRect(W * .2, vp.y - H * .3, W * .6, 26); g.fillStyle = rgba('#7FD8FF', .8); g.fillRect(W * .2, vp.y - H * .3 + 12, W * .6, 2);
      lights.push([W * .5, vp.y - H * .3, '#7FD8FF', 300]);
    } else {
      skyline(g, W, vp.y, r, p.lights, p.wall[0], .18);
    }
    fog(g, W, H, p, vp.y - H * .25, vp.y + H * .12);
    wallSide(g, W, H, p, r, -1, vp, lights);
    wallSide(g, W, H, p, r, 1, vp, lights);

    // ground / water
    const gy = vp.y + 6;
    const ground = g.createLinearGradient(0, gy, 0, H);
    ground.addColorStop(0, p.water ? '#0B0610' : '#0A0B10'); ground.addColorStop(1, p.ground);
    g.fillStyle = ground;
    g.beginPath(); g.moveTo(vp.x - W * .06, gy); g.lineTo(vp.x + W * .06, gy); g.lineTo(W * 1.05, H); g.lineTo(-W * .05, H); g.closePath(); g.fill();
    if (p.water) { // canal market: boats as dark slabs, lanterns
      for (let i = 0; i < 6; i++) { const t = .2 + i * .13, y = gy + (H - gy) * t * t * 1.4, w = 60 + t * 260; const x = vp.x + (i % 2 ? 1 : -1) * w * .6; g.fillStyle = '#030204'; g.fillRect(x - w / 2, y, w, 10 + t * 30); glow(g, x, y - 10, 40 + t * 60, '#FFB547', .5); lights.push([x, y - 10, '#FFB547', 50 + t * 60]); }
    }
    reflections(g, W, H, gy, lights, !!p.water);
    // puddle mask: break reflections with dark patches
    for (let i = 0; i < 26; i++) { const t = r(), y = gy + (H - gy) * t, w = 80 + t * 500; g.fillStyle = 'rgba(5,5,8,.5)'; g.beginPath(); g.ellipse(vp.x + (r() - .5) * W * t * 1.4, y, w, 6 + t * 20, 0, 0, Math.PI * 2); g.fill(); }

    if (p.laundry) for (let i = 0; i < 5; i++) { const t = .15 + i * .14, y = H * (.12 + i * .07); const xa = W * t * .9, xb = W - W * t * .9; g.strokeStyle = 'rgba(184,198,214,.25)'; g.lineWidth = 1; g.beginPath(); g.moveTo(xa, y); g.quadraticCurveTo(W / 2, y + 40 - t * 30, xb, y); g.stroke(); for (let k = 0; k < 9; k++) { const u = (k + .5) / 9, x = xa + (xb - xa) * u, yy = y + Math.sin(u * Math.PI) * (40 - t * 30); g.fillStyle = ['#2A2622', '#3A2F28', '#1E2826'][k % 3]; g.fillRect(x, yy, 10 - t * 6, 16 - t * 8); } }
    if (p.tram) { g.strokeStyle = 'rgba(184,198,214,.18)'; g.beginPath(); g.moveTo(0, H * .08); g.lineTo(vp.x, vp.y - H * .25); g.lineTo(W, H * .1); g.stroke(); }
    if (p.shrine) { const x = W * .23, y = H * .62; glow(g, x, y, 60, '#FF9A3C', .7); g.fillStyle = '#FFD9A0'; g.fillRect(x - 3, y - 6, 6, 9); lights.push([x, y, '#FF9A3C', 50]); }

    if (opts.wraith !== false) wraith(g, W * (opts.wx || .44), H * (opts.wy || .9), opts.ws || 1.5, p.accent);
    if (opts.npc) figure(g, W * opts.npc[0], H * opts.npc[1], opts.npc[2], p.accent);
    rain(g, W, H, r, opts.rain || 900, .2);
    // grade: crush corners to black
    const v = g.createRadialGradient(W / 2, H * .55, H * .3, W / 2, H * .55, W * .7);
    v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,.75)'); g.fillStyle = v; g.fillRect(0, 0, W, H);
  }

  window.CF = { paint, PRESETS, sky, skyline, fog, glow, cone, wraith, figure, rain, rng, rgba, reflections };
})();
