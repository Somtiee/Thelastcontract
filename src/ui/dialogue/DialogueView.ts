// The dialogue overlay (Prompt 07): letterbox, portrait, name plate, typewriter line, choices. It renders LineViews
// from the runner and reports the player's intent (advance, choose, skip) back; it never touches narrative state.

import './dialogue.css';
import { h } from '../kit';
import { settings } from '../../core/Settings';
import type { LineView, ChoiceView } from '../../narrative/Dialogue';
import { TONE_NAME } from '../../narrative/Dialogue';
import charactersJson from '../../content/characters.json';
import castJson from '../../content/cast.json';
import { voice } from '../../audio/Voice';

export interface SpeakerStyle { name: string; plate: string; cps: number; texture: string | null; rim: string; model: string | null; radio?: boolean }
export const CAST = (castJson as unknown as { speakers: Record<string, SpeakerStyle> }).speakers;

/** The square bust of a speaker, as characters.json records it (tools/shoot-portraits.mjs writes both). */
const BUSTS = new Map((charactersJson as { id: string; portraitBust: string | null }[]).filter(c => c.portraitBust).map(c => [c.id, c.portraitBust!]));
export const bustUrl = (id: string): string | null => BUSTS.get(id) ?? null;

/** Prompt 10 plugs the voice-texture sounds in here: called once per line that has no VO. */
let textureHook: ((texture: string, speaker: string, chars: number) => void) | null = null;
export function setVoiceTextureHook(fn: typeof textureHook): void { textureHook = fn; }

const GLYPH = `<svg class="dlg-glyph" viewBox="0 0 100 100" aria-hidden="true"><rect class="scan" x="0" y="48" width="100" height="3"/><circle cx="50" cy="50" r="22"/></svg>`;
const SIZE_NOTE = { small: 'S', medium: 'M', large: 'L' } as const;

export interface ViewCallbacks {
  advance(): void;
  choose(id: string): void;
}

export class DialogueView {
  readonly el: HTMLElement;
  private portrait: HTMLElement;
  private img: HTMLImageElement;
  private cap: HTMLElement;
  private nameEl: HTMLElement;
  private plateEl: HTMLElement;
  private lineEl: HTMLElement;
  private shownEl: HTMLElement;
  private restEl: HTMLElement;
  private rule: HTMLElement;
  private list: HTMLOListElement;
  private hint: HTMLElement;
  private subnote: HTMLElement;
  private view: LineView | null = null;
  private typed = 0;
  private typing = false;
  private keys: string[] = [];
  /** Characters per second of the current speaker (bible §7.3: tuned to the character's pace). */
  cps = 40;

  constructor(private cb: ViewCallbacks) {
    this.img = h('img', { alt: '' }) as HTMLImageElement;
    this.img.decoding = 'async';
    this.cap = h('figcaption', {});
    this.portrait = h('figure', { class: 'dlg-portrait' }, this.img, this.cap);
    this.portrait.insertAdjacentHTML('beforeend', GLYPH);
    this.nameEl = h('span', { class: 'dlg-name-main' });
    this.plateEl = h('span', { class: 'dlg-plate' });
    this.shownEl = h('span', { class: 'shown' });
    this.restEl = h('span', { class: 'rest', 'aria-hidden': 'true' });
    this.lineEl = h('p', { class: 'dlg-line', 'aria-live': 'polite' }, this.shownEl, this.restEl);
    this.rule = h('div', { class: 'dlg-rule' });
    this.list = h('ol', { class: 'dlg-choices', role: 'listbox' }) as HTMLOListElement;
    this.hint = h('div', { class: 'dlg-hint' }, h('span', { text: 'Space · E · click — continue' }), h('span', { text: 'Hold Esc — skip seen' }), h('span', { class: 'skip', text: 'Skipping seen lines' }));
    this.subnote = h('div', { class: 'dlg-subnote' });
    const panel = h('div', { class: 'dlg-panel' }, this.portrait, h('div', { class: 'dlg-name' }, this.nameEl, this.plateEl), this.lineEl, this.rule, this.list, this.hint);
    panel.addEventListener('click', (e) => {
      if ((e.target as HTMLElement).closest('.dlg-choice')) return;
      this.cb.advance();
    });
    this.el = h('div', { class: 'dlg k-root', role: 'dialog', 'aria-label': 'Conversation' },
      h('div', { class: 'dlg-scrim' }), h('div', { class: 'dlg-bar top' }), h('div', { class: 'dlg-bar bottom' }), panel, this.subnote);
  }

  mount(): void {
    document.body.append(this.el);
    document.body.classList.add('dialogue-on');
    void this.el.offsetWidth;          // so the bars push in
    this.el.classList.add('on');
  }

  unmount(): void {
    voice.stop();
    this.el.remove();
    document.body.classList.remove('dialogue-on');
  }

  setSkipping(on: boolean): void { this.el.classList.toggle('skipping', on); }

