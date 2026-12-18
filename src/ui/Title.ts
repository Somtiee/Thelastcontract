// Title screen. A scene, not a web page: procedural skyline key art, live rain, slow mouse parallax,
// the animated logo (handed off from the inline boot frame without a seam), one gate, then the menu.
// Bot-proof: any key (or click) during the logo reveal or at the gate opens the menu, and Enter activates
// the focused row, so Enter twice from a cold load starts play.

import { events } from '../core/Events';
import { sm } from '../core/StateMachine';
import { saves, SAVE_KEY } from '../core/Save';
import { openGameReady } from '../core/OpenGame';
import stringsJson from '../content/strings.json';
import logoSvg from './brand/logo-animated.svg?raw';
import { h, menuItem, hints, sound, confirmModal, prefersReducedMotion, installUiScale } from './kit';
import { inkWipe } from './kit/transitions';
import { renderSkyline } from './title/Skyline';
import { TitleRain } from './title/Rain';
import { SettingsScreen } from './screens/Settings';
import { CreditsScreen } from './screens/Credits';
import './title/title.css';

const strings = stringsJson as Record<string, string>;
type ItemId = 'continue' | 'newgame' | 'archives' | 'settings' | 'credits';
type Phase = 'reveal' | 'gate' | 'menu' | 'sub';

const REVEAL_MS = 1150;

export class TitleUi {
  private root: HTMLElement;
  private bg: HTMLElement;
  private layers: Record<'sky' | 'far' | 'mid' | 'near', HTMLCanvasElement | null> = { sky: null, far: null, mid: null, near: null };
  private rain = new TitleRain();
  private logo: HTMLElement;
  private gate: HTMLElement;
  private menuWrap: HTMLElement;
  private menu: HTMLUListElement;
  private items: { id: ItemId; label: string; enabled: boolean }[] = [];
  private focused = 0;
  private phase: Phase = 'reveal';
  private readyCalled = false;
  private off: Array<() => void> = [];
  private sub: SettingsScreen | CreditsScreen | null = null;
  private revealTimer = 0;
  private parallax = { x: 0, y: 0, tx: 0, ty: 0, raf: 0 };
  private builtFor = '';
  private lastActivated: ItemId | null = null;

  constructor() {
    this.root = h('div', { id: 'title-ui', class: 'title k-root', 'data-ui': 'title', 'data-phase': 'reveal' });
    this.bg = h('div', { class: 'title-bg', 'aria-hidden': 'true' });
    this.logo = h('div', { class: 'logo-box title-logo' });
    this.logo.innerHTML = logoSvg.replace('<svg ', '<svg class="logo-svg" ');
    const tagline = h('p', { class: 'title-tagline', text: strings['title.tagline'] ?? '' });
    this.gate = h('div', { class: 'title-gate', id: 'press-any-key', 'aria-live': 'polite', text: strings['title.press'] ?? 'Press any key' });
    this.menu = h('ul', { id: 'title-menu', class: 'k-menu', role: 'menu', 'aria-label': 'Main menu' });
    this.menuWrap = h('nav', { class: 'title-menu-wrap' }, this.menu);
    const foot = h('footer', { class: 'title-foot' },
      hints([[['↑', '↓'], 'Select'], [['↵'], 'Confirm']]),
      h('span', { class: 'k-mono', text: 'Veyra · VC 214 · Build 0.2' }));
    this.root.append(this.bg, this.logo, tagline, this.gate, this.menuWrap, foot);
    this.root.style.display = 'none';
    document.body.appendChild(this.root);
  }

  show(): void {
    this.root.style.display = '';
    this.buildBackground();
    this.rain.start();
    this.buildMenu();
    this.install();
    if (!this.readyCalled) {
      this.readyCalled = true;
      this.handOffFromBoot();
      openGameReady(); // exactly once, on the first interactive title frame
    } else {
      this.setPhase('menu');
    }
    events.emit('ui:screen', { screen: 'title', open: true });
  }

  hide(): void {
    this.root.style.display = 'none';
    this.rain.stop();
    cancelAnimationFrame(this.parallax.raf);
    this.closeSub(false);
    this.uninstall();
  }

  destroy(): void { this.hide(); this.root.remove(); }

  /** Average rain cost (ms per frame) for the perf budget test. */
  rainCostMs(): number { return this.rain.lastCostMs; }

  // ---------------------------------------------------------------- hand-off and phases

