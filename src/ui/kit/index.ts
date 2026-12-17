// CROWNFALL UI kit: small DOM factories. Every screen builds from these and from tokens.css.
import '../tokens.css';
import './kit.css';
import { events } from '../../core/Events';

type Attrs = Record<string, string | number | boolean | undefined>;

export function h<K extends keyof HTMLElementTagNameMap>(tag: K, attrs: Attrs = {}, ...children: (Node | string | null | undefined)[]): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === undefined || v === false) continue;
    if (k === 'class') el.className = String(v);
    else if (k === 'text') el.textContent = String(v);
    else el.setAttribute(k, v === true ? '' : String(v));
  }
  for (const c of children) if (c !== null && c !== undefined) el.append(typeof c === 'string' ? document.createTextNode(c) : c);
  return el;
}

export const sound = (kind: 'focus' | 'confirm' | 'back' | 'toggle' | 'start' | 'error'): void => events.emit('ui:sound', { kind });

export function prefersReducedMotion(): boolean {
  try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { return false; }
}

/** Scale the whole UI from one unit, measured against a 1920×1080 reference. */
export function installUiScale(): () => void {
  const apply = () => {
    const s = Math.min(window.innerHeight / 1080, window.innerWidth / 1600);
    document.documentElement.style.setProperty('--ui-scale', String(Math.max(0.74, Math.min(1.35, s)).toFixed(3)));
  };
  apply();
  window.addEventListener('resize', apply);
  return () => window.removeEventListener('resize', apply);
}

export function keycap(text: string): HTMLElement {
  return h('span', { class: 'k-key', 'aria-hidden': 'true', text });
}

export function hints(list: [string[], string][]): HTMLElement {
  return h('div', { class: 'k-hints k-caps' }, ...list.map(([keys, label]) =>
    h('span', { class: 'k-hint' }, ...keys.map(keycap), label)));
}

export function button(label: string, opts: { variant?: 'primary' | 'danger'; onClick?: () => void; disabled?: boolean } = {}): HTMLButtonElement {
  const b = h('button', { class: `k-btn${opts.variant ? ` k-btn--${opts.variant}` : ''}`, type: 'button', disabled: !!opts.disabled, text: label });
  if (opts.onClick) b.addEventListener('click', () => { sound('confirm'); opts.onClick!(); });
  return b;
}

export function menuItem(label: string, opts: { id: string; hint?: string; sub?: string; disabled?: boolean } ): HTMLLIElement {
  const li = h('li', { class: 'k-item', role: 'menuitem', 'data-id': opts.id, 'aria-disabled': opts.disabled ? 'true' : 'false', tabindex: '-1' },
    h('span', { class: 'k-item-label' }, label, opts.sub ? h('span', { class: 'k-item-sub', text: `  ${opts.sub}` }) : null),
    keycap(opts.hint ?? '↵'));
  return li;
}

export function paper(opts: { file: string; title: string; body: (Node | string)[]; stampText?: string }): HTMLElement {
  return h('section', { class: 'k-paper' },
    h('div', { class: 'k-paper-head' }, h('span', { class: 'k-paper-title', text: opts.title }), h('span', { class: 'k-paper-file', text: opts.file })),
    ...opts.body.map(b => typeof b === 'string' ? h('p', { text: b }) : b),
    opts.stampText ? h('div', { style: 'position:absolute;right:28px;bottom:26px' }, stamp(opts.stampText)) : null);
}

export function stamp(text: string, opts: { press?: boolean } = {}): HTMLElement {
  const s = h('span', { class: `k-stamp${opts.press ? ' is-pressing' : ''}`, text });
  return s;
}

