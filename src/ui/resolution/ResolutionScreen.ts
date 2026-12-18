// Resolution screen (Prompt 08). A dossier card with an animated stamp (DELIVERED / SURRENDERED / SHELTERED, or a
// custom label for C002 ACCEPT HIS HAND), the effects summary in diegetic language ("The Directorate will remember
// this."), the Insight gained, then an ink-wipe into the next contract's briefing.
//
// Flow: show(opts) returns a Promise that resolves once the screen is dismissed (click / Space / Enter / 2.4 s).
// The default is 2.4 s so an automated playtest never hangs; the campaign bot drives it with `drive(resolution)`.

import './resolution.css';
import { h, prefersReducedMotion } from '../kit/index';
import type { Resolution } from '../../core/Save';

export type StampKind = Resolution | 'CUSTOM';

export interface ResolutionOpts {
  contract: string;                             // c001 … c005
  subject: string;                              // "sera"
  title: string;                                // "The Architect"
  resolution: Resolution;                       // normalised (ACCEPT → SURRENDER)
  label?: string;                               // "ACCEPT HIS HAND", for C002 custom
  summary: string[];                            // diegetic lines, e.g. "The Directorate will remember this."
  insightDelta: number;
}

const CSS_CLASS = { DELIVER: 'stamp-deliver', SURRENDER: 'stamp-surrender', SHELTER: 'stamp-shelter' } as const;

let current: HTMLElement | null = null;

export function isResolutionOpen(): boolean { return !!current; }

/** Show the resolution card. Resolves when dismissed. */
export function showResolution(opts: ResolutionOpts): Promise<void> {
  if (current) current.remove();
  const stampText = (opts.label ?? opts.resolution).toUpperCase();
  const stamp = h('div', { class: `res-stamp ${CSS_CLASS[opts.resolution]}` }, h('span', { class: 'res-stamp-text' }, stampText));
  const card = h('div', { class: 'res-card' },
    h('div', { class: 'res-header' }, h('span', { class: 'res-contract' }, opts.contract.toUpperCase()), h('span', { class: 'res-title' }, opts.title)),
    h('div', { class: 'res-subject' }, `SUBJECT ${opts.subject.toUpperCase()}`),
    stamp,
    h('ul', { class: 'res-summary' }, ...opts.summary.map(line => h('li', {}, line))),
    opts.insightDelta > 0 ? h('div', { class: 'res-insight' }, `+${opts.insightDelta} INSIGHT`) : null,
    h('div', { class: 'res-hint' }, 'SPACE / CLICK — CONTINUE')
  );
  const root = h('div', { class: 'res-root', role: 'dialog', 'aria-label': 'Contract resolved' }, h('div', { class: 'res-scrim' }), card);
  if (prefersReducedMotion()) root.classList.add('calm');
  document.body.append(root);
  current = root;
  requestAnimationFrame(() => root.classList.add('in'));

  return new Promise<void>((done) => {
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      root.classList.remove('in'); root.classList.add('out');
      cleanup();
      setTimeout(() => { root.remove(); if (current === root) current = null; done(); }, prefersReducedMotion() ? 0 : 360);
    };
    const key = (e: KeyboardEvent) => { if (e.key === ' ' || e.key === 'Enter' || e.key === 'e' || e.key === 'E') { e.preventDefault(); finish(); } };
    const click = () => finish();
    window.addEventListener('keydown', key, true);
    root.addEventListener('click', click);
    const auto = window.setTimeout(finish, 2400);
    function cleanup() { window.removeEventListener('keydown', key, true); root.removeEventListener('click', click); clearTimeout(auto); }
    // The campaign bot drives it: window.__crownfall.contracts.drive() calls back here.
    (root as any).__drive = finish;
  });
}

/** For the campaign bot: force-close whatever resolution is up. */
export function driveResolution(): boolean {
  if (!current) return false;
  (current as any).__drive?.();
  return true;
}

/** An ink-wipe over the whole screen, used between a resolution and the next briefing. */
export function inkWipe(label: string, ms = 1400): Promise<void> {
  const el = h('div', { class: 'res-wipe' }, h('div', { class: 'res-wipe-line' }, label));
  document.body.append(el);
  requestAnimationFrame(() => el.classList.add('in'));
  return new Promise<void>(done => {
    setTimeout(() => {
      el.classList.remove('in'); el.classList.add('out');
      setTimeout(() => { el.remove(); done(); }, 300);
    }, prefersReducedMotion() ? 0 : ms);
  });
}