  private handOffFromBoot(): void {
    // The boot frame's logo started its reveal at first paint. Continue the same animation here, offset by the
    // time already elapsed, so swapping layers is invisible. Then cut the boot layer away.
    const elapsed = performance.now();
    const svg = this.logo.querySelector('svg')!;
    if (elapsed >= REVEAL_MS || prefersReducedMotion()) {
      svg.classList.add('done');
    } else {
      svg.querySelectorAll<SVGElement>('.cr,.hl,.t1,.t2').forEach(el => {
        const d = parseFloat(getComputedStyle(el).animationDelay) * 1000 || 0;
        el.style.animationDelay = `${d - elapsed}ms`;
      });
    }
    const boot = document.getElementById('boot');
    if (boot) requestAnimationFrame(() => { boot.style.display = 'none'; });
    this.revealTimer = window.setTimeout(() => { if (this.phase === 'reveal') this.setPhase('gate'); }, Math.max(0, REVEAL_MS - elapsed));
  }

  private setPhase(p: Phase): void {
    this.phase = p;
    this.root.dataset.phase = p;
    if (p !== 'reveal') this.logo.querySelector('svg')?.classList.add('done');
  }

  private openMenu(): void {
    if (this.phase === 'menu' || this.phase === 'sub') return;
    clearTimeout(this.revealTimer);
    this.setPhase('menu');
    sound('start');
    this.render();
  }

  // ---------------------------------------------------------------- background

  private buildBackground(): void {
    const w = window.innerWidth, ht = window.innerHeight;
    const key = `${w}x${ht}`;
    if (key !== this.builtFor) {
      this.builtFor = key;
      const L = renderSkyline(w, ht);
      this.bg.innerHTML = '';
      for (const name of ['sky', 'far', 'mid', 'near'] as const) {
        const c = L[name];
        c.className = `title-layer title-${name}`;
        this.layers[name] = c;
        this.bg.append(c);
      }
      this.rain.resize(w, ht);
      this.bg.append(this.rain.canvas, h('div', { class: 'title-grade' }), h('div', { class: 'title-grain' }));
    }
  }

  private onMouseParallax = (e: MouseEvent): void => {
    if (prefersReducedMotion()) return;
    this.parallax.tx = (e.clientX / window.innerWidth - 0.5) * 2;
    this.parallax.ty = (e.clientY / window.innerHeight - 0.5) * 2;
    if (!this.parallax.raf) this.parallax.raf = requestAnimationFrame(this.stepParallax);
  };

  private stepParallax = (): void => {
    const p = this.parallax;
    p.x += (p.tx - p.x) * 0.06; p.y += (p.ty - p.y) * 0.06;
    const set = (c: HTMLCanvasElement | null, px: number) => { if (c) c.style.transform = `translate3d(${(-p.x * px).toFixed(2)}px, ${(-p.y * px * 0.5).toFixed(2)}px, 0)`; };
    set(this.layers.far, 4); set(this.layers.mid, 9); set(this.layers.near, 16);
    p.raf = Math.abs(p.tx - p.x) + Math.abs(p.ty - p.y) > 0.002 ? requestAnimationFrame(this.stepParallax) : 0;
  };

  // ---------------------------------------------------------------- menu

  private hasSave(): boolean {
    try { return !!localStorage.getItem(SAVE_KEY) || !!localStorage.getItem(`${SAVE_KEY}.manual`); } catch { return false; }
  }

  private buildMenu(): void {
    const hasSave = this.hasSave();
    this.items = [
      ...(hasSave ? [{ id: 'continue' as const, label: strings['menu.continue'] ?? 'Continue', enabled: true }] : []),
      { id: 'newgame', label: strings['menu.newGame'] ?? 'New Game', enabled: true },
      { id: 'archives', label: strings['menu.archives'] ?? 'The Veyra Archives', enabled: true },
      { id: 'settings', label: strings['menu.settings'] ?? 'Settings', enabled: true },
      { id: 'credits', label: strings['menu.credits'] ?? 'Credits', enabled: true }
    ];
    // Continue when a save exists, New Game otherwise; coming back from a screen, the row the player left from.
    const back = this.items.findIndex(i => i.id === this.lastActivated);
    this.focused = back >= 0 ? back : 0;
    this.lastActivated = null;
    this.menu.innerHTML = '';
    this.items.forEach((it, i) => {
      const li = menuItem(it.label, { id: it.id, disabled: !it.enabled });
      li.addEventListener('mouseenter', () => this.focus(i));
      li.addEventListener('click', (e) => { e.stopPropagation(); this.focus(i, false); this.activate(i); });
      this.menu.append(li);
    });
    this.render();
  }

  private render(): void {
    Array.from(this.menu.children).forEach((li, i) => {
      li.classList.toggle('is-active', i === this.focused && this.phase !== 'reveal' && this.phase !== 'gate');
      li.classList.toggle('focused', i === this.focused);
    });
  }

