// Ten gameplay clips, shortest to longest, ending on the ending (Prompt 13 follow-up). Each clip is the real game
// (capture build), played by a small bot with real keys (movement, dash, shockwave, dialogue keys) and the game's own
// strike / parry calls for the mouse buttons, rendered a frame at a time with its own sound in step (lib.mjs).
//   node tools/clips/clips.mjs                 all clips
//   node tools/clips/clips.mjs 02 08           only these
//   DRY=1 node tools/clips/clips.mjs 08        play the scene without writing frames (to check a route or a fight)
// Output: marketing/clips/<name>.mp4 (git-ignored), frames and take.json under marketing/raw/clips/<name>/.
import { launch, open, Clip, P, key, BASE } from './lib.mjs';

const want = new Set(process.argv.slice(2));
const FPS = 30;
// Fight clips play on Story difficulty (half damage taken, wider Aegis window), a setting any player can pick: the bot
// is a worse fighter than a person.
const STORY = { difficulty: 'story' };

// ------------------------------------------------------------------------------------------------ save states
const SAVE = (resolutions = {}, flags = {}, extra = {}) => JSON.stringify({
  rep: { directorate: 1, dominion: 1, public: 4 }, rel: { sera: 1, lucien: 0, ivo: 1, rusk: 0, mara: 1, nera: 1 },
  insight: 4, resolutions, testimony: ['sera_logs', 'ivo_photos', 'rusk_order'], clues: [], unlockedAbilities: ['ghost1', 'ghost2', 'mind1', 'resonance1'],
  seenDialogue: [], endingsSeen: [], shardRevealed: false, currentContract: null,
  flags: { prologueComplete: true, ...flags }, version: 1, updatedAt: Date.now(), playtimeMs: 3_600_000, ...extra
});
const AFTER_C003 = SAVE({ c001: 'SHELTER', c002: 'SURRENDER', c003: 'SHELTER' }, { lastContract: 'c003' });
const AFTER_C004 = SAVE({ c001: 'SHELTER', c002: 'SURRENDER', c003: 'SHELTER', c004: 'DELIVER' }, { lastContract: 'c004' });
const AFTER_C005 = SAVE({ c001: 'SHELTER', c002: 'SURRENDER', c003: 'SHELTER', c004: 'DELIVER', c005: 'SHELTER' }, { lastContract: 'c005', subject006Revealed: true });

// ------------------------------------------------------------------------------------------------ the bot
const yawTo = (from, to) => Math.atan2(to[0] - from[0], to[2] - from[2]);
const dist2 = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]);
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

/** Turn the camera toward a yaw like a hand on a mouse: eased, at most `max` rad a frame. */
async function turn(page, want, { rate = 0.18, max = 0.12, pitch } = {}) {
  const l = await P(page, 'look');
  const d = wrap(want - l.yaw);
  const step = Math.sign(d) * Math.min(Math.abs(d) * rate + 0.004, max, Math.abs(d));
  await P(page, 'setLook', l.yaw + step, pitch ?? l.pitch);
  return Math.abs(d);
}

/** Hold or release a set of keys, tracking what is down. */
function keys(page) {
  const down = new Set();
  return {
    async set(want) {
      for (const k of [...down]) if (!want.includes(k)) { await key(page, k, false); down.delete(k); }
      for (const k of want) if (!down.has(k)) { await key(page, k, true); down.add(k); }
    },
    async tap(k) { await page.keyboard.press(k); },
    async release() { await this.set([]); }
  };
}

/** Walk (or run) through waypoints with real keys; returns true when the last one is reached. */
function walker(page, K, points, { sprint = true, radius = 1.4, pitch = -0.08 } = {}) {
  let i = 0;
  return async () => {
    if (i >= points.length) { await K.set([]); return true; }
    const st = await P(page, 'state');
    const p = points[i];
    if (dist2(st.pos, p) < radius) { i++; return i >= points.length ? (await K.set([]), true) : false; }
    const off = await turn(page, yawTo(st.pos, p), { pitch });
    await K.set(off < 0.9 ? (sprint ? ['KeyW', 'ShiftLeft'] : ['KeyW']) : []);
    return false;
  };
}

/** Find the way up the Spire like a player: off the base or a landing by its bridge, round the outer ramp, and in by
 *  the bridge whose landing is at the marker's height. Returns false while walking, true at the marker. */
