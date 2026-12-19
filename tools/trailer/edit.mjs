// Cut a trailer from the captured footage (Prompt 12): one command per cut, reproducible.
//   node tools/trailer/edit.mjs master|social|meshy   → marketing/trailer/<name>.mp4
// 1. Overlays (captions, cards, CTA, the editorial REDACTED bar, the Meshy job grid) are rendered by Chromium in the
//    game's typography (Cormorant / Inter, from public/fonts) as PNGs.
// 2. Each segment is cut from marketing/raw/<shot>/f%05d.jpg at 60 fps, captions overlaid with fades.
// 3. Segments are joined, the soundtrack (audio.mjs) is loudness-normalised (two-pass, -14 LUFS, TP -1.5) and muxed.
import { chromium } from 'playwright';
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync, rmSync } from 'node:fs';
import { resolve } from './timeline.mjs';
import { CTA, FPS, GRADE } from './cut.mjs';

const cutName = process.argv[2] ?? 'master';
const RAW = 'marketing/raw';
const WORK = `${RAW}/edit-${cutName}`;
const OUT = 'marketing/trailer';
rmSync(WORK, { recursive: true, force: true }); mkdirSync(WORK, { recursive: true }); mkdirSync(OUT, { recursive: true });
const ff = args => execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...args], { stdio: ['ignore', 'pipe', 'pipe'] });

const font = f => `url(data:font/woff2;base64,${readFileSync(`public/fonts/${f}`).toString('base64')}) format('woff2')`;
const CSS = `
@font-face { font-family: Cormorant; font-weight: 600; src: ${font('cormorant-garamond-latin-600-normal.woff2')}; }
@font-face { font-family: Cormorant; font-weight: 500; font-style: italic; src: ${font('cormorant-garamond-latin-500-italic.woff2')}; }
@font-face { font-family: Inter; font-weight: 500; src: ${font('inter-latin-500-normal.woff2')}; }
@font-face { font-family: Inter; font-weight: 600; src: ${font('inter-latin-600-normal.woff2')}; }
html, body { margin: 0; width: 1920px; height: 1080px; background: transparent; overflow: hidden; }
.cap { position: absolute; left: 0; right: 0; bottom: 118px; display: flex; justify-content: center; }
.cap span { font: 500 38px/1.25 Inter; letter-spacing: .14em; color: #fff; padding: 14px 30px 15px; max-width: 1500px; text-align: center;
  background: linear-gradient(90deg, rgba(6,6,10,0) 0%, rgba(6,6,10,.62) 12%, rgba(6,6,10,.62) 88%, rgba(6,6,10,0) 100%); text-shadow: 0 2px 6px rgba(0,0,0,.7); }
.card { position: absolute; inset: 0; background: radial-gradient(ellipse at 50% 55%, #17120f 0%, #070608 70%); display: flex; align-items: center; justify-content: center; }
.card h1 { font: 600 118px/1 Cormorant; letter-spacing: .1em; color: #efe6d6; margin: 0; text-shadow: 0 0 40px rgba(255,181,71,.18); }
.card .rule { position: absolute; top: 62%; width: 140px; height: 2px; background: #ffb547; opacity: .75; }
.cta { flex-direction: column; gap: 30px; }
.cta img { width: 760px; }
.cta .l1 { font: 600 44px/1 Inter; letter-spacing: .22em; color: #efe6d6; }
.cta .l2 { font: 500 30px/1 Inter; letter-spacing: .3em; color: #ffb547; }
.cta .l3 { font: 500 26px/1 Inter; letter-spacing: .08em; color: #b9b2a6; }
.grid { position: absolute; inset: 0; background: #070608; display: grid; grid-template-columns: repeat(6, 1fr); gap: 14px; padding: 70px 90px 210px; }
.grid figure { margin: 0; background: #121015; border: 1px solid #2a2530; display: flex; flex-direction: column; align-items: center; justify-content: center; overflow: hidden; }
.grid img { width: 100%; height: 150px; object-fit: contain; background: #e9e6e1; }
.grid figcaption { font: 500 15px/1.2 Inter; letter-spacing: .08em; color: #d8d2c8; padding: 8px 6px; text-transform: uppercase; text-align: center; }
.redact { position: absolute; background: #050505; display: flex; align-items: center; justify-content: center; font: 600 22px/1 Inter; letter-spacing: .3em; color: #ff3b4e; border: 2px solid #ff3b4e; box-sizing: border-box; }
`;

const browser = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', args: ['--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
async function png(html, file, transparent = true) {
  await page.setContent(`<!doctype html><html><head><style>${CSS}</style></head><body>${html}</body></html>`);
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(50);
  await page.screenshot({ path: file, omitBackground: transparent });
  return file;
}
const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');

const { segs, totalFrames, seconds, name } = resolve(cutName);
const list = [];
const captions = [];
let cardFrames = 0;

