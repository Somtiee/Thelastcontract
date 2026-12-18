// Boot entry. Runs after the inline first frame is already visible.

import { sm } from './core/StateMachine';
import { Loop } from './core/Loop';
import { Input } from './core/Input';
import { settings } from './core/Settings';
import { saves, SAVE_KEY } from './core/Save';
import { openGameInit } from './core/OpenGame';
import { events } from './core/Events';
import { createRenderer, RendererBundle } from './render/Renderer';
import { createPerfOverlay } from './ui/PerfOverlay';
import { installNotice } from './ui/Notice';
import { TitleUi } from './ui/Title';
import { PauseUi } from './ui/Pause';
import { HollowListUi } from './ui/hollowlist/HollowList';
import { AbilitiesUi } from './ui/abilities/Panel';
import { DefeatCard } from './ui/DefeatCard';
import { narrative } from './narrative/Store';
import { ContractDirector } from './narrative/ContractDirector';
import { installAutosave, manualSave, loadLatest, hasAnySave } from './narrative/Autosave';
import { installRepPulse } from './ui/RepPulse';
import { audio } from './audio/AudioManager';
import { installAudioBindings } from './audio/EventMap';
import contractsJson from './content/contracts.json';

type Shutdown = { dispose(): void };

interface App {
  dispose(): void;
  renderer: RendererBundle | null;
  loop: Loop;
  input: Input;
  title: TitleUi;
}