const SPIRE_EXITS = [[1.5, [[-7, 0, -7], [0.6, 0, -12.5]]], [6, [[0, 4, 10.2]]], [12, [[10.2, 10, 0]]], [18, [[0, 16, -10.2]]]];
function spireNav(page, K) {
  let exitIdx = 0;
  return async (marker, { radius = 1.4 } = {}) => {
    const st = await P(page, 'state');
    const [x, y, z] = st.pos;
    const r = Math.hypot(x, z), ang = Math.atan2(z, x);
    const dy = marker[1] - y;
    let tgt;
    if (Math.abs(dy) < 0.6) {                                   // same level: walk to it (round the column if need be)
      if (dist2(st.pos, marker) < radius) { await K.set([]); exitIdx = 0; return true; }
      tgt = marker;
    } else if (r < 10.4) {                                      // leave this level by its exit
      const ex = SPIRE_EXITS.find(([top]) => y < top)?.[1] ?? [];
      while (exitIdx < ex.length && dist2(st.pos, ex[exitIdx]) < 1.2) exitIdx++;
      tgt = ex[Math.min(exitIdx, ex.length - 1)];
    } else {                                                    // on the ramp: keep climbing, a little ahead
      exitIdx = 0;
      tgt = [Math.cos(ang + 0.3) * 12.5, 0, Math.sin(ang + 0.3) * 12.5];
    }
    await turn(page, yawTo(st.pos, tgt), { rate: 0.35, max: 0.25, pitch: -0.04 });
    await K.set(['KeyW', 'ShiftLeft']);
    return false;
  };
}

/** Fight what is in front of Wraith: face the nearest foe, Aegis a beam about to land, close in and strike, dash out
 *  of a telegraphed blow, and spend a full Resonance on a Shockwave when two or more are close. */
function fighter(page, K, { strikeEvery = 8, faction, bounds = null, stand = false } = {}) {
  let lastStrike = -99, lastParry = -99, lastDash = -99, frame = 0, seen = false;
  const held = [];
  const click = async (button) => { await page.mouse.down({ button }); held.push(button); };   // released next frame
  return async () => {
    frame++;
    for (const b of held.splice(0)) await page.mouse.up({ button: b });
    if (frame === 1) await page.mouse.move(960, 540);
    const [st, c] = await Promise.all([P(page, 'state'), P(page, 'combat')]);
    const foes = c.enemies.filter(e => e.alive && e.faction !== 'player' && (!faction || e.faction === faction));
    if (process.env.DIAG && frame % 45 === 0) console.log('    f', frame, 'me', st.pos.map(n => +n.toFixed(1)).join(','), 'int', Math.round(c.integrity), 'res', Math.round(c.resonance), foes.map(e => `${e.kind}:${Math.round(e.hp)}@${dist2(st.pos, e.pos).toFixed(1)}${e.telegraph ? '!' : ''}`).join(' '));
    if (!foes.length) { await K.set([]); return { done: seen, c }; }
    seen = true;
    foes.sort((a, b) => dist2(st.pos, a.pos) - dist2(st.pos, b.pos));
    const f = foes[0], d = dist2(st.pos, f.pos);
    await turn(page, yawTo(st.pos, f.pos), { rate: 0.3, max: 0.2, pitch: -0.1 });
    // Aegis: a beam within 2.6 m of the chest and not already sent back.
    const chest = [st.pos[0], st.pos[1] + 1.2, st.pos[2]];
    const beam = c.beams.find(b => !b.reflected && Math.hypot(b.pos[0] - chest[0], b.pos[1] - chest[1], b.pos[2] - chest[2]) < 2.6);
    if (beam && frame - lastParry > 8) { await click('right'); lastParry = frame; return { c }; }
    // Inside the roof (or arena): never step or lunge past its edge.
    const inside = (x, z, m = 0) => !bounds || (x > bounds[0] - m && x < bounds[1] + m && z > bounds[2] - m && z < bounds[3] + m);
    const yaw = yawTo(st.pos, f.pos);
    // Out of a telegraphed blow at arm's length: a sidestep dash to whichever side stays on the roof.
    const telegraphing = foes.find(e => e.telegraph && dist2(st.pos, e.pos) < 2.9);
    // Holding ground: face the nearest, parry what it fires, strike only what comes within reach.
    if (stand) {
      await K.set([]);
      if (d < 2.6 && frame - lastStrike >= strikeEvery) { await click('left'); lastStrike = frame; }
      return { c };
    }
    if (telegraphing && st.dashReady && frame - lastDash > 24) {
      const opts = [['KeyA', Math.cos(yaw), -Math.sin(yaw)], ['KeyD', -Math.cos(yaw), Math.sin(yaw)], ['KeyS', -Math.sin(yaw), -Math.cos(yaw)]];
      const ok = opts.find(([, x, z]) => inside(st.pos[0] + x * 4, st.pos[2] + z * 4, -0.6));
      if (ok) { await K.set([ok[0]]); await K.tap('KeyQ'); lastDash = frame; return { c }; }
    }
    if (frame - lastDash < 8) return { c };
    // Drifted near the edge (a knockback, a lunge): walk back toward the middle before anything else.
    if (bounds && !inside(st.pos[0], st.pos[2], -1.3)) {
      const mid = [(bounds[0] + bounds[1]) / 2, 0, (bounds[2] + bounds[3]) / 2];
      await turn(page, yawTo(st.pos, mid), { rate: 0.4, max: 0.3 }); await K.set(['KeyW']); return { c };
    }
    const near = foes.filter(e => dist2(st.pos, e.pos) < 4.5).length;
    if (c.resonance >= 100 && near >= 2) { await K.set([]); await K.tap('KeyR'); return { c }; }
    const ahead = [st.pos[0] + Math.sin(yaw) * 1.8, st.pos[2] + Math.cos(yaw) * 1.8];
    if (d > 2.3) await K.set(inside(ahead[0], ahead[1]) ? (d > 6 && !bounds ? ['KeyW', 'ShiftLeft'] : ['KeyW']) : []);
    if (d > 2.3 && !(d < 3.6 && !inside(ahead[0], ahead[1]))) { /* closing in */ }
    else if (!inside(f.pos[0], f.pos[2], 0.5)) await K.set([]);   // it is past the edge: wait for it to come back
    else {
      await K.set([]);
      if (frame - lastStrike >= strikeEvery) { await click('left'); lastStrike = frame; }
    }
    return { c };
  };
}