  private focus(i: number, withSound = true): void {
    if (i === this.focused) return;
    this.focused = i;
    if (withSound) sound('focus');
    this.render();
  }

  private move(delta: 1 | -1): void {
    for (let n = 0; n < this.items.length; n++) {
      this.focused = (this.focused + delta + this.items.length) % this.items.length;
      if (this.items[this.focused]?.enabled) break;
    }
    sound('focus');
    this.render();
  }

  private async activate(i: number): Promise<void> {
    const it = this.items[i];
    if (!it || !it.enabled || this.phase !== 'menu') return;
    switch (it.id) {
      case 'continue':
        sound('start');
        // Pick the newer of the auto and manual slots. Falls back to saves.read() if the module isn't loaded.
        try { (await import('../narrative/Autosave')).loadLatest(); } catch { saves.read(); }
        sm.enter('game'); // the press that starts play starts it: no wait, no second click
        break;
      case 'newgame':
        if (this.hasSave()) {
          this.phase = 'sub';
          const ok = await confirmModal({ title: 'Start a new game?', body: 'Your saved progress will be replaced. Settings are kept.', confirm: 'Start new game', cancel: 'Keep my save', danger: true });
          this.phase = 'menu';
          if (!ok) return;
          saves.reset();
          try { localStorage.removeItem('crownfall.save.v1.manual'); } catch { /* ignore */ }
        }
        sound('start');
        sm.enter('game');
        break;
      case 'archives':
        sound('confirm');
        this.lastActivated = 'archives';
        sm.enter('archives');
        break;
      case 'settings':
      case 'credits':
        sound('confirm');
        await this.openSub(it.id);
        break;
    }
  }

  private async openSub(which: 'settings' | 'credits'): Promise<void> {
    this.setPhase('sub');
    const cover = await inkWipe('cover', 300);
    this.sub = which === 'settings' ? new SettingsScreen(() => this.closeSub(true)) : new CreditsScreen(() => this.closeSub(true));
    this.root.append(this.sub.el);
    this.root.dataset.sub = which;
    events.emit('ui:screen', { screen: which, open: true });
    await inkWipe('reveal', 300, cover);
  }

  private async closeSub(animated: boolean): Promise<void> {
    if (!this.sub) return;
    const which = this.root.dataset.sub as 'settings' | 'credits';
    const sub = this.sub;
    this.sub = null;
    const cover = animated ? await inkWipe('cover', 260) : null;
    sub.dispose();
    delete this.root.dataset.sub;
    events.emit('ui:screen', { screen: which, open: false });
    if (this.root.style.display !== 'none') this.setPhase('menu');
    this.render();
    if (cover) await inkWipe('reveal', 260, cover);
  }

  // ---------------------------------------------------------------- input

  private install(): void {
    this.uninstall();
    const key = (e: KeyboardEvent) => {
      if (e.code === 'F9' || e.repeat && this.phase !== 'menu') return;
      if (this.phase === 'reveal' || this.phase === 'gate') {
        if (['ShiftLeft', 'ShiftRight', 'ControlLeft', 'ControlRight', 'AltLeft', 'AltRight', 'MetaLeft', 'MetaRight'].includes(e.code)) return;
        e.preventDefault();
        this.openMenu();
        return;
      }
      if (this.phase !== 'menu') return; // sub-screens and modals own the keyboard
      if (e.code === 'ArrowDown' || e.code === 'KeyS') { e.preventDefault(); this.move(1); }
      else if (e.code === 'ArrowUp' || e.code === 'KeyW') { e.preventDefault(); this.move(-1); }
      else if (e.code === 'Enter' || e.code === 'NumpadEnter' || e.code === 'Space') { e.preventDefault(); void this.activate(this.focused); }
    };
    const down = () => { if (this.phase === 'reveal' || this.phase === 'gate') this.openMenu(); };
    const resize = () => { if (this.root.style.display !== 'none') this.buildBackground(); };
    const unscale = installUiScale();
    window.addEventListener('keydown', key, { passive: false });
    this.root.addEventListener('mousedown', down);
    window.addEventListener('mousemove', this.onMouseParallax, { passive: true });
    window.addEventListener('resize', resize);
    this.off.push(
      () => window.removeEventListener('keydown', key),
      () => this.root.removeEventListener('mousedown', down),
      () => window.removeEventListener('mousemove', this.onMouseParallax),
      () => window.removeEventListener('resize', resize),
      unscale,
      () => clearTimeout(this.revealTimer)
    );
  }

  private uninstall(): void { for (const fn of this.off) fn(); this.off = []; }
}
