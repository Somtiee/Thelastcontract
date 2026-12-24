// The narrator (Dec 2026): src/content/narration.json. A third-person noir voice-over that plays over gameplay when a
// mission step begins, a fight is won or a contract is resolved. It never takes control away: the player keeps
// moving while it speaks, a conversation always cuts it off, and each entry plays once per save (stored in
// seenDialogue as narr:<id>). Subtitles are always on (bible §9.3): each line shows in the lower third, unattributed,
// in the narrator's own style. Voice lines duck the music and the ambience like dialogue does (src/audio/Voice.ts).

import narrationJson from '../content/narration.json';
import { events } from '../core/Events';
import { saves } from '../core/Save';
import { voice } from '../audio/Voice';
import { holds } from '../narrative/Dialogue';
import './narration.css';

export interface NarrationEntry { id: string; on: string; when?: string[]; delay?: number; lines: string[] }
export const NARRATION = (narrationJson as { narration: NarrationEntry[] }).narration;

/** Seconds between lines of one entry, and the default wait before an entry starts (lets the HUD's step change land). */
const GAP = 0.7;
const DELAY = 1.4;
const RESOLVED_DELAY = 3.2;   // after the stamp lands on the resolution screen

export class Narration {
  private el: HTMLElement;
  private offs: Array<() => void> = [];
  private queue: Array<{ entry: NarrationEntry; at: number }> = [];
  private playing: { entry: NarrationEntry; line: number; until: number } | null = null;
  private talking = false;
  private paused = false;
  private timer = 0;
  /** For tests: ids played this session, in order. */
  readonly played: string[] = [];

  constructor() {
    this.el = document.createElement('div');
    this.el.className = 'narration-line';
    this.el.setAttribute('aria-live', 'polite');
    document.body.append(this.el);
    const now = (): number => performance.now() / 1000;
    this.offs.push(
      events.on('mission:step', e => this.trigger(`step:${e.contract}.${e.step}`, DELAY)),
      events.on('encounter:end', e => { if (e.win) this.trigger(`end:${e.id}`, DELAY); }),
      events.on('contract:resolved', e => this.trigger(`resolved:${e.id}=${e.resolution}`, RESOLVED_DELAY)),
      events.on('dialogue:start', () => { this.talking = true; this.cut(); }),
      events.on('dialogue:end', () => { this.talking = false; }),
      events.on('pause:change', e => { this.paused = e.paused; }),
      events.on('state:enter', e => { if (e.state !== 'game') this.cut(); })
    );
    this.timer = window.setInterval(() => this.tick(now()), 100);
  }

  /** Queue every unseen entry for this trigger whose conditions hold. */
  trigger(on: string, delay: number): void {
    const now = performance.now() / 1000;
    for (const entry of NARRATION) {
      if (entry.on !== on || !holds(entry.when)) continue;
      const key = `narr:${entry.id}`;
      const seen = saves.get().seenDialogue;
      if (seen.includes(key)) continue;
      saves.patch({ seenDialogue: [...seen, key] });
      this.queue.push({ entry, at: now + (entry.delay ?? delay) });
    }
  }

  private tick(now: number): void {
    if (this.paused) return;
    if (this.playing) {
      if (now < this.playing.until) return;
      const p = this.playing;
      if (p.line + 1 < p.entry.lines.length && !this.talking) { this.say(p.entry, p.line + 1, now); return; }
      this.playing = null;
      this.hide();
      events.emit('narration:end', { id: p.entry.id });
      return;
    }
    if (this.talking || voice.busy()) return;   // never talk over a line already playing (HOLLOW's cold open)
    const i = this.queue.findIndex(q => now >= q.at);
    if (i < 0) return;
    const { entry } = this.queue.splice(i, 1)[0]!;
    this.played.push(entry.id);
    this.say(entry, 0, now);
  }

  private say(entry: NarrationEntry, line: number, now: number): void {
    const text = entry.lines[line]!;
    // Unvoiced (a line added after the last render): read at the narrator's pace, about 2.6 words a second.
    const dur = voice.say('narrator', text) ?? Math.max(2.2, text.split(/\s+/).length / 2.6);
    this.playing = { entry, line, until: now + dur + GAP };
    events.emit('narration:line', { id: entry.id, line: text, seconds: dur });
    this.el.textContent = text;
    this.el.classList.add('on');
  }

  /** A conversation or a scene change takes the floor: stop the line, drop what was queued. */
  private cut(): void {
    if (this.playing) { voice.stop(); events.emit('narration:end', { id: this.playing.entry.id }); }
    this.playing = null;
    this.queue.length = 0;
    this.hide();
  }

  private hide(): void { this.el.classList.remove('on'); }

  dispose(): void { for (const o of this.offs) o(); this.offs.length = 0; window.clearInterval(this.timer); this.el.remove(); }
}
