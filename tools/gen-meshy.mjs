#!/usr/bin/env node
// Build-time Meshy generation (Meshy API v2). Never imported by src/; the game never calls Meshy at runtime.
//
//   node tools/gen-meshy.mjs --batch wraith          dry run: jobs, credit estimate, live balance (free)
//   node tools/gen-meshy.mjs --batch wraith --yes    spend: runs only jobs whose output does not exist yet
//
// Key: MESHY_API_KEY from the environment or .env.local (git-ignored). If neither has it, requests go out with no
// Authorization header, for a cloud environment whose network secret adds it on the way to api.meshy.ai
// (the script routes Node's fetch through HTTPS_PROXY for that; see below).
// The key is never printed, logged or written anywhere.
//
// Every job writes assets-src/meshy/<job>/model.glb, thumb.png and a sidecar task.json (prompt, models, options,
// task id, date, credits) and is skipped when model.glb already exists (cache everything; pay once).

import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

// Node's built-in fetch ignores HTTPS_PROXY unless NODE_USE_ENV_PROXY=1 (Node >= 22.21). In a cloud session the key
// is added by that proxy, so without this every request skips it and Meshy answers 401. Re-run once with it set.
if ((process.env.HTTPS_PROXY || process.env.https_proxy) && !process.env.NODE_USE_ENV_PROXY) {
  const r = spawnSync(process.execPath, ['--disable-warning=UNDICI-EHPA', ...process.execArgv, ...process.argv.slice(1)],
    { stdio: 'inherit', env: { ...process.env, NODE_USE_ENV_PROXY: '1' } });
  process.exit(r.status ?? 1);
}

const API = 'https://api.meshy.ai/openapi/v2';
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const OUT = path.join(ROOT, 'assets-src', 'meshy');
const BATCHES = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools', 'meshy-batches.json'), 'utf8'));

// Credits per request, from https://docs.meshy.ai/api/pricing (read 18 Dec 2026).
// Read again 24 Dec 2026: rigging 5 per request, animation 3 per action, meshy-6 textured 30.
const PRICE = { 'text-to-3d': { 'meshy-t2.5': { mesh: 5, textured: 15 }, 'meshy-6': { mesh: 20, textured: 30 } }, rigging: 5, animationPerAction: 3 };

function readKey() {
  if (process.env.MESHY_API_KEY) return process.env.MESHY_API_KEY.trim();
  const f = path.join(ROOT, '.env.local');
  if (!fs.existsSync(f)) return null;
  const m = fs.readFileSync(f, 'utf8').match(/^\s*MESHY_API_KEY\s*=\s*"?([^"\n]+)"?\s*$/m);
  return m ? m[1].trim() : null;
}
const KEY = readKey();
const headers = () => ({ 'Content-Type': 'application/json', ...(KEY ? { Authorization: `Bearer ${KEY}` } : {}) });

async function api(method, route, body) {
  for (let attempt = 0; attempt < 5; attempt++) {
    const r = await fetch(`${API}${route}`, { method, headers: headers(), body: body ? JSON.stringify(body) : undefined });
    if (r.status === 429) { await sleep(1000 * Number(r.headers.get('retry-after') || 5)); continue; }
    const text = await r.text();
    let json; try { json = JSON.parse(text); } catch { json = { message: text.slice(0, 300) }; }
    if (!r.ok) {
      if (r.status === 401) throw new Error('Meshy said 401: no valid key. Set MESHY_API_KEY in .env.local, or the api.meshy.ai network secret in the cloud environment.');
      if (r.status === 402) throw new Error(`Meshy said 402 (credits or plan): ${json.code ?? ''} ${json.message ?? ''}`);
      throw new Error(`Meshy ${method} ${route} → ${r.status} ${json.code ?? ''} ${json.message ?? ''}`);
    }
    return { json, retryAfter: Number(r.headers.get('retry-after') || 5) };
  }
  throw new Error('Meshy kept answering 429');
}
const sleep = ms => new Promise(r => setTimeout(r, ms));

function jobCost(job) {
  if (job.kind === 'text-to-3d') return PRICE['text-to-3d'][job.ai_model][job.texture_model ? 'textured' : 'mesh'];
  if (job.kind === 'rig') return PRICE.rigging;
  if (job.kind === 'animate') return PRICE.animationPerAction * job.action_ids.length;
  throw new Error(`unknown job kind ${job.kind}`);
}

async function download(url, file) {
  const r = await fetch(url);   // signed asset links: no key needed, and none is sent
  if (!r.ok) throw new Error(`download ${r.status} ${file}`);
  fs.writeFileSync(file, Buffer.from(await r.arrayBuffer()));
  return fs.statSync(file).size;
}