/** Play a conversation like a reader: let each line type out and its voice finish, a beat, then Space; at a choice,
 *  read the options, then press its number. `picks` maps a node id to a choice id; otherwise the first open choice. */
function talker(page, { picks = {}, beat = 14, read = 48 } = {}) {
  let lineKey = null, since = 0, idle = 0, chosen = null;
  return async () => {
    const t = await P(page, 'talk');
    if (!t) return null;
    const k = `${t.node}|${t.text}`;
    if (k !== lineKey) { lineKey = k; since = 0; idle = 0; if (process.env.DIAG) console.log(`    · ${t.node} ${t.speaker ?? ''}: ${(t.text ?? '').slice(0, 70)}${t.choices ? `  [${t.choices.map(x => x.label.slice(0, 24) + (x.available ? '' : '✗')).join(' | ')}]` : ''}`); }
    since++;
    if (t.typing) return t;
    if (await P(page, 'voiceBusy')) { idle = 0; return t; }
    idle++;
    if (t.choices) {
      if (since < read) return t;
      const want = picks[t.node];
      const i = want ? t.choices.findIndex(x => x.id === want) : t.choices.findIndex(x => x.available && x.tone !== 'insight');
      const n = (i >= 0 ? i : t.choices.findIndex(x => x.available)) + 1;
      if (n > 0 && chosen !== k) { chosen = k; await page.keyboard.press(`Digit${n}`); }
    } else if (idle >= beat && since >= beat + 10) {
      await page.keyboard.press('Space'); since = -9999;   // once per line
    }
    return t;
  };
}

// ------------------------------------------------------------------------------------------------ helpers
/** A district start opens a fresh save: write the campaign state a player would have, then start the contract at a
 *  step as Continue does. */
async function campaign(page, saveJson, contract, step) {
  const s = JSON.parse(saveJson);
  await P(page, 'savePatch', { rep: s.rep, rel: s.rel, insight: s.insight, resolutions: s.resolutions, testimony: s.testimony, unlockedAbilities: s.unlockedAbilities, flags: s.flags });
  if (contract) await P(page, 'beginContract', contract, step);
  // A resumed contract opens with HOLLOW's intro and its staging moves Wraith: play it through off camera.
  await page.waitForTimeout(800);
  for (let n = 0; n < 400 && await P(page, 'talk'); n++) { await page.keyboard.press('Space'); await page.waitForTimeout(120); }
}
async function begin(page, name, query, opts = {}) {
  await open(page, query, opts);
  const clip = new Clip(page, globalThis.__cdp, name, { fps: FPS, dry: !!process.env.DRY });
  return clip;
}
const log = (...a) => console.log('  ', ...a);