export function startApp(root: HTMLElement = document.body): App {
  installNotice();

  // Load settings first.
  settings.load();

  const canvas = document.getElementById('canvas') as HTMLCanvasElement;
  if (!canvas) throw new Error('canvas missing');

  let renderer: RendererBundle | null = null;
  try {
    renderer = createRenderer(canvas);
  } catch (e) {
    // Render failed: show a message instead of a blank page.
    const boot = document.getElementById('boot');
    if (boot) {
      boot.innerHTML = '<div style="color:#eaf4ff;font-family:ui-serif,Georgia,serif;font-size:18px;letter-spacing:.14em;max-width:620px;text-align:center;line-height:1.5;padding:0 24px">This browser cannot run WebGL, so the game cannot start. Try an updated Chrome, Edge or Firefox.</div>';
    }
    throw e;
  }

  const input = new Input(canvas);

  // The one game loop. Play (a lazy chunk) is loaded when the game state is entered.
  let play: import('./player/Play').Play | null = null;
  let lastFrame = performance.now();
  const loop = new Loop(
    (dtSec, _nowSec) => { if (play && sm.state === 'game') play.step(dtSec); },
    (interp, _nowSec) => {
      const now = performance.now();
      const frameDt = Math.min(0.1, (now - lastFrame) / 1000);
      lastFrame = now;
      if (play && sm.state === 'game') {
        if (!play.manual && !loop.isPaused()) play.view(interp, frameDt);
        play.draw();
      } else if (renderer && (sm.state === 'game' || sm.state === 'ending')) renderer.renderer.render(renderer.scene, renderer.camera);
      input.endFrame();
    }
  );
  loop.start();

  const perf = createPerfOverlay(loop, renderer);

  // Pause wiring
  let menuPaused = false;
  let hostPaused = false;
  const applyPaused = () => loop.setPaused(menuPaused || hostPaused);
  events.on('pause:change', ({ paused, reason }) => {
    if (reason === 'host') hostPaused = paused;
    else menuPaused = paused;
    applyPaused();
  });

  // Title → Game → Ending transitions. (Prompt 06+ populates GAME; here we just park.)
  const title = new TitleUi();

  events.on('state:enter', ({ state }) => {
    document.body.dataset.state = state;
    if (state === 'title') title.show();
    else title.hide();
    if (state === 'archives') {
      // The Veyra Archives (Prompt 03) is a lazy chunk: it is fetched only now, never before the title.
      import('./book').then(m => {
        if (sm.state !== 'archives') return;
        return m.openArchives({
          onClose: () => sm.enter('title'),
          // Play from any page: continue the saved game if there is one, otherwise start a new one. Never destructive.
          onPlay: () => { if (hasAnySave()) loadLatest(); sm.enter('game'); }
        });
      }).catch(err => {
        console.error('[archives]', err);
        events.emit('notice', { text: 'The Veyra Archives could not be opened.', ms: 3200 });
        sm.enter('title');
      });
    }
    if (state === 'game') startPlay();
  });
  events.on('state:exit', ({ state }) => { if (state === 'game') stopPlay(); });

  // ── Play session ──────────────────────────────────────────────────────────
  const devLevel = __DEV_HOOKS__ ? new URLSearchParams(location.search).get('dev') : null;
  let playToken = 0;
  let paused = false;
  let hollow: HollowListUi | null = null;
  let abilities: AbilitiesUi | null = null;
  const defeat = new DefeatCard(() => {
    defeat.hide();
    play?.restartAtCheckpoint();
    if (!paused) input.requestPointerLock();
  });
  function openHollowList(): void {
    if (hollow || !play) return;
    if (!paused) setPaused(true);
    hollow = new HollowListUi(() => closeHollowList());
    hollow.mount();
  }
  function closeHollowList(): void { hollow?.dispose(); hollow = null; }
  function openAbilitiesUi(): void {
    if (abilities || !play) return;
    if (!paused) setPaused(true);
    abilities = new AbilitiesUi(() => closeAbilitiesUi());
    abilities.mount();
  }
  function closeAbilitiesUi(): void { abilities?.dispose(); abilities = null; }
  const pause = new PauseUi({
    onResume: () => resumePlay(),
    onQuit: () => sm.enter('title'),
    onHollowList: () => { pause.hide(); openHollowList(); },
    onAbilities: () => { pause.hide(); openAbilitiesUi(); },
    onSave: () => { manualSave(); events.emit('notice', { text: 'Saved.', ms: 1800 }); }
  });
  installAutosave();
  installRepPulse();
  audio.install();
  installAudioBindings();
  function setPaused(p: boolean): void {
    if (p === paused) return;
    paused = p;
    if (p) pause.show(); else pause.hide();
    events.emit('pause:change', { paused: p, reason: 'menu' });
  }
  function resumePlay(): void {
    input.requestPointerLock();   // a click on Resume is the gesture the lock needs
    setPaused(false);
  }
  function startPlay(): void {
    // Ask for the mouse inside the press that started the game (state changes are synchronous).
    input.requestPointerLock();
    const token = ++playToken;
    if (!renderer) return;
    const r = renderer;
    const qs = new URLSearchParams(location.search);
    const districtParam = qs.get('district');
    const dialogueId = __DEV_HOOKS__ && devLevel === 'dialogue' ? qs.get('id') : null;
    const pick = (): Promise<import('./player/Play').LevelName> => {
      if (devLevel === 'greybox') return Promise.resolve('greybox');
      if (districtParam === 'old-veyra' || districtParam === 'underline' || districtParam === 'glass' || districtParam === 'spire') return Promise.resolve(districtParam);
      if (dialogueId) return import('./ui/dialogue/Stage').then(m => m.stageFor(dialogueId, qs.get('entry') ?? undefined).district);
      return Promise.resolve('old-veyra');   // Old Veyra holds the Prologue (bible §5.3)
    };
    pick()
      .then(chosen => import('./player/Play').then(m => m.Play.create(r, input, chosen)))
      .then(p => {
        if (token !== playToken || sm.state !== 'game') { p.dispose(); return; }
        play = p;
        perf.setExtra(() => p.overlay());
        // Begin the Prologue mission unless the save already finished it.
        const state = narrative.state();
        const prologueDone = state.flags['prologueComplete'] === true;
        const list = contractsJson as unknown as import('./narrative/Missions').Contract[];
        const director = new ContractDirector(p, list, () => sm.enter('title'));
        director.start();
        (p as unknown as { __director?: ContractDirector }).__director = director;
        if (!prologueDone && devLevel !== 'dialogue') { const pro = list.find(c => c.id === 'prologue'); if (pro) p.beginContract(pro); }
        if (__DEV_HOOKS__) import('./player/PlayHooks').then(h => { if (play === p) h.installPlayHooks(p, loop, input); }).catch(e => console.error('[play hooks]', e));
        if (__DEV_HOOKS__ && devLevel === 'dialogue') import('./ui/dialogue/Harness').then(h => { if (play === p) h.installDialogueHarness(p, { id: dialogueId, entry: qs.get('entry') }); }).catch(e => console.error('[dialogue harness]', e));
      })
      .catch(err => {
        console.error('[play]', err);
        events.emit('notice', { text: 'The city could not be loaded.', ms: 3200 });
        sm.enter('title');
      });
  }
  function stopPlay(): void {
    ++playToken;
    setPaused(false);
    closeHollowList();
    closeAbilitiesUi();
    defeat.hide();
    perf.setExtra(null);
    if (play) { play.dispose(); play = null; }
    if (__DEV_HOOKS__) import('./core/CaptureHooks').then(h => h.registerHook('player', null)).catch(() => {});
    if (document.pointerLockElement) document.exitPointerLock();
  }
  // Losing the lock (Esc, alt-tab) pauses; getting it back is a click on Resume or the canvas.
  // A conversation owns Esc, Tab and the mouse while it runs (Prompt 07): no pause, no menus, no re-lock.
  const inDialogue = () => document.body.classList.contains('dialogue-on');
  events.on('input:pointerlock', ({ locked, refused }) => {
    if (sm.state !== 'game' || inDialogue()) return;
    if (!locked && !refused) setPaused(true);
  });
  events.on('input:action', ({ action, pressed }) => {
    if (!pressed || sm.state !== 'game' || !play || inDialogue()) return;
    if (action === 'pause') {
      if (hollow) { closeHollowList(); setPaused(false); input.requestPointerLock(); return; }
      if (abilities) { closeAbilitiesUi(); setPaused(false); input.requestPointerLock(); return; }
      if (!paused) { setPaused(true); if (document.pointerLockElement) document.exitPointerLock(); }
      else if (input.refused) setPaused(false);
    } else if (action === 'hollowList') {
      if (hollow) { closeHollowList(); setPaused(false); input.requestPointerLock(); } else openHollowList();
    } else if (action === 'abilities') {
      if (abilities) { closeAbilitiesUi(); setPaused(false); input.requestPointerLock(); } else openAbilitiesUi();
    }
  });
  events.on('player:defeat', () => { if (sm.state === 'game' && play) { setPaused(false); defeat.show(); if (document.pointerLockElement) document.exitPointerLock(); } });
  events.on('mission:flag', ({ key, value }) => { narrative.setFlag(key, value); if (key === 'prologueComplete' && value) { narrative.addInsight(1); events.emit('insight:gain', { total: narrative.state().insight, reason: 'Prologue' }); } });
  canvas.addEventListener('mousedown', () => {
    if (sm.state === 'game' && !paused && !input.locked && !inDialogue()) input.requestPointerLock();
  });

  // Enter title from boot.
  sm.enter('title');
  // The movement greybox (dev / capture only) skips the title.
  if (__DEV_HOOKS__ && (devLevel === 'greybox' || devLevel === 'dialogue')) sm.enter('game');
  // Capture-build tests set ?district=<id> to run gameplay tests without clicking New Game first.
  if (__DEV_HOOKS__ && new URLSearchParams(location.search).get('district')) sm.enter('game');

  // Fire-and-forget OpenGame SDK init; never blocks.
  openGameInit();

  // Expose capture hooks only in dev / capture.
  if (__DEV_HOOKS__) {
    import('./core/CaptureHooks').then(m => m.install(sm, loop, input)).catch(() => { /* ignore */ });
    if (new URLSearchParams(location.search).get('dev') === 'ui-kit') {
      import('./ui/kit/Showcase').then(m => m.showUiKit()).catch(e => console.error('[ui-kit]', e));
    }
  }

  return {
    renderer, loop, input, title,
    dispose(): void {
      stopPlay();
      pause.dispose();
      defeat.dispose();
      hollow?.dispose();
      abilities?.dispose();
      perf.dispose();
      input.dispose();
      title.destroy();
      loop.stop();
      renderer?.dispose();
    }
  };
}

// Auto-start in the browser only.
if (typeof window !== 'undefined' && !('__CROWNFALL_NO_AUTOSTART__' in window)) {
  if (__DEV_HOOKS__ && new URLSearchParams(location.search).get('dev') === 'portraits') {
    // The portrait studio (Prompt 07): renders dossiers and busts for tools/shoot-portraits.mjs; no game boot.
    import('./dev/PortraitStudio').then(m => m.installPortraitStudio()).catch(e => console.error('[portraits]', e));
  } else {
    try { startApp(); } catch (e) { console.error('[boot]', e); }
  }
}