async function waitFor(id, first) {
  let wait = first;
  for (;;) {
    await sleep(Math.max(2, wait) * 1000);
    const { json: t, retryAfter } = await api('GET', `/tasks/${id}`);
    process.stdout.write(`\r  ${id}: ${t.status} ${t.progress ?? 0}%   `);
    if (t.status === 'SUCCEEDED') { process.stdout.write('\n'); return t; }
    if (t.status === 'FAILED' || t.status === 'CANCELED') { process.stdout.write('\n'); throw new Error(`task ${id} ${t.status}: ${t.task_error?.type ?? ''} ${t.task_error?.message ?? ''}`); }
    wait = retryAfter;
  }
}

/** The finished Meshy task id of an earlier job in assets-src/meshy/<id>/task.json (a rig or a text-to-3d). */
function taskIdOf(jobId) {
  const f = path.join(OUT, jobId, 'task.json');
  if (!fs.existsSync(f) || !fs.existsSync(path.join(OUT, jobId, 'model.glb'))) throw new Error(`job ${jobId} has not finished yet`);
  return JSON.parse(fs.readFileSync(f, 'utf8')).task_id;
}

/**
 * Rig (5 credits): a humanoid from an earlier text-to-3d job (`from`) or a local GLB (`model_file`, sent as a data
 * URI). Saves the rigged GLB as model.glb plus Meshy's walking and running clips.
 * Animate (3 credits per action): up to 10 library actions on a rig job's skeleton, saved as one GLB of clips.
 */
async function runRigOrAnimate(job, dir, glb) {
  let route, body, files;
  if (job.kind === 'rig') {
    const src = job.from ? { input_task_id: taskIdOf(job.from) }
      : { model_url: `data:model/gltf-binary;base64,${fs.readFileSync(path.join(ROOT, job.model_file)).toString('base64')}` };
    route = '/rigging';
    body = { ...src, height_meters: job.height_meters ?? 1.8, skeleton_template: job.skeleton_template ?? 'mixamo' };
    files = t => [[t.output.rigged_character_glb_url, 'model.glb'], [t.output.basic_animations?.walking_glb_url, 'walking.glb'], [t.output.basic_animations?.running_glb_url, 'running.glb']];
  } else {
    route = '/animations';
    body = { rig_task_id: taskIdOf(job.rig), action_ids: job.action_ids };
    files = t => [[t.output.animation_glb_url, 'model.glb']];
  }
  console.log(`- ${job.id}: creating ${job.kind} (${jobCost(job)} credits)`);
  const { json: created, retryAfter } = await api('POST', route, body);
  const shown = { ...body }; if (shown.model_url) shown.model_url = `data URI of ${job.model_file}`;
  const side = { job: job.id, batch: job.batch, kind: job.kind, task_id: created.id, request: shown, actions: job.actions ?? null, created: new Date().toISOString(), credits_estimate: jobCost(job), tool: 'Meshy API v2' };
  fs.writeFileSync(path.join(dir, 'task.json'), JSON.stringify(side, null, 2) + '\n');
  const t = await waitFor(created.id, retryAfter);
  let bytes = 0;
  for (const [u, name] of files(t)) if (u) bytes += await download(u, path.join(dir, name));
  Object.assign(side, { finished: new Date(t.finished_at ?? Date.now()).toISOString(), consumed_credits: t.consumed_credits ?? null, bytes });
  fs.writeFileSync(path.join(dir, 'task.json'), JSON.stringify(side, null, 2) + '\n');
  console.log(`  saved ${path.relative(ROOT, glb)} (${(bytes / 1048576).toFixed(2)} MB)`);
  return jobCost(job);
}

async function runJob(job) {
  const dir = path.join(OUT, job.id);
  const glb = path.join(dir, 'model.glb');
  if (fs.existsSync(glb)) { console.log(`- ${job.id}: cached, skipped`); return 0; }
  fs.mkdirSync(dir, { recursive: true });
  if (job.kind === 'rig' || job.kind === 'animate') return runRigOrAnimate(job, dir, glb);
  const body = {
    prompt: job.prompt, ai_model: job.ai_model, target_polycount: job.target_polycount, ...(job.pose_mode ? { pose_mode: job.pose_mode } : {}),
    texture_model: job.texture_model, texture_prompt: job.texture_prompt, enable_pbr: job.enable_pbr,
    texture_resolution: job.texture_resolution ?? '2k', target_formats: ['glb'], moderation: false
  };
  for (const k of Object.keys(body)) if (body[k] === undefined) delete body[k];
  console.log(`- ${job.id}: creating (${jobCost(job)} credits)`);
  const { json: created, retryAfter } = await api('POST', '/text-to-3d', body);
  const id = created.id ?? created.result;
  // The task id goes into the sidecar at once, so a crash mid-poll never pays twice: re-run reads it back.
  const side = { job: job.id, batch: job.batch, kind: job.kind, task_id: id, request: body, created: new Date().toISOString(), credits_estimate: jobCost(job), tool: 'Meshy API v2' };
  fs.writeFileSync(path.join(dir, 'task.json'), JSON.stringify(side, null, 2) + '\n');
  const t = await waitFor(id, retryAfter);
  const bytes = await download(t.output.model_urls.glb, glb);
  if (t.output.thumbnail_url) await download(t.output.thumbnail_url, path.join(dir, 'thumb.png'));
  Object.assign(side, { finished: new Date(t.finished_at ?? Date.now()).toISOString(), face_count: t.output.face_count ?? null, glb_bytes: bytes });
  fs.writeFileSync(path.join(dir, 'task.json'), JSON.stringify(side, null, 2) + '\n');
  console.log(`  saved ${path.relative(ROOT, glb)} (${(bytes / 1048576).toFixed(2)} MB, ${side.face_count ?? '?'} faces)`);
  return jobCost(job);
}