for (const [i, s] of segs.entries()) {
  const out = `${WORK}/seg${String(i).padStart(2, '0')}.mp4`;
  const N = s.frames, dur = N / FPS;
  const enc = ['-r', String(FPS), '-c:v', 'libx264', '-preset', 'medium', '-crf', '16', '-pix_fmt', 'yuv420p', '-profile:v', 'high', '-an'];
  if (s.card || s.cta) {
    cardFrames += N;
    const html = s.cta
      ? `<div class="card cta"><img src="data:image/svg+xml;base64,${readFileSync('public/brand/logo.svg').toString('base64')}"><div class="l1">${CTA.line1}</div><div class="l2">${CTA.line2}</div><div class="l3">${CTA.line3}</div></div>`
      : `<div class="card"><h1>${esc(s.card)}</h1><div class="rule"></div></div>`;
    const p = await png(html, `${WORK}/card${i}.png`, false);
    ff(['-loop', '1', '-framerate', String(FPS), '-i', p, '-frames:v', String(N), '-vf', `scale=1920:1080,zoompan=z='1+0.0004*on':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=1:s=1920x1080:fps=${FPS},fade=in:0:8,fade=out:${N - 8}:8`, ...enc, out]);
  } else if (s.title) {
    cardFrames += N;
    const src = `${RAW}/${s.title}/f00008.jpg`;
    ff(['-loop', '1', '-framerate', String(FPS), '-i', src, '-frames:v', String(N), '-vf', `scale=1920:1080,zoompan=z='1.06-0.0005*on':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=1:s=1920x1080:fps=${FPS},fade=in:0:10:color=black,fade=out:${N - 10}:10`, ...enc, out]);
  } else if (s.meshyGrid) {
    const dirs = readdirSync('assets-src/meshy').filter(d => existsSync(`assets-src/meshy/${d}/thumb.png`) && d !== 'wraith-b' && d !== 'wraith-c');
    const label = d => d.replace(/^(prop|enemy|landmark)-/, '').replace(/-a$/, '').replace(/-/g, ' ');
    const figs = dirs.map(d => `<figure><img src="data:image/png;base64,${readFileSync(`assets-src/meshy/${d}/thumb.png`).toString('base64')}"><figcaption>${esc(label(d))}</figcaption></figure>`).join('');
    const p = await png(`<div class="grid">${figs}</div>`, `${WORK}/grid${i}.png`, false);
    const zoom = `zoompan=z='1+0.0006*on':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=1:s=1920x1080:fps=${FPS},fade=in:0:6`;
    if (s.caption) {   // the caption rides over the zoom, unscaled, like every other caption
      const cp = await png(`<div class="cap"><span>${esc(s.caption)}</span></div>`, `${WORK}/cap${i}.png`);
      const a = 8, b = N - 8;
      captions.push({ text: s.caption, t0: s.t0 + a / FPS, t1: s.t0 + b / FPS, png: cp, shot: 'MESHY-GRID', segFrame: Math.round(N / 2) });
      ff(['-loop', '1', '-framerate', String(FPS), '-i', p, '-loop', '1', '-framerate', String(FPS), '-i', cp, '-filter_complex', `[0:v]${zoom}[g];[1:v]format=rgba,fade=in:${a}:10:alpha=1,fade=out:${b - 10}:10:alpha=1[c];[g][c]overlay=0:0[v]`, '-map', '[v]', '-frames:v', String(N), ...enc, out]);
    } else ff(['-loop', '1', '-framerate', String(FPS), '-i', p, '-frames:v', String(N), '-vf', zoom, ...enc, out]);
  } else {
    const shotDir = `${RAW}/${s.shot}`;
    const have = readdirSync(shotDir).filter(f => f.endsWith('.jpg')).length;
    const from = Math.min(s.from, Math.max(0, have - N));
    const inputs = ['-framerate', String(FPS), '-start_number', String(from), '-i', `${shotDir}/f%05d.jpg`];
    const grade = /^S\d/.test(s.shot) ? (GRADE.darkShots.includes(s.shot) ? GRADE.dark : GRADE.default) + ',' : '';
    let fc = `[0:v]scale=1920:1080,${grade}tpad=stop_mode=clone:stop_duration=${dur}[v0]`;
    let last = 'v0', k = 1;
    if (s.redact) {
      const t = JSON.parse(readFileSync(`${shotDir}/take.json`, 'utf8'));
      // Keep the card's title (SUBJECT 006) readable; black out who it is: the portrait letter and the two lines under
      // the title (name and summary), as one bar each.
      const parts = (t.parts ?? []).filter(q => q.tag !== 'H3');
      const portrait = parts.filter(q => q.h > 40);
      const lines = parts.filter(q => q.h <= 40);
      const union = lines.length ? [{ x: Math.min(...lines.map(q => q.x)), y: Math.min(...lines.map(q => q.y)), w: Math.max(...lines.map(q => q.x + q.w)) - Math.min(...lines.map(q => q.x)), h: Math.max(...lines.map(q => q.y + q.h)) - Math.min(...lines.map(q => q.y)) }] : [];
      const boxes = [...portrait, ...union];
      const html = boxes.map(b => `<div class="redact" style="left:${b.x - 6}px;top:${b.y - 4}px;width:${b.w + 12}px;height:${b.h + 8}px;font-size:18px;letter-spacing:.3em">${b.h > 60 ? '' : 'REDACTED'}</div>`).join('');
      const p = await png(html || `<div class="redact" style="left:${t.sixth.x}px;top:${t.sixth.y}px;width:${t.sixth.w}px;height:${t.sixth.h}px">REDACTED</div>`, `${WORK}/redact${i}.png`);
      inputs.push('-loop', '1', '-framerate', String(FPS), '-i', p);
      fc += `;[${k}:v]format=rgba[r${k}];[${last}][r${k}]overlay=0:0:enable='gte(n,18)'[v${k}]`; last = `v${k}`; k++;
    }
    if (s.zoom) {   // punch in on a small real UI panel (editorial crop; the frame is the game's own)
      const [zx, zy, zw] = s.zoom, zh = Math.round(zw * 9 / 16);
      fc += `;[${last}]crop=${zw}:${zh}:${zx}:${zy},scale=1920:1080:flags=lanczos[z${k}]`; last = `z${k}`;
    }
    if (s.caption) {
      const p = await png(`<div class="cap"><span>${esc(s.caption)}</span></div>`, `${WORK}/cap${i}.png`);
      inputs.push('-loop', '1', '-framerate', String(FPS), '-i', p);
      const a = 8, b = N - 8;
      fc += `;[${k}:v]format=rgba,fade=in:${a}:10:alpha=1,fade=out:${b - 10}:10:alpha=1[c${k}];[${last}][c${k}]overlay=0:0[v${k}]`; last = `v${k}`; k++;
      captions.push({ text: s.caption, t0: s.t0 + a / FPS, t1: s.t0 + b / FPS, png: p, shot: s.shot, segFrame: Math.round(N / 2) });
    }
    ff([...inputs, '-filter_complex', fc, '-map', `[${last}]`, '-frames:v', String(N), ...enc, out]);
  }
  list.push(`file '${out.split('/').pop()}'`);
}
await browser.close();

