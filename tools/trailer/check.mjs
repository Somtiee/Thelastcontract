// Check a rendered cut against the Prompt 12 gates, write its stills and its shot-truth log.
//   node tools/trailer/check.mjs master|social|meshy
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, existsSync, statSync, mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

const cut = process.argv[2] ?? 'master';
const edit = JSON.parse(readFileSync(`marketing/raw/edit-${cut}/edit.json`, 'utf8'));
const file = `marketing/trailer/${edit.name}.mp4`;
const sh = (cmd, args) => execFileSync(cmd, args, { stdio: ['ignore', 'pipe', 'pipe'] }).toString();
const results = [];
const gate = (name, ok, detail) => { results.push({ name, ok, detail }); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}: ${detail}`); };

// ffprobe
const p = JSON.parse(sh('ffprobe', ['-v', 'error', '-show_streams', '-show_format', '-of', 'json', file]));
const v = p.streams.find(s => s.codec_type === 'video'), a = p.streams.find(s => s.codec_type === 'audio');
const dur = +p.format.duration, mb = statSync(file).size / 1e6;
gate('video 1920×1080 H.264 High yuv420p', v.width === 1920 && v.height === 1080 && v.codec_name === 'h264' && /High/.test(v.profile) && v.pix_fmt === 'yuv420p', `${v.width}×${v.height} ${v.codec_name} ${v.profile} ${v.pix_fmt}`);
gate('60 fps', v.r_frame_rate === '60/1', v.r_frame_rate);
gate('AAC 48 kHz', a?.codec_name === 'aac' && a?.sample_rate === '48000', `${a?.codec_name} ${a?.sample_rate} Hz ${a?.channels} ch`);
if (cut === 'master') gate('duration 55–60 s', dur >= 55 && dur <= 60, `${dur.toFixed(2)} s`);
else gate('duration 5–60 s (social 30–45 s)', dur >= 5 && dur <= 60, `${dur.toFixed(2)} s`);
gate('size ≤ 100 MB', mb <= 100, `${mb.toFixed(1)} MB`);
gate('title cards ≤ 25 % (master ≤ 14 s)', edit.cardShare <= 0.25 && (cut !== 'master' || edit.cardSeconds <= 14), `${edit.cardSeconds.toFixed(2)} s, ${(100 * edit.cardShare).toFixed(1)} %`);

// Loudness of the delivered file (EBU R128 / loudnorm measurement).
const ln = execFileSync('bash', ['-c', `ffmpeg -hide_banner -i "${file}" -vn -af loudnorm=I=-14:TP=-1:print_format=json -f null - 2>&1 | sed -n '/^{/,/^}/p'`]).toString();
const L = JSON.parse(ln);
gate('loudness −14 ± 1 LUFS', Math.abs(+L.input_i + 14) <= 1, `${L.input_i} LUFS integrated`);
gate('true peak ≤ −1 dBTP', +L.input_tp <= -1, `${L.input_tp} dBTP`);

// Captions: ≥ 1.5 s, inside 90 % title-safe, contrast ≥ 4.5:1 against what is behind them (measured on the frame).
mkdirSync(`marketing/raw/edit-${cut}/check`, { recursive: true });
const browser = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', args: ['--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
for (const [i, c] of edit.captions.entries()) {
  const len = c.t1 - c.t0;
  const frame = `marketing/raw/edit-${cut}/check/cap${i}.png`;
  sh('ffmpeg', ['-y', '-loglevel', 'error', '-ss', ((c.t0 + c.t1) / 2).toFixed(3), '-i', file, '-frames:v', '1', frame]);
  const m = await page.evaluate(async ({ capPng, framePng }) => {
    const load = src => new Promise(r => { const im = new Image(); im.onload = () => r(im); im.src = src; });
    const [cap, fr] = await Promise.all([load(capPng), load(framePng)]);
    const cv = document.createElement('canvas'); cv.width = 1920; cv.height = 1080; const g = cv.getContext('2d');
    g.drawImage(cap, 0, 0); const cd = g.getImageData(0, 0, 1920, 1080).data;
    g.drawImage(fr, 0, 0); const fd = g.getImageData(0, 0, 1920, 1080).data;
    // The text box: opaque white glyph pixels in the caption layer; the background: frame pixels around them.
    let x0 = 1920, y0 = 1080, x1 = 0, y1 = 0;
    for (let y = 0; y < 1080; y++) for (let x = 0; x < 1920; x++) { const k = (y * 1920 + x) * 4; if (cd[k + 3] > 200 && cd[k] > 230 && cd[k + 1] > 230) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } }
    const lum = (r, g2, b) => { const f = c => { c /= 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g2) + 0.0722 * f(b); };
    // Background luminance: brightest 5 % of frame pixels in the box that are not glyphs (worst case).
    const ls = [];
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const k = (y * 1920 + x) * 4; if (cd[k] < 60 || cd[k + 3] < 40) ls.push(lum(fd[k], fd[k + 1], fd[k + 2])); }   // not glyph: the delivered frame there is what sits behind the text
    ls.sort((p1, p2) => p1 - p2); const bg = ls[Math.floor(ls.length * 0.95)] ?? 0;
    return { box: [x0, y0, x1, y1], contrast: (1.05) / (bg + 0.05), glyphHeight: y1 - y0, samples: ls.length };
  }, { capPng: `data:image/png;base64,${readFileSync(c.png).toString('base64')}`, framePng: `data:image/png;base64,${readFileSync(frame).toString('base64')}` });
  const [x0, y0, x1, y1] = m.box;
  const safe = x0 >= 96 && x1 <= 1824 && y0 >= 54 && y1 <= 1026;
  gate(`caption ${i + 1} "${c.text}"`, len >= 1.5 && safe && m.contrast >= 4.5 && m.samples > 1000, `${len.toFixed(2)} s on screen; box ${x0},${y0}–${x1},${y1} (title-safe ${safe}); contrast ${m.contrast.toFixed(1)}:1 (95th-percentile background of ${m.samples} px)`);
}
await browser.close();

// Stills: six frames from the cut (master only), and the hover preview range.
if (cut === 'master') {
  const at = [3.4, 9.0, 21.5, 38.9, 42.6, 51.0];
  at.forEach((t, i) => sh('ffmpeg', ['-y', '-loglevel', 'error', '-ss', String(t), '-i', file, '-frames:v', '1', `marketing/trailer/still_${i + 1}.png`]));
  console.log('stills: marketing/trailer/still_1..6.png at', at.join(', '), 's');
}

// Shot truth: every segment, its capture and the commit it was captured from.
const rows = edit.segments.map((s, i) => {
  const end = s.t0 + s.frames / 60;
  if (!s.shot) return `| ${i + 1} | ${s.t0.toFixed(2)}–${end.toFixed(2)} | ${s.card} | — | — | ${s.card === 'T01' ? 'title screen screenshot (marketing/raw/T01)' : s.card === 'MESHY-GRID' ? 'Meshy job thumbnails (assets-src/meshy/*/thumb.png)' : 'title card (text)'} |`;
  const t = JSON.parse(readFileSync(`marketing/raw/${s.shot}/take.json`, 'utf8'));
  const what = [t.where, t.line ? `“${t.line}”` : null, t.input ?? t.note ?? null].filter(Boolean).join('; ');
  return `| ${i + 1} | ${s.t0.toFixed(2)}–${end.toFixed(2)} | ${s.shot} | marketing/raw/${s.shot}/f${String(s.from).padStart(5, '0')}.jpg + ${s.frames} f (${t.kind}${t.everyNth ? `, every ${t.everyNth}th tick` : ''}) | ${t.commit} | ${what} |`;
});
writeFileSync(`marketing/trailer/SHOT_TRUTH_${cut}.md`, `# Shot truth: ${edit.name}.mp4\n\nEvery picture is captured from the game (capture build of the commit shown, \`vite build --mode capture\`). Captures are stepped on the game's 60 Hz clock. Cards are text only.\n\n| # | Time (s) | Shot | Capture | Commit | In-game location / action |\n|---|---|---|---|---|---|\n${rows.join('\n')}\n\nGates:\n\n${results.map(r => `- ${r.ok ? 'PASS' : 'FAIL'}: ${r.name}: ${r.detail}`).join('\n')}\n\nLoudnorm measurement of the delivered file:\n\n\`\`\`json\n${ln.trim()}\n\`\`\`\n`);
console.log(`wrote marketing/trailer/SHOT_TRUTH_${cut}.md`);
process.exit(results.every(r => r.ok) ? 0 : 1);