export function tabs(labels: string[], onChange: (i: number) => void): { el: HTMLElement; select(i: number): void; index(): number } {
  let cur = 0;
  const el = h('div', { class: 'k-tabs', role: 'tablist' });
  const btns = labels.map((l, i) => {
    const b = h('button', { class: 'k-tab', role: 'tab', type: 'button', 'aria-selected': i === 0 ? 'true' : 'false', 'data-i': i, text: l });
    b.addEventListener('click', () => api.select(i));
    el.append(b);
    return b;
  });
  const api = {
    el,
    select(i: number) {
      const n = (i + labels.length) % labels.length;
      if (n === cur) return;
      cur = n;
      btns.forEach((b, j) => b.setAttribute('aria-selected', j === cur ? 'true' : 'false'));
      sound('focus');
      onChange(cur);
    },
    index: () => cur
  };
  return api;
}

export interface Control { el: HTMLElement; step(dir: 1 | -1): void; activate(): void }

export function slider(opts: { min: number; max: number; step: number; value: number; format: 'percent' | 'x'; label: string; onInput: (v: number) => void }): Control {
  const input = h('input', { type: 'range', min: opts.min, max: opts.max, step: opts.step, value: opts.value, 'aria-label': opts.label, tabindex: '-1' }) as HTMLInputElement;
  const out = h('output');
  const el = h('div', { class: 'k-slider' }, input, out);
  const show = () => {
    const v = Number(input.value);
    out.textContent = opts.format === 'percent' ? `${Math.round(v * 100)}%` : `${v.toFixed(1)}×`;
    input.style.setProperty('--fill', `${((v - opts.min) / (opts.max - opts.min)) * 100}%`);
  };
  input.addEventListener('input', () => { show(); opts.onInput(Number(input.value)); });
  show();
  return {
    el,
    step(dir) {
      const v = Math.min(opts.max, Math.max(opts.min, Number(input.value) + dir * opts.step));
      input.value = String(Math.round(v / opts.step) * opts.step);
      show(); sound('focus'); opts.onInput(Number(input.value));
    },
    activate() { /* sliders change with ← → */ }
  };
}

export function toggle(opts: { value: boolean; label: string; onChange: (v: boolean) => void }): Control {
  let v = opts.value;
  const b = h('button', { class: 'k-toggle', type: 'button', role: 'switch', 'aria-checked': String(v), 'aria-label': opts.label, tabindex: '-1' },
    h('span', { class: 'k-toggle-track' }), h('span', { class: 'k-toggle-text', text: v ? 'On' : 'Off' }));
  const set = (n: boolean) => {
    v = n; b.setAttribute('aria-checked', String(v));
    (b.querySelector('.k-toggle-text') as HTMLElement).textContent = v ? 'On' : 'Off';
    sound('toggle'); opts.onChange(v);
  };
  b.addEventListener('click', () => set(!v));
  return { el: b, step: (dir) => set(dir > 0), activate: () => set(!v) };
}

export function select(opts: { options: { value: string | number; label: string }[]; value: string | number; label: string; onChange: (v: string | number) => void }): Control {
  let i = Math.max(0, opts.options.findIndex(o => o.value === opts.value));
  const val = h('span', { class: 'k-select-value' });
  const pips = h('span', { class: 'k-select-pips' }, ...opts.options.map(() => h('i')));
  const prev = h('button', { type: 'button', 'aria-label': `Previous ${opts.label}`, tabindex: '-1', text: '◂' });
  const next = h('button', { type: 'button', 'aria-label': `Next ${opts.label}`, tabindex: '-1', text: '▸' });
  const el = h('div', { class: 'k-select', role: 'group', 'aria-label': opts.label }, prev, h('span', { style: 'text-align:center' }, val, pips), next);
  const show = () => {
    val.textContent = opts.options[i]!.label;
    Array.from(pips.children).forEach((p, j) => p.classList.toggle('on', j === i));
  };
  const step = (dir: 1 | -1) => {
    i = (i + dir + opts.options.length) % opts.options.length;
    show(); sound('focus'); opts.onChange(opts.options[i]!.value);
  };
  prev.addEventListener('click', () => step(-1));
  next.addEventListener('click', () => step(1));
  show();
  return { el, step, activate: () => step(1) };
}