/** A crash after create but before download: resume from the sidecar's task id instead of creating again. */
async function resume(job) {
  const side = path.join(OUT, job.id, 'task.json');
  if (!fs.existsSync(side) || fs.existsSync(path.join(OUT, job.id, 'model.glb'))) return false;
  const s = JSON.parse(fs.readFileSync(side, 'utf8'));
  console.log(`- ${job.id}: resuming task ${s.task_id}`);
  const t = await waitFor(s.task_id, 1);
  if (job.kind === 'rig') { await download(t.output.rigged_character_glb_url, path.join(OUT, job.id, 'model.glb')); return true; }
  if (job.kind === 'animate') { await download(t.output.animation_glb_url, path.join(OUT, job.id, 'model.glb')); return true; }
  await download(t.output.model_urls.glb, path.join(OUT, job.id, 'model.glb'));
  if (t.output.thumbnail_url) await download(t.output.thumbnail_url, path.join(OUT, job.id, 'thumb.png'));
  return true;
}

async function main() {
  const args = process.argv.slice(2);
  const name = args[args.indexOf('--batch') + 1];
  const yes = args.includes('--yes');
  const batch = BATCHES.batches[name];
  if (!batch) throw new Error(`no batch "${name}"; have: ${Object.keys(BATCHES.batches).join(', ')}`);
  const jobs = batch.jobs.map(j => ({ ...BATCHES.defaults, ...j, batch: name }));
  const todo = jobs.filter(j => !fs.existsSync(path.join(OUT, j.id, 'model.glb')));
  const est = todo.reduce((a, j) => a + jobCost(j), 0);
  console.log(`batch ${name}: ${jobs.length} jobs, ${todo.length} to run, about ${est} credits (cap for this batch ${batch.cap})`);
  for (const j of todo) console.log(j.kind === 'text-to-3d' ? `  ${j.id}: ${j.ai_model} / ${j.texture_model ?? 'untextured'}, ${j.target_polycount} faces, ${j.pose_mode ?? 'no pose'}`
    : `  ${j.id}: ${j.kind}${j.action_ids ? ` ${j.action_ids.length} actions` : ''} (${jobCost(j)} credits)`);
  let bal = null;
  try { bal = (await api('GET', '/balance')).json; console.log(`balance: ${bal.balance} credits`); }
  catch (e) { console.log(`balance: unavailable (${e.message})`); }
  if (est > batch.cap) throw new Error(`estimate ${est} is over the batch cap ${batch.cap}`);
  if (!yes) { console.log('dry run: nothing was spent. Add --yes once the creator has approved this batch.'); return; }
  if (bal && bal.balance < est) throw new Error(`balance ${bal.balance} < estimate ${est}`);
  let spent = 0;
  // Four at a time: same jobs and same credits, a quarter of the wall time.
  // Stages: a rig waits for the model it rigs, an animation for its rig (job.stage, default 0).
  const failed = [];
  for (const stage of [...new Set(todo.map(j => j.stage ?? 0))].sort((a, b) => a - b)) {
    const queue = todo.filter(j => (j.stage ?? 0) === stage);
    const worker = async () => {
      for (let j = queue.shift(); j; j = queue.shift()) {
        try { if (await resume(j)) continue; spent += await runJob(j); }
        catch (e) { failed.push(j.id); console.error(`\n[meshy] ${j.id}: ${e.message}`); }
      }
    };
    await Promise.all([worker(), worker(), worker(), worker()]);
  }
  if (failed.length) console.log(`failed: ${failed.join(', ')}`);
  console.log(`done: about ${spent} credits spent in this run`);
}

main().catch(e => { console.error(`[meshy] ${e.message}`); process.exit(1); });
