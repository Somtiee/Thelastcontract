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

  // Game loop — simulation is a no-op for Prompt 01; later prompts add the world.
  const loop = new Loop(
    (_dtSec, _nowSec) => { /* sim later */ },
    (_interp, _nowSec) => {
      // The title and archives draw their own scenes; the 3D world renders only when it is on screen.
      if (renderer && (sm.state === 'game' || sm.state === 'ending')) renderer.renderer.render(renderer.scene, renderer.camera);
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
          onPlay: () => { if (localStorage.getItem(SAVE_KEY)) saves.read(); sm.enter('game'); }
        });
      }).catch(err => {
        console.error('[archives]', err);
        events.emit('notice', { text: 'The Veyra Archives could not be opened.', ms: 3200 });
        sm.enter('title');
      });
    }
    if (state === 'game') {
      // Placeholder for Prompt 06: leave the canvas empty but interactive.
      events.emit('notice', { text: 'Prologue loads in Prompt 06.', ms: 3000 });
    }
  });

  // Enter title from boot.
  sm.enter('title');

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
  try { startApp(); } catch (e) { console.error('[boot]', e); }
}