export function tooltip(target: HTMLElement, text: string): HTMLElement {
  target.classList.add('k-tip');
  target.append(h('span', { class: 'k-tip-body', role: 'tooltip', text }));
  return target;
}

let toastHost: HTMLElement | null = null;
export function toast(text: string, opts: { color?: string; dir?: 'up' | 'down'; ms?: number } = {}): HTMLElement {
  if (!toastHost || !toastHost.isConnected) { toastHost = h('div', { class: 'k-toasts k-root', 'aria-live': 'polite' }); document.body.append(toastHost); }
  const t = h('div', { class: 'k-toast' }, text, opts.dir ? h('span', { class: 'k-toast-arrow', text: opts.dir === 'up' ? '▲' : '▼' }) : null);
  if (opts.color) t.style.setProperty('--tc', opts.color);
  toastHost.append(t);
  window.setTimeout(() => { t.classList.add('is-leaving'); window.setTimeout(() => t.remove(), 260); }, opts.ms ?? 2400);
  return t;
}

export function loadingCard(opts: { place: string; label?: string }): { el: HTMLElement; set(p: number, status?: string): void } {
  const bar = h('i');
  const status = h('span', { class: 'k-mono', text: 'Preparing' });
  const pct = h('span', { class: 'k-mono', text: '0%' });
  const el = h('div', { class: 'k-loading k-root' },
    h('div', { class: 'k-caps', text: opts.label ?? 'Now entering' }),
    h('div', { class: 'k-loading-place', text: opts.place }),
    h('div', { class: 'k-loading-bar' }, bar),
    h('div', { class: 'k-loading-status' }, status, pct));
  let shown = 0;
  return {
    el,
    set(p, s) {
      shown = Math.max(shown, Math.min(1, p));     // never goes backwards
      bar.parentElement!.style.setProperty('--p', `${(shown * 100).toFixed(1)}%`);
      bar.style.width = `${(shown * 100).toFixed(1)}%`;
      pct.textContent = `${Math.round(shown * 100)}%`;
      if (s) status.textContent = s;
    }
  };
}

/** A modal confirm. Enter/Esc and ←/→ work; resolves true on confirm. */
export function confirmModal(opts: { title: string; body: string; confirm: string; cancel: string; danger?: boolean }): Promise<boolean> {
  return new Promise(resolve => {
    const ok = button(opts.confirm, { variant: opts.danger ? 'danger' : 'primary' });
    const no = button(opts.cancel);
    const btns = [no, ok];
    let f = 0;
    const focus = (i: number) => { f = i; btns.forEach((b, j) => b.classList.toggle('is-focused', j === f)); btns[f]!.focus({ preventScroll: true }); };
    const scrim = h('div', { class: 'k-modal-scrim k-root', role: 'dialog', 'aria-modal': 'true', 'aria-label': opts.title },
      h('div', { class: 'k-modal' }, h('h2', { text: opts.title }), h('p', { text: opts.body }), h('div', { class: 'k-modal-actions' }, no, ok)));
    const done = (v: boolean) => { window.removeEventListener('keydown', key, true); scrim.remove(); sound(v ? 'confirm' : 'back'); resolve(v); };
    const key = (e: KeyboardEvent) => {
      e.stopPropagation(); e.preventDefault();
      if (e.code === 'Escape') done(false);
      else if (e.code === 'Enter' || e.code === 'NumpadEnter' || e.code === 'Space') done(f === 1);
      else if (['ArrowLeft', 'ArrowRight', 'KeyA', 'KeyD', 'Tab'].includes(e.code)) { focus(f === 0 ? 1 : 0); sound('focus'); }
    };
    ok.addEventListener('click', () => done(true));
    no.addEventListener('click', () => done(false));
    window.addEventListener('keydown', key, true);
    document.body.append(scrim);
    focus(0);
  });
}