// ------------------------------------------------------------------------------------------------ the clips
const CLIPS = {
  // 1 · New game: rain on the roof, HOLLOW on the radio, the narrator, then Wraith walks into the night (≈10 s).
  async '01-six-names'(page) {
    const c = await begin(page, '01-six-names', 'dev=dialogue');   // the district with no contract running yet
    const K = keys(page);
    await c.start();
    await P(page, 'beginContract', 'prologue');                     // what New Game does: cold open + first step
    await c.run(10 * FPS, async (i) => {
      if (i < 120) { const l = await P(page, 'look'); await P(page, 'setLook', l.yaw + 0.0016, l.pitch); }
      if (i === 120) await K.set(['KeyW']);
    });
    await K.release();
    return c.finish({ what: 'New game: HOLLOW cold open (radio + subtitle), narrator, first steps on the prologue roof', input: 'mouse drift, W from 4 s' });
  },

  // 2 · The patrol: two Warden drones; Aegis sends a beam back, strikes finish them (≈12 s).
  async '02-aegis'(page) {
    const c = await begin(page, '02-aegis', 'district=old-veyra');
    const K = keys(page);
    // Start a few strides short of the patrol's marker, facing it, so walking in starts the fight as it does in play.
    const m = await P(page, 'mission');
    const pt = await page.evaluate(n => window.__crownfall.player.points[n]?.pos, m.marker);
    const st0 = await P(page, 'state');
    const yaw = yawTo(st0.pos, pt), back = 12;
    await P(page, 'teleport', [pt[0] - Math.sin(yaw) * back, pt[1], pt[2] - Math.cos(yaw) * back], yaw); await P(page, 'setLook', yaw, -0.1);
    log('patrol marker', m.marker, pt);
    await c.start();
    const fight = fighter(page, K, { bounds: [-6.2, 6.2, -11.2, 11.0], stand: true });
    let doneAt = -1;
    await c.run(20 * FPS, async (i) => {
      if (doneAt >= 0) { await K.set([]); return; }
      const [alive, st] = await Promise.all([P(page, 'combat').then(cb => cb.enemies.some(e => e.alive)), P(page, 'state')]);
      if (!alive && i < 6 * FPS && Math.hypot(st.pos[0] - pt[0], st.pos[2] - pt[2]) > 2.6) { await turn(page, yaw); await K.set(['KeyW']); return; }   // walk in, stop mid-roof
      const r = await fight();
      if (r.done) { doneAt = i; log('patrol down at', (i / FPS).toFixed(1), 's'); }
    }, () => doneAt >= 0 && c.frame > doneAt + 45);
    await K.release();
    return c.finish({ what: 'Prologue patrol (prologue.patrol): walk in, Aegis parry, strikes', input: 'bot: W in to mid-roof; then hold ground, face the nearest drone, RMB parry for beams inside 2.6 m, LMB strike within reach' });
  },

  // 3 · Rooftop run: sprint, dash, jump off the edge and glide down to the laundry roofs (≈15 s).
  async '03-rooftop-run'(page) {
    const c = await begin(page, '03-rooftop-run', 'dev=dialogue', { save: AFTER_C004 });
    const K = keys(page);
    await P(page, 'unlock', 'ghost2');
    await P(page, 'teleport', [0.5, 0, -10.5], 0); await P(page, 'setLook', 0, -0.1);
    await c.start();
    const path = [];
    let jumped1 = -1, jumped2 = -1, stopAt = -1;
    await c.run(15 * FPS, async (i) => {
      const s = await P(page, 'state');
      if (i % 15 === 0) path.push([i, s.gliding ? 'G' : s.mode, ...s.pos.map(n => +n.toFixed(1))]);
      if (i < 12) return;                                                    // a beat on the roof first
      if (stopAt < 0) { await turn(page, yawTo(s.pos, [0.5, 0, 70]), { pitch: -0.1 }); await K.set(['KeyW', 'ShiftLeft']); }
      // Roof A → B: a 3 m gap, jump off the open front edge.
      if (jumped1 < 0 && s.pos[2] > 10.6) { jumped1 = i; await key(page, 'Space', true); }
      if (jumped1 >= 0 && i === jumped1 + 4) await key(page, 'Space', false);
      if (i === 60) await K.tap('KeyQ');                                     // a dash down roof A's runway
      // Roof B → C: 6 m, jump then hold it to glide across (Ghost II).
      if (jumped2 < 0 && s.pos[2] > 35.4 && s.pos[1] > -2) { jumped2 = i; await key(page, 'Space', true); }
      if (jumped2 >= 0 && i === jumped2 + 4) await key(page, 'Space', false);
      if (jumped2 >= 0 && i === jumped2 + 8) await key(page, 'Space', true);
      if (jumped2 >= 0 && i > jumped2 + 8 && s.grounded) await key(page, 'Space', false);
      // Roof C's far block stands at z ≈ 56: stop short of it, then turn to the skyline.
      if (stopAt < 0 && s.pos[2] > 53.5) { stopAt = i; await K.set([]); }
      if (stopAt >= 0 && i > stopAt + 8) { const l = await P(page, 'look'); await P(page, 'setLook', l.yaw + 0.018, Math.min(0.08, l.pitch + 0.004)); }
    }, () => stopAt >= 0 && c.frame > stopAt + 80);
    await key(page, 'Space', false); await K.release();
    log('path', JSON.stringify(path));
    return c.finish({ what: 'Old Veyra prologue roofs A → B → C: sprint, dash, gap jump, jump-glide across the 6 m gap', path });
  },

  // 4 · The Meridian atrium (C004, the loud route): two Warden drones and a frame in the Ministry's walled atrium (≈20 s).
  async '04-meridian-atrium'(page) {
    const c = await begin(page, '04-meridian-atrium', 'district=glass', { settings: STORY });
    const K = keys(page);
    await campaign(page, AFTER_C003, 'c004', 'approach');
    await P(page, 'teleport', 'c004_atrium_entry', 0); await P(page, 'setLook', 0, -0.08);
    await c.start();
    const fight = fighter(page, K, { bounds: [-12.5, 12.5, -12.5, 12.5] });
    let doneAt = -1;
    await c.run(22 * FPS, async (i) => {
      if (i < 25) { await K.set(['KeyW']); return; }
      if (i === 25) { await K.set([]); await page.evaluate(() => { void window.__crownfall.player.startEncounter('c004.atrium.fight'); }); return; }   // fire and go on, as the game does
      if (doneAt >= 0) { await K.set([]); return; }
      const r = await fight();
      if (r.done) { doneAt = i; log('atrium clear at', (i / FPS).toFixed(1), 's'); }
    }, () => doneAt >= 0 && c.frame > doneAt + 45);
    await K.release();
    return c.finish({ what: 'C004 Meridian atrium, encounter c004.atrium.fight (2 drones + 1 frame), Story difficulty', input: 'bot: LMB strikes, RMB Aegis, Q sidestep dash, R Shockwave' });
  },

  // 5 · The Velvet Lock: Lucien, voiced, with subtitles and a choice (≈25 s).
  async '05-velvet-lock'(page) {
    const c = await begin(page, '05-velvet-lock', 'dev=dialogue&id=c002');
    await page.waitForFunction(() => window.__crownfall.player.talk() !== null, null, { timeout: 30_000 });
    await c.start();
    const talk = talker(page);
    await c.run(25 * FPS, async () => { await talk(); });
    return c.finish({ what: 'C002 The Velvet Lock: Lucien conversation (voice, subtitles, choices)', input: 'Space after each voiced line, number key at choices' });
  },

  // 6 · The Underline at night: a run along the canal market, the minimap turning, the full map (M) (≈30 s).
  async '06-underline'(page) {
    const c = await begin(page, '06-underline', 'district=underline', { save: AFTER_C004 });
    const K = keys(page);
    await P(page, 'teleport', [-7, 0, -52], 0); await P(page, 'setLook', -0.2, -0.06);
    await c.start();
    // Out of the Velvet Lock's west door (x −11…−6 at z −44), round the first stall (x −8.5…−5.5), then down the west
    // promenade (x −14…−4.4) past the market toward the pump cathedral at z 30.
    const walk = walker(page, K, [[-8.5, 0, -49], [-8.5, 0, -44.2], [-11, 0, -41.5], [-11, 0, -22], [-11, 0, 0], [-11, 0, 18]], { sprint: false, radius: 1.1 });
    let mapOpen = false, arrived = -1;
    const path = [];
    await c.run(26 * FPS, async (i) => {
      if (i === 5 * FPS) { await K.set([]); await page.keyboard.press('KeyM'); mapOpen = true; }
      if (i === Math.round(8.5 * FPS)) { await page.keyboard.press('KeyM'); mapOpen = false; }
      if (!mapOpen && arrived < 0 && await walk()) arrived = i;
      if (arrived >= 0) { const l = await P(page, 'look'); await P(page, 'setLook', l.yaw + 0.012, l.pitch); }   // look across the canal
      if (i % 30 === 0) { const s = await P(page, 'state'); path.push([i, ...s.pos.map(n => +n.toFixed(1))]); }
    }, () => arrived >= 0 && c.frame > arrived + 2.5 * FPS);
    await K.release();
    log('path', JSON.stringify(path));
    return c.finish({ what: 'The Underline: canal market walk, minimap, full map open 5–8.5 s', path });
  },

  // 7 · Rusk's office: the Directorate man who expected Wraith three years ago (≈35 s).
  async '07-rusk'(page) {
    const c = await begin(page, '07-rusk', 'dev=dialogue&id=c004');
    await page.waitForFunction(() => window.__crownfall.player.talk() !== null, null, { timeout: 30_000 });
    await c.start();
    const talk = talker(page);
    await c.run(35 * FPS, async () => { await talk(); });
    return c.finish({ what: 'C004 Glass District: Rusk conversation (voice, subtitles, choices)' });
  },

  // 8 · Mara: the duel on the hangar deck, her yield, and what she says after (≈45 s).
  async '08-mara-duel'(page) {
    const c = await begin(page, '08-mara-duel', 'district=glass', { settings: STORY });
    const K = keys(page);
    await campaign(page, AFTER_C004, 'c005', 'duel');                   // resuming puts Wraith at the contract's start
    await P(page, 'tick', 2);
    await P(page, 'teleport', 'c005_hangar_deck', Math.PI); await P(page, 'setLook', Math.PI, -0.1);
    await c.start();
    const fight = fighter(page, K, { strikeEvery: 12 });
    const talk = talker(page);
    let yielded = -1;
    await c.run(45 * FPS, async (i) => {
      const t = await talk();
      if (t) { if (yielded < 0) { yielded = i; log('conversation at', (i / FPS).toFixed(1), 's'); await K.set([]); } return; }
      const m = await P(page, 'mission');
      if (m?.kind === 'encounter' || (await P(page, 'combat')).enemies.some(e => e.alive)) await fight();
      else if (m?.marker) {
        const st = await P(page, 'state'); const pt = (await page.evaluate(n => window.__crownfall.player.points[n]?.pos, m.marker));
        if (pt && dist2(st.pos, pt) > 1.5) { await turn(page, yawTo(st.pos, pt)); await K.set(['KeyW']); } else await K.set([]);
      }
    });
    await K.release();
    return c.finish({ what: 'C005 the hangar deck: the Mara duel (her field takes the hits), the yield, her lines', yieldedAtS: yielded / FPS });
  },

  // 9 · The Spire: up the ramp to each landing and its wave, as the finale runs (≈60 s).
  async '09-spire'(page) {
    const c = await begin(page, '09-spire', 'district=spire', { settings: STORY });
    const K = keys(page);
    await campaign(page, AFTER_C005, 'finale', 'ascent1');
    await P(page, 'tick', 2);
    await P(page, 'teleport', [-4, 0.2, -9], Math.PI * 0.9); await P(page, 'setLook', Math.PI * 0.9, -0.05);
    await c.start();
    const fight = fighter(page, K, { bounds: [-7.2, 7.2, -7.2, 7.2] });   // inside a landing's disc (r ≈ 10 m)
    const nav = spireNav(page, K);
    const talk = talker(page);
    const steps = [];
    let last = '';
    await c.run(60 * FPS, async (i) => {
      if (await talk()) { await K.set([]); return; }
      const m = await P(page, 'mission');
      if (m && m.id !== last) { last = m.id; steps.push([+(i / FPS).toFixed(1), m.id, m.kind]); log('step', m.id, 'at', (i / FPS).toFixed(1), 's'); }
      const cb = await P(page, 'combat');
      const st = await P(page, 'state');
      // Climb to the arena's landing first; fight once Wraith stands on it.
      const pt = m?.marker ? await page.evaluate(n => window.__crownfall.player.points[n]?.pos, m.marker) : null;
      const onLevel = pt && Math.abs(st.pos[1] - pt[1]) < 1.2 && Math.hypot(st.pos[0], st.pos[2]) < 10.2;
      if (cb.enemies.some(e => e.alive) && (onLevel || !pt)) { await fight(); return; }
      if (pt) await nav(pt, { radius: m.kind === 'encounter' ? 3 : 1.4 });
      else await K.set([]);
    });
    await K.release();
    log('steps', JSON.stringify(steps));
    return c.finish({ what: 'Finale: the Spire ramp and the ascent waves on its landings (Story difficulty)', steps });
  },

  // 10 · Crownfall: Nera in the Crown Chamber, the Crown Shard choice, and Ending C through its epilogue (the longest).
  async '10-ending'(page) {
    const c = await begin(page, '10-ending', 'district=spire');
    const K = keys(page);
    await campaign(page, AFTER_C005, 'finale', 'chamber');
    await P(page, 'tick', 2);
    await P(page, 'teleport', [0, 20.2, 12.5], Math.PI); await P(page, 'setLook', Math.PI, -0.05);   // on the porch outside the chamber door
    await c.start();
    const talk = talker(page, { picks: { core: 'free' } });        // the Free City: split the Shard (Ending C)
    const walkIn = walker(page, K, [[0, 20, 2.5], [-3, 20, -2.8]], { sprint: false, radius: 1.0 });   // in at the door, round the core
    let walked = false;
    const marks = [];
    let crownAt = -1, tapAt = -1, endAt = -1, contLabel = null;
    await c.run(260 * FPS, async (i) => {
      if (endAt >= 0) return;
      if (await talk()) return;
      const ui = await page.evaluate(() => {
        const vis = (e) => !!e && e.offsetParent !== null;
        const cont = document.querySelector('.endseq-continue');
        return { crown: vis(document.querySelector('.crown-root .crown-opt-a')), ending: !!document.querySelector('.endseq-title'), cont: vis(cont) ? cont.textContent.trim() : null };
      });
      if (ui.crown) { if (crownAt < 0) { crownAt = i; marks.push(['crown', +(i / FPS).toFixed(1)]); } if (i - crownAt === 75) await page.keyboard.press('Digit3'); return; }
      if (ui.ending && !marks.some(m => m[0] === 'ending')) marks.push(['ending', +(i / FPS).toFixed(1)]);
      if (ui.cont) {
        if (ui.cont !== contLabel) { contLabel = ui.cont; tapAt = i; marks.push([ui.cont, +(i / FPS).toFixed(1)]); }
        // Read each page as a player would, then press Enter; stay on the credits.
        const hold = /epilogue/i.test(ui.cont) ? 45 : /Ledger/i.test(ui.cont) ? 150 : /Credits/i.test(ui.cont) ? 150 : -1;
        if (hold > 0 && i - tapAt === hold) await page.keyboard.press('Enter');
        if (hold < 0 && i - tapAt > 75) endAt = i;
        return;
      }
      if (!ui.ending && !walked) walked = await walkIn();
    }, () => endAt >= 0);
    await K.release();
    log('marks', JSON.stringify(marks));
    return c.finish({ what: 'Finale: Nera in the Crown Chamber, the Crown Shard choice (C), Ending C and its epilogue', marks });
  }
};

// ------------------------------------------------------------------------------------------------ run
// A fresh browser per clip: the page clock stays paused across navigations.
for (const [name, fn] of Object.entries(CLIPS)) {
  if (want.size && ![...want].some(w => name.startsWith(w))) continue;
  const t = Date.now();
  const { browser, page, cdp } = await launch();
  globalThis.__cdp = cdp;
  try { await fn(page); } catch (e) { console.log(`[clip] ${name} FAILED: ${e.message.split('\n')[0]}`); }
  await browser.close();
  console.log(`[clip] ${name} took ${((Date.now() - t) / 60000).toFixed(1)} min`);
}
void BASE;
