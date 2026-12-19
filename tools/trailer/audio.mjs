// Render a cut's soundtrack from the game's own Score and Procedural SFX (Prompt 12):
//   node tools/trailer/audio.mjs master|social|meshy  → marketing/raw/audio-<cut>.wav (+ plan json)
import { build } from 'esbuild';
import { chromium } from 'playwright';
import { writeFileSync, mkdirSync } from 'node:fs';
import { soundPlan } from './timeline.mjs';

const cut = process.argv[2] ?? 'master';
mkdirSync('marketing/raw', { recursive: true });
const bundle = await build({ entryPoints: ['tools/trailer/audio-entry.ts'], bundle: true, format: 'iife', write: false, define: { __DEV_HOOKS__: 'false', __CAPTURE__: 'false' }, logLevel: 'error' });
const plan = soundPlan(cut);
writeFileSync(`marketing/raw/audio-${cut}.plan.json`, JSON.stringify(plan, null, 1));
const browser = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', args: ['--no-sandbox'] });
const page = await browser.newPage();
await page.setContent('<!doctype html><html><body></body></html>');
await page.addScriptTag({ content: bundle.outputFiles[0].text });
const b64 = await page.evaluate(p => window.renderTrailerAudio(p), plan);
writeFileSync(`marketing/raw/audio-${cut}.wav`, Buffer.from(b64, 'base64'));
await browser.close();
console.log(`[audio] ${cut}: ${plan.seconds.toFixed(2)} s, ${plan.sfx.length} sfx cues, modes ${plan.modes.map(m => m.mode + '@' + m.beat).join(' ')}`);
