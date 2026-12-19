// Trailer capture (Prompt 12): every shot is rendered by the real game (capture build: dist-capture, dev hooks on),
// stepped on the game clock at 60 Hz. 3D shots read the WebGL canvas right after each draw (clean feed: no DOM);
// UI shots (subtitles, Hollow List, stamps, title) are page screenshots of the real interface.
//   node tools/trailer/capture.mjs            all shots
//   node tools/trailer/capture.mjs S01 D03    only these
// Output: marketing/raw/<shot>/f00000.jpg … plus events.json and take.json (git-ignored).
import { mkdirSync, rmSync, writeFileSync, copyFileSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { launch, open, P, cleanFeed, spline, lerp3, ease, RAW } from './lib.mjs';

const COMMIT = execSync('git rev-parse --short HEAD').toString().trim();
const want = new Set(process.argv.slice(2));
const pad = i => String(i).padStart(5, '0');

function prep(name) { const dir = `${RAW}/${name}`; rmSync(dir, { recursive: true, force: true }); mkdirSync(dir, { recursive: true }); return dir; }
function take(name, info) { writeFileSync(`${RAW}/${name}/take.json`, JSON.stringify({ shot: name, commit: COMMIT, capturedAt: new Date().toISOString(), ...info }, null, 1)); }

/** 3D shot: per frame run `each`, step one tick, draw, and read the canvas back. */
async function canvasShot(page, name, frames, each, info) {
  const dir = prep(name); await P(page, 'manual', true); await P(page, 'heard'); await P(page, 'heardSfx');
  const log = []; const t0 = Date.now();
  for (let i = 0; i < frames; i++) {
    if (each) await each(i, frames > 1 ? i / (frames - 1) : 0);
    const url = await page.evaluate(() => { const p = window.__crownfall.player; p.tick(1, { draw: true }); return document.querySelector('canvas').toDataURL('image/jpeg', 0.93); });
    writeFileSync(`${dir}/f${pad(i)}.jpg`, Buffer.from(url.slice(url.indexOf(',') + 1), 'base64'));
    const heard = [...(await P(page, 'heard')) ?? [], ...(await P(page, 'heardSfx')) ?? []]; if (heard.length) log.push({ frame: i, heard: [...new Set(heard.map(h => h.name))] });
  }
  writeFileSync(`${dir}/events.json`, JSON.stringify(log));
  take(name, { kind: 'canvas', frames, ...info });
  console.log(`[capture] ${name}: ${frames} f in ${((Date.now() - t0) / 1000).toFixed(0)} s`);
}

/** UI shot: step the game, screenshot every `k` ticks (held for k frames), so DOM subtitles and cards are in frame. */
async function pageShot(page, name, frames, each, info, k = 3) {
  const dir = prep(name); await P(page, 'manual', true);
  const t0 = Date.now();
  for (let i = 0; i < frames; i += k) {
    if (each) await each(i, i / frames);
    await P(page, 'tick', k, { draw: true });
    const f = `${dir}/f${pad(i)}.jpg`;
    await page.screenshot({ path: f, type: 'jpeg', quality: 93 });
    for (let j = 1; j < k && i + j < frames; j++) copyFileSync(f, `${dir}/f${pad(i + j)}.jpg`);
  }
  take(name, { kind: 'page', frames, everyNth: k, ...info });
  console.log(`[capture] ${name}: ${frames} f in ${((Date.now() - t0) / 1000).toFixed(0)} s`);
}

const key = (page, k, down) => down ? page.keyboard.down(k) : page.keyboard.up(k);

// ---------------------------------------------------------------- dialogue helper
async function dialogueShot(page, name, query, match, frames, info) {
  await open(page, query);
  await page.waitForFunction(() => window.__crownfall?.dialogue?.state().active, null, { timeout: 60_000 });
  for (let n = 0; n < 200; n++) {
    const s = await page.evaluate(() => window.__crownfall.dialogue.state());
    if (!s.active) throw new Error(`${name}: conversation ended before the line`);
    if (match(s)) {   // a line with choices is filmed with its choice list, as the player sees it
      await page.evaluate(() => window.__crownfall.dialogue.finishTyping());
      await pageShot(page, name, frames, null, { ...info, speaker: s.speaker, line: s.text, node: s.node, query });
      return;
    }
    await page.evaluate(() => { const d = window.__crownfall.dialogue; const s = d.state(); d.finishTyping(); if (s.choices) d.choose((s.choices.find(c => c.available && c.tone !== 'insight') ?? s.choices[0]).id); else d.advance(); });
    await P(page, 'tick', 2, { draw: false });
  }
  throw new Error(`${name}: line not found`);
}

const SAVE = (flags = {}, resolutions = {}) => JSON.stringify({
  rep: { directorate: 1, dominion: 1, public: 2 }, rel: { sera: 1, lucien: 0, ivo: 1, rusk: 0, mara: 1, nera: 0 },
  insight: 3, resolutions, testimony: [], clues: [], unlockedAbilities: ['ghost1', 'mind1', 'resonance1'], seenDialogue: [], endingsSeen: [],
  shardRevealed: false, currentContract: null, flags: { prologueComplete: true, ...flags }, version: 1, updatedAt: Date.now(), playtimeMs: 60000
});

// ---------------------------------------------------------------- shots
const SHOTS = {
  // Rain on the prologue roof: a crane from the skyline down to Wraith's shoulder.
  async S01(page) {
    await open(page, 'district=old-veyra'); await cleanFeed(page);
    await P(page, 'teleport', [0, 0, -8], 0);
    const path = [[-18, 17, -34], [-11, 9, -24], [-4.5, 4, -15.5], [-1.3, 2.05, -11.6]];
    await canvasShot(page, 'S01', 343, async (i, t) => {
      const u = ease(t);
      await P(page, 'cam', spline(path, u), lerp3([0, 1.2, -8], [0.6, 1.7, 4], u), 50);
    }, { where: 'Old Veyra, prologue roof A (spawn)', camera: 'director crane' });
  },
  // The Glass District: over the Meridian atrium towards the Night Division hangar tower.
  async S02(page) {
    await open(page, 'district=glass'); await cleanFeed(page);
    const path = [[44, 26, -44], [26, 18, -24], [10, 15, -8]];
    await canvasShot(page, 'S02', 171, async (i, t) => {
      await P(page, 'cam', spline(path, t), lerp3([0, 4, 0], [-50, 16, 0], ease(t)), 55);
    }, { where: 'Glass District, Meridian atrium and hangar tower', camera: 'director fly-over' });
  },
  // The Underline: low along the canal between the market quays.
  async S03(page) {
    await open(page, 'district=underline'); await cleanFeed(page);
    await canvasShot(page, 'S03', 171, async (i, t) => {
      const z = -40 + 30 * t, x = Math.sin(t * 2.2) * 1.2;
      await P(page, 'cam', [x, 2.6, z], [x * 0.5 - 2, 1.6, z + 14], 58);
    }, { where: 'The Underline, canal market', camera: 'director dolly over the water' });
  },
  // Gameplay: sprint and dash across the prologue roof (real input, gameplay camera, HUD on).
  async S04(page) {
    await open(page, 'district=old-veyra');
    await P(page, 'teleport', [0, 0, -10], 0); await P(page, 'setLook', 0, -0.05);
    await canvasShot(page, 'S04', 129, async (i) => {
      if (i === 0) { await key(page, 'KeyW', true); await key(page, 'ShiftLeft', true); }
      if (i === 34) await page.keyboard.press('KeyQ');
      if (i === 128) { await key(page, 'KeyW', false); await key(page, 'ShiftLeft', false); }
    }, { where: 'Old Veyra, prologue roof A', camera: 'gameplay', input: 'W+Shift held, Q dash at f34' });
  },
  // Gameplay: run off the roof edge, jump and glide down to the laundry-line roofs (C003 chase route).
  async S05(page) {
    await open(page, 'district=old-veyra');
    await P(page, 'unlock', 'ghost2');   // Glide is Ghost II; a fresh district start has not earned it yet.
    await P(page, 'teleport', [-3, 0, -4], Math.PI / 2); await P(page, 'setLook', Math.PI / 2, -0.12);
    const pos = [];
    await canvasShot(page, 'S05', 200, async (i) => {
      if (i === 0) { await key(page, 'KeyW', true); await key(page, 'ShiftLeft', true); }
      if (i === 66) await key(page, 'Space', true);
      if (i === 72) await key(page, 'Space', false);
      if (i === 84) await key(page, 'Space', true);
      if (i === 199) { await key(page, 'Space', false); await key(page, 'KeyW', false); await key(page, 'ShiftLeft', false); }
      if (i % 10 === 0) { const st = await P(page, 'state'); pos.push([i, st.gliding ? 'G' : st.mode, ...st.pos.map(n => +n.toFixed(1))]); }
    }, { where: 'Old Veyra, roof A east edge to the laundry roofs', camera: 'gameplay', input: 'sprint, jump f66, hold jump f84 (glide)' });
    console.log('  S05 path', JSON.stringify(pos));
  },
  // Combat: a Warden drone fires; Aegis parry reflects the beam back into it.
  async S06(page) {
    await open(page, 'district=old-veyra');
    await P(page, 'teleport', [0, 0, -2], 0); await P(page, 'setLook', 0, -0.02);
    await P(page, 'spawnEnemy', 'warden-drone', [1.6, 1.6, 6.5]);
    // Take 2 (review fix): from behind Wraith the drone hid behind his head. A high three-quarter angle shows beam, parry and return.
    await P(page, 'cam', [-3.4, 3.1, -6.6], [0.9, 1.3, 2.6], 50);
    let parried = -1;
    await canvasShot(page, 'S06', 172, async (i) => {
      // Parry as a player would: when the beam (18 m/s) is about to arrive, inside the 0.2 s window.
      if (parried < 0) {
        const c = await P(page, 'combat');
        const b = (c.beams ?? []).find(x => !x.reflected);
        if (b && Math.hypot(b.pos[0], b.pos[1] - 1.2, b.pos[2] + 2) < 2.6) { await P(page, 'parry'); parried = i; }
      }
    }, { where: 'Old Veyra, prologue roof A', camera: 'director, fixed high three-quarter (take 3)', note: 'parry as the beam arrives (inside the 0.2 s window)' });
    console.log('  S06 parried at frame', parried);
  },
  // Combat: three Warden frames (Meshy bodies) in a ring; the Shockwave staggers them all.
  async S07(page) {
    await open(page, 'district=old-veyra');
    await P(page, 'teleport', [0, 0, 0], 0); await P(page, 'setLook', 0.4, -0.15);
    for (const a of [0.3, 2.4, 4.4]) await P(page, 'spawnEnemy', 'warden-frame', [Math.sin(a) * 2.8, 0, Math.cos(a) * 2.8]);
    await P(page, 'giveResonance', 100);
    await canvasShot(page, 'S07', 150, async (i, t) => {
      if (i === 40) await P(page, 'shockwave');
      await P(page, 'cam', [6.5 - 2 * t, 3.4, -5.5 + 1.5 * t], [0, 1.1, 0.3], 50);
    }, { where: 'Old Veyra, prologue roof A', camera: 'director orbit', note: 'shockwave at f40' });
  },
  // Combat: strikes, then the machines' spark collapse.
  async S08(page) {
    await open(page, 'district=old-veyra');
    await P(page, 'teleport', [0, 0, 0], 0); await P(page, 'setLook', 0, -0.1);
    await P(page, 'spawnEnemy', 'warden-frame', [0.4, 0, 2.2]);
    await P(page, 'spawnEnemy', 'warden-drone', [-2.2, 1.6, 3.4]);
    await canvasShot(page, 'S08', 150, async (i, t) => {
      if (i === 8 || i === 26 || i === 44) await P(page, 'strike');
      if (i === 62) await P(page, 'hitAll');
      await P(page, 'cam', [3.6 - 1.2 * t, 2.1, -2.6 + 0.6 * t], [-0.2, 1.2, 2.2], 48);
    }, { where: 'Old Veyra, prologue roof A', camera: 'director', note: 'strikes f8/f26/f44, finishing hit f62' });
  },
  // Meshy-built street: a dolly along the Underline's west promenade past the generated props.
  async S09(page) {
    await open(page, 'district=underline'); await cleanFeed(page);
    await canvasShot(page, 'S09', 172, async (i, t) => {
      const z = -42 + 22 * t;
      await P(page, 'cam', [-12.5, 1.9, z], [-6.5, 1.0, z + 7], 55);
    }, { where: 'The Underline, west promenade (Meshy city1 props)', camera: 'director dolly' });
  },
  // The Spire: a crane up the central column towards the Crown Chamber.
  async S10(page) {
    await open(page, 'district=spire'); await cleanFeed(page);
    await canvasShot(page, 'S10', 172, async (i, t) => {
      // Take 2 (review fix): the take-1 crane went up into the Crown Chamber, where the bone-white emissive reads as
      // flat white blocks. Stay wide and low: Wraith small at the foot, the Spire a lit beacon against the skyline.
      const a = 0.35 + 0.25 * t, r = 34 - 8 * ease(t), y = 2.2 + 1.5 * t;
      await P(page, 'cam', [Math.sin(a) * r, y, Math.cos(a) * r], [0, 9 + 2 * t, 0], 42);
    }, { where: 'The Spire, from the plaza (take 2)', camera: 'director dolly, wide and low' });
  },
  // Dialogue (real subtitles): Wraith's cold open, the two offers, HOLLOW's briefing, the three subjects.
  async D00(page) { await dialogueShot(page, 'D00', 'dev=dialogue&id=prologue&entry=locker', s => /dead three years/.test(s.text ?? ''), 150, { where: 'Prologue, the locker (cold open)' }); },
  async D01(page) { await dialogueShot(page, 'D01', 'dev=dialogue&id=prologue&entry=offers', s => /This is Voss/.test(s.text ?? ''), 150, { where: 'Prologue, the offers: Mara’s transmission' }); },
  async D02(page) { await dialogueShot(page, 'D02', 'dev=dialogue&id=prologue&entry=offers', s => /^Friend\. A city/.test(s.text ?? ''), 150, { where: 'Prologue, the offers: Lucien’s card' }); },
  async D03(page) { await dialogueShot(page, 'D03', 'dev=dialogue&id=prologue&entry=list', s => /Five contracts/.test(s.text ?? ''), 172, { where: 'Prologue, HOLLOW’s briefing' }); },
  async D05(page) { await dialogueShot(page, 'D05', 'dev=dialogue&id=c002', s => /^Friend! Come in/.test(s.text ?? ''), 129, { where: 'C002, the Velvet Lock (Lucien)' }); },
  async D06(page) { await dialogueShot(page, 'D06', 'dev=dialogue&id=c004', s => /expected you three years ago/.test(s.text ?? ''), 129, { where: 'C004, Rusk’s office' }); },
  async D07(page) { await dialogueShot(page, 'D07', 'dev=dialogue&id=c003', s => /You were there/.test(s.text ?? ''), 129, { where: 'C003, Ivo’s darkroom' }); },
  // The Hollow List: five dossiers (mid-campaign save), then the sixth (after C005; redacted in the edit).
  async D04(page) {
    await page.goto(`${'http://localhost:4174'}/`);
    await page.evaluate(s => { localStorage.clear(); localStorage.setItem('crownfall.save.v1', s); }, SAVE({ lastContract: 'c003' }, { c001: 'SHELTER', c002: 'SURRENDER' }));
    await open(page, 'district=old-veyra', { dressed: false });
    await P(page, 'story', { c001: 'SHELTER', c002: 'SURRENDER' }, { lastContract: 'c003' });   // a district start begins a fresh save
    await page.keyboard.press('Tab'); await page.waitForTimeout(1200);
    await pageShot(page, 'D04', 172, null, { where: 'Hollow List (Tab), save after C002', note: 'real save state: C001 sheltered, C002 surrendered' }, 4);
  },
  async D09(page) {
    await page.goto(`${'http://localhost:4174'}/`);
    await page.evaluate(s => { localStorage.clear(); localStorage.setItem('crownfall.save.v1', s); }, SAVE({ lastContract: 'c005', subject006Revealed: true }, { c001: 'SHELTER', c002: 'SURRENDER', c003: 'SHELTER', c004: 'DELIVER', c005: 'SHELTER' }));
    await open(page, 'district=old-veyra', { dressed: false });
    await P(page, 'story', { c001: 'SHELTER', c002: 'SURRENDER', c003: 'SHELTER', c004: 'DELIVER', c005: 'SHELTER' }, { lastContract: 'c005', subject006Revealed: true });
    await page.keyboard.press('Tab'); await page.waitForTimeout(1200);
    const box = await page.evaluate(() => { const r = document.querySelector('.hl-sixth')?.getBoundingClientRect(); return r ? { x: r.x, y: r.y, w: r.width, h: r.height } : null; });
    const parts = await page.evaluate(() => [...document.querySelectorAll('.hl-sixth *')].filter(e => e.children.length === 0 && (e.textContent?.trim() || e.tagName === 'IMG' || e.tagName === 'CANVAS')).map(e => { const r = e.getBoundingClientRect(); return { tag: e.tagName, text: e.textContent?.trim().slice(0, 40), x: r.x, y: r.y, w: r.width, h: r.height }; }));
    await pageShot(page, 'D09', 172, null, { where: 'Hollow List (Tab), save after C005: the sixth dossier', sixth: box, parts }, 4);
  },
  // Resolution stamps: the real card component with the director's labels.
  async D08(page) {
    await open(page, 'district=old-veyra', { dressed: false }); await cleanFeed(page);
    for (const [id, res, n] of [['c001', 'SHELTER', 'D08a'], ['c002', 'SURRENDER', 'D08b'], ['c004', 'DELIVER', 'D08c']]) {
      // The card closes itself after 2.4 s of wall time and a 1080p screenshot costs ~2 s here, so the card is
      // filmed as one screenshot taken once the stamp has landed, held for the shot.
      await P(page, 'resolution', id, res, []); await page.waitForTimeout(650);
      const dir = prep(n);
      await page.screenshot({ path: `${dir}/f${pad(0)}.jpg`, type: 'jpeg', quality: 93 });
      for (let j = 1; j < 60; j++) copyFileSync(`${dir}/f${pad(0)}.jpg`, `${dir}/f${pad(j)}.jpg`);
      take(n, { kind: 'page-still', frames: 60, where: `Resolution card ${id} ${res}`, note: 'one screenshot, held (the card auto-closes after 2.4 s)' });
      await page.waitForTimeout(2600);
    }
  },
  // Title screen (logo, tagline): real screenshots over 3 s of wall time.
  async T01(page) {
    await page.goto('http://localhost:4174/'); await page.evaluate(() => localStorage.clear()); await page.reload();
    await page.waitForSelector('.title-tagline', { timeout: 30_000 }); await page.waitForTimeout(2500);
    const dir = prep('T01');
    for (let i = 0; i < 12; i++) { await page.screenshot({ path: `${dir}/f${pad(i)}.jpg`, type: 'jpeg', quality: 95 }); await page.waitForTimeout(250); }
    take('T01', { kind: 'title', frames: 12, where: 'Title screen' });
  }
};

const { browser, page } = await launch();
for (const [name, fn] of Object.entries(SHOTS)) {
  if (want.size && !want.has(name)) continue;
  try { await fn(page); } catch (e) { console.log(`[capture] ${name} FAILED: ${e.message.split('\n')[0]}`); }
}
await browser.close();