writeFileSync(`${WORK}/list.txt`, list.join('\n'));
ff(['-f', 'concat', '-safe', '0', '-i', `${WORK}/list.txt`, '-c', 'copy', `${WORK}/video.mp4`]);

// Loudness: two-pass loudnorm to -14 LUFS integrated, true peak -1.5 dBTP.
const wav = `${RAW}/audio-${cutName}.wav`;
let measured = null;
try {
  const err = execFileSync('bash', ['-c', `ffmpeg -hide_banner -i ${wav} -af loudnorm=I=-14:TP=-2:LRA=11:print_format=json -f null - 2>&1 | sed -n '/^{/,/^}/p'`]).toString();
  measured = JSON.parse(err);
} catch { /* fall back to one pass */ }
const ln = measured
  ? `loudnorm=I=-14:TP=-2:LRA=11:measured_I=${measured.input_i}:measured_TP=${measured.input_tp}:measured_LRA=${measured.input_lra}:measured_thresh=${measured.input_thresh}:offset=${measured.target_offset}:linear=true`
  : 'loudnorm=I=-14:TP=-2:LRA=11';
const final = `${OUT}/${name}.mp4`;
ff(['-i', `${WORK}/video.mp4`, '-i', wav, '-filter_complex', `[1:a]atrim=0:${seconds.toFixed(3)},${ln},aresample=48000,afade=t=out:st=${(seconds - 1.2).toFixed(3)}:d=1.2[a]`, '-map', '0:v', '-map', '[a]', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '256k', '-ar', '48000', '-movflags', '+faststart', '-t', seconds.toFixed(3), final]);
writeFileSync(`${WORK}/edit.json`, JSON.stringify({ cut: cutName, name, seconds, totalFrames, cardSeconds: cardFrames / FPS, cardShare: cardFrames / totalFrames, captions, segments: segs.map(s => ({ t0: +s.t0.toFixed(3), frames: s.frames, shot: s.shot ?? null, card: s.card ?? s.title ?? (s.cta ? 'CTA' : s.meshyGrid ? 'MESHY-GRID' : null), from: s.from, caption: s.caption ?? null })), loudnormPass1: measured }, null, 1));
console.log(`[edit] ${final}: ${seconds.toFixed(2)} s, cards ${(cardFrames / FPS).toFixed(2)} s (${(100 * cardFrames / totalFrames).toFixed(1)} %)`);