  /** Show a line. The text types out at the speaker's pace; choices appear once it is complete. */
  show(v: LineView): void {
    this.view = v;
    const s = settings.get();
    const style = CAST[v.speaker] ?? CAST['narrator']!;
    this.el.dataset.size = s.subtitleSize;
    this.el.dataset.speaker = v.speaker;
    this.el.classList.toggle('radio', v.radio);
    this.el.classList.toggle('heavy', v.cue === 'glitchHeavy');
    this.el.classList.toggle('calm', s.flashReduction);
    this.el.classList.toggle('card', v.cue === 'card');
    this.el.style.setProperty('--rim', style.rim);
    this.subnote.textContent = `Subtitles always on · size ${SIZE_NOTE[s.subtitleSize]}`;
    this.nameEl.textContent = style.name || '';
    this.plateEl.textContent = v.radio ? `${style.plate} · RADIO` : style.plate;
    const bust = bustUrl(v.speaker);
    const hasPortrait = !!bust;
    this.portrait.classList.toggle('empty', !hasPortrait && !v.radio);
    this.portrait.style.display = hasPortrait || v.radio ? '' : 'none';
    if (hasPortrait) {
      if (!this.img.src.endsWith(bust!)) this.img.src = bust!;
      this.cap.textContent = `Dossier · ${style.plate.toLowerCase()}`;
    } else this.cap.textContent = v.radio ? 'Signal · ◯' : '';
    const silent = v.text === '…';
    this.lineEl.classList.toggle('silent', silent);
    this.cps = style.cps;
    // Voiced lines type at the voice's pace (finishing just before it does).
    const dur = silent ? (voice.stop(), null) : voice.say(v.speaker, v.text, { radio: v.radio });
    if (dur) this.cps = Math.max(8, v.subtitle.length / Math.max(0.4, dur * 0.9 - 0.1));
    this.typed = 0;
    this.typing = !silent;
    this.renderText(silent ? v.subtitle.length : 0);
    this.renderChoices(null);
    if (!dur && !v.vo && style.texture && !silent) textureHook?.(style.texture, v.speaker, v.subtitle.length);
    if (silent) this.finishTyping();
  }

  /** Is the line still typing? */
  isTyping(): boolean { return this.typing; }

  /** Advance the typewriter by dt seconds. */
  tick(dt: number): void {
    if (!this.typing || !this.view) return;
    this.typed += this.cps * dt;
    const n = Math.min(this.view.subtitle.length, Math.floor(this.typed));
    this.renderText(n);
    if (n >= this.view.subtitle.length) this.finishTyping();
  }

  /** Show the whole line now (the first press while typing). */
  finishTyping(): void {
    if (!this.view) return;
    this.typing = false;
    this.renderText(this.view.subtitle.length);
    this.renderChoices(this.view.choices);
  }

  private renderText(n: number): void {
    const t = this.view?.subtitle ?? '';
    const quoted = this.view && !this.view.radio && this.view.speaker !== 'narrator' && t !== '…' && t !== '—';
    const full = quoted ? `“${t}”` : t;
    const k = quoted ? Math.min(full.length, n + (n > 0 ? 1 : 0) + (n >= t.length ? 1 : 0)) : n;
    this.shownEl.textContent = full.slice(0, k);
    this.restEl.textContent = full.slice(k);
  }

  private renderChoices(choices: ChoiceView[] | null): void {
    this.list.replaceChildren();
    this.keys = [];
    const show = !!choices?.length;
    this.rule.style.visibility = show ? 'visible' : 'hidden';
    this.list.style.display = show ? '' : 'none';
    this.hint.style.display = show ? 'none' : '';
    if (!choices) return;
    choices.forEach((c, i) => {
      const label = c.tone === 'insight' && c.unlockedBy ? `[${c.unlockedBy}] ${c.label}` : c.label;
      const meta = c.secret ? '' : c.locked ? `Locked · ${c.locked}` : c.tone === 'insight' ? `Insight · ${c.unlockedBy ?? ''}` : c.resolution ?? '';
      const li = h('li', {
        class: `dlg-choice ${c.tone}${c.available ? '' : ' locked'}${c.secret ? ' secret' : ''}`,
        role: 'option', tabindex: c.available ? '0' : '-1', 'aria-disabled': String(!c.available), 'data-choice': c.id
      },
      h('kbd', { text: String(i + 1) }),
      h('span', { class: 'dlg-tone', title: TONE_NAME[c.tone], text: c.icon }),
      h('span', { class: 'dlg-label', text: label }),
      h('span', { class: 'dlg-meta', text: meta }));
      li.addEventListener('click', () => { if (c.available) this.cb.choose(c.id); });
      li.addEventListener('keydown', (e) => { if ((e as KeyboardEvent).key === 'Enter' && c.available) this.cb.choose(c.id); });
      this.list.append(li);
      this.keys.push(c.id);
    });
  }

  /** The choice behind number key n (1-based), if it is available. */
  choiceForKey(n: number): string | null {
    const id = this.keys[n - 1];
    const c = this.view?.choices?.find(x => x.id === id);
    return c && c.available && !this.typing ? id! : null;
  }

  /** Layout facts for the screenshot tests: is every element on screen and unclipped? */
  metrics(): { panel: DOMRect; line: DOMRect; choices: DOMRect[]; fits: boolean; lineFont: number } {
    const panel = this.el.querySelector('.dlg-panel')!.getBoundingClientRect();
    const line = this.lineEl.getBoundingClientRect();
    const choices = [...this.list.querySelectorAll('.dlg-choice')].map(e => e.getBoundingClientRect());
    const inside = (r: DOMRect) => r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight;
    const overflow = [...this.el.querySelectorAll('.dlg-label, .dlg-line, .dlg-meta')].some(e => (e as HTMLElement).scrollWidth > (e as HTMLElement).clientWidth + 1);
    return { panel, line, choices, fits: inside(panel) && choices.every(inside) && !overflow, lineFont: parseFloat(getComputedStyle(this.lineEl).fontSize) };
  }
}
