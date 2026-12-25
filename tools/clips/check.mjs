// Check the rendered clips without ears: picture and sound lengths agree, loudness and true peak, silent stretches,
// black frames, and a contact sheet of each clip for a look. Measures only; nobody has listened to these clips.
//   node tools/clips/check.mjs            every clip in marketing/clips
//   node tools/clips/check.mjs 05 10      only these
import { readdirSync, mkdirSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';

const DIR = 'marketing/clips', SHEETS = 'marketing/raw/clips/_sheets';
mkdirSync(SHEETS, { recursive: true });
const want = process.argv.slice(2);
const sh = (cmd) => execFileSync('bash', ['-c', cmd], { maxBuffer: 64 << 20 }).toString();

const rows = [];
for (const f of readdirSync(DIR).filter(f => f.endsWith('.mp4')).sort()) {
  const name = f.replace(/\.mp4$/, '');
  if (want.length && !want.some(w => name.startsWith(w))) continue;
  const p = `${DIR}/${f}`;
  const dur = (kind) => parseFloat(sh(`ffprobe -v error -select_streams ${kind}:0 -show_entries stream=duration -of csv=p=0 ${p}`));
  const v = dur('v'), a = dur('a');
  const lo = sh(`ffmpeg -hide_banner -nostats -i ${p} -af ebur128=peak=true -f null - 2>&1 | tail -12`);
  const I = parseFloat(/I:\s+(-?[\d.]+) LUFS/.exec(lo)?.[1]), TP = parseFloat(/Peak:\s+(-?[\d.]+) dBFS/.exec(lo)?.[1]);
  const sil = sh(`ffmpeg -hide_banner -nostats -i ${p} -af silencedetect=n=-45dB:d=1.5 -f null - 2>&1 | grep silence_duration || true`)
    .trim().split('\n').filter(Boolean).map(l => +(/silence_duration: ([\d.]+)/.exec(l)?.[1] ?? 0));
  const black = sh(`ffmpeg -hide_banner -nostats -i ${p} -vf blackdetect=d=0.5:pix_th=0.06 -an -f null - 2>&1 | grep black_duration || true`)
    .trim().split('\n').filter(Boolean).length;
  // Contact sheet: 12 frames evenly through the clip.
  const n = 12, step = v / n;
  sh(`ffmpeg -hide_banner -loglevel error -y -i ${p} -vf "fps=${(1 / step).toFixed(5)},scale=480:-1,tile=4x3:padding=4" -frames:v 1 ${SHEETS}/${name}.jpg`);
  rows.push({ clip: name, video: +v.toFixed(2), audio: +a.toFixed(2), drift: +(a - v).toFixed(3), lufs: I, truePeak: TP, silences: sil, blackSpans: black });
}
for (const r of rows) console.log(`${r.clip.padEnd(22)} ${String(r.video).padStart(6)} s  audio ${String(r.audio).padStart(6)} s  ${String(r.lufs).padStart(6)} LUFS  TP ${String(r.truePeak).padStart(5)}  silences ${r.silences.length ? r.silences.join(',') : '-'}  black ${r.blackSpans}`);
writeFileSync(`${SHEETS}/check.json`, JSON.stringify(rows, null, 1));
console.log(`sheets in ${SHEETS}/ (nobody has listened to these clips: measured only)`);
