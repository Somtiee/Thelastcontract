// Barks (bible §8.6, §7.3 Tier 2): src/content/barks.json, voiced by tools/voice/render-vo.py.
//  - Wraith's own lines fire from gameplay events, rarely: each has a chance and every Wraith bark shares a cooldown,
//    so he never narrates every parry.
//  - District barks (a passer-by, a tenant, a steward, the broadcast) play every so often while the player walks a
//    district, chosen from those whose `when` holds (the dialogue DSL), from a bag that empties before it repeats.
//    The Directorate broadcast follows its public-address chime in the Glass District.
// Subtitles are always on (bible §9.3): each bark shows as one short line above the HUD, attributed.

import barksJson from '../content/barks.json';
import { events } from '../core/Events';
import { voice } from '../audio/Voice';
import { holds } from '../narrative/Dialogue';
import { settings } from '../core/Settings';
import './barks.css';

interface Bark { id: string; district: string; speaker: string; when?: string[]; line: string }
const BARKS = (barksJson as { barks: Bark[] }).barks;
const NAMES: Record<string, string> = { hollow: 'HOLLOW', wraith: 'WRAITH', crowd: 'PASSER-BY', tenant: 'TENANT', steward: 'STEWARD', broadcast: 'BROADCAST' };
/** Wraith's lines: event → [bark id, chance]. */
const WRAITH_CD = 14;

export class Barks {
  private el: HTMLElement;
  private offs: Array<() => void> = [];
  private district: string | null = null;
  private talking = false;
  private combat = false;
  private paused = false;
  private wraithAt = -1e9;
  private nextAmbient = 0;
  private bag: string[] = [];
  private hideTimer = 0;
  private timer = 0;
  private houndsSaid = false;
  private narrating = false;
  /** For tests: the last bark played. */
  last: Bark | null = null;

  constructor() {
    this.el = document.createElement('div');
    this.el.className = 'bark-line';
    this.el.setAttribute('aria-live', 'polite');
    document.body.append(this.el);
    const now = (): number => performance.now() / 1000;
    // The subtitle size setting (Settings → Accessibility) applies to every subtitle, not only conversations: barks,
    // the narrator and the endings read it from <body data-subs>.
    const size = (): void => { document.body.dataset.subs = settings.get().subtitleSize; };
    size();
    const wraith = (id: string, chance: number): void => {
      if (this.talking || this.narrating || this.paused || Math.random() > chance || now() - this.wraithAt < WRAITH_CD) return;
      const b = BARKS.find(x => x.id === id);
      if (b && this.play(b)) this.wraithAt = now();
    };
    this.offs.push(
      events.on('level:enter', e => { this.district = e.name; this.bag = []; this.nextAmbient = now() + 20 + Math.random() * 15; }),
      events.on('state:enter', e => { if (e.state !== 'game') this.district = null; }),
      events.on('dialogue:start', () => { this.talking = true; this.hide(); }),
      events.on('dialogue:end', () => { this.talking = false; this.nextAmbient = Math.max(this.nextAmbient, now() + 15); }),
      events.on('pause:change', e => { this.paused = e.paused; }),
      events.on('narration:line', () => { this.narrating = true; this.hide(); }),
      events.on('narration:end', () => { this.narrating = false; this.nextAmbient = Math.max(this.nextAmbient, now() + 12); }),
      events.on('encounter:start', () => { this.combat = true; this.houndsSaid = false; wraith('wraith.wardens', 0.35); }),
      events.on('encounter:end', () => { this.combat = false; }),
      events.on('hit:parry', () => wraith('wraith.parry', 0.35)),
      events.on('combat:impact', e => { if (e.kill) wraith('wraith.strike', 0.2); }),
      events.on('hit:shockwave', () => wraith('wraith.shockwave', 0.4)),
      events.on('player:dash', () => wraith('wraith.dash', 0.05)),
      events.on('player:vault', () => wraith('wraith.vault', 0.08)),
      events.on('player:glide', e => { if (e.on) wraith('wraith.glide', 0.15); }),
      events.on('player:respawn', () => wraith('wraith.resync', 0.6)),
      events.on('player:hit', e => { if (e.damage >= 10) wraith('wraith.hurt', 0.25); }),
      events.on('hit:land', e => { if (e.kind === 'player' && !this.houndsSaid && e.by?.includes('hound')) { this.houndsSaid = true; wraith('wraith.hounds', 0.6); } }),
      events.on('settings:change', e => { if (e.key === 'subtitleSize' || e.key === '*') size(); }),
      // A voiced line outside a conversation and outside the bark list (HOLLOW's cold open) still gets its subtitle.
      events.on('subtitle', e => this.show(e.speaker, e.line, e.seconds)),
      events.on('ambience:chime', () => { if (this.district === 'glass') window.setTimeout(() => this.ambient('broadcast'), 3200); })
    );
    this.timer = window.setInterval(() => { if (now() >= this.nextAmbient) { this.ambient(); this.nextAmbient = now() + 28 + Math.random() * 30; } }, 1000);
  }

  /** A district bark whose conditions hold (optionally only from one speaker). */
  private ambient(only?: string): void {
    if (!this.district || this.talking || this.narrating || this.paused || this.combat) return;
    const pool = BARKS.filter(b => b.district === this.district && (!only || b.speaker === only) && holds(b.when));
    if (!pool.length) return;
    if (!this.bag.length || !pool.some(b => this.bag.includes(b.id))) this.bag = pool.map(b => b.id).sort(() => Math.random() - 0.5);
    const id = this.bag.find(x => pool.some(b => b.id === x))!;
    this.bag = this.bag.filter(x => x !== id);
    this.play(pool.find(b => b.id === id)!);
  }

  private play(b: Bark): boolean {
    const level = b.speaker === 'wraith' ? 0.9 : b.speaker === 'broadcast' ? 0.55 : 0.5;
    const dur = voice.bark(b.speaker, b.line, level);
    if (dur === null) return false;
    this.last = b;
    events.emit('bark', { id: b.id, speaker: b.speaker, line: b.line });
    this.show(b.speaker, b.line, dur);
    return true;
  }

  /** Show one attributed subtitle for `seconds` (plus a beat to finish reading). */
  private show(speaker: string, line: string, seconds: number): void {
    this.el.replaceChildren();
    const who = document.createElement('span'); who.className = 'bark-who'; who.textContent = NAMES[speaker] ?? speaker.toUpperCase();
    const txt = document.createElement('span'); txt.className = 'bark-text'; txt.textContent = line;
    this.el.append(who, txt);
    this.el.classList.add('on');
    window.clearTimeout(this.hideTimer);
    this.hideTimer = window.setTimeout(() => this.hide(), (Math.max(seconds, line.split(/\s+/).length / 3) + 1.2) * 1000);
  }

  private hide(): void { this.el.classList.remove('on'); }

  dispose(): void { for (const o of this.offs) o(); this.offs.length = 0; window.clearInterval(this.timer); window.clearTimeout(this.hideTimer); this.el.remove(); }
}
