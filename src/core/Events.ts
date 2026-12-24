// Typed event bus. One owner; later prompts add event types here.

export type Surface = 'concrete' | 'metal' | 'water' | 'wood' | 'glass';

export type EventMap = {
  // Lifecycle
  'state:enter': { state: string };
  'city:dressed': { district: string; props: number };
  'state:exit': { state: string };
  'pause:change': { paused: boolean; reason: 'menu' | 'host' | 'focus' | 'pointerlock' };
  'ready': { at: number };

  // Input
  'input:action': { action: string; pressed: boolean };
  'input:pointerlock': { locked: boolean; refused?: boolean };

  // Resize
  'viewport:resize': { width: number; height: number; dpr: number };

  // Settings / save
  'settings:change': { key: string; value: unknown };
  'save:write': { key: string };
  'save:read': { key: string; found: boolean };

  // Narrative (stubs for later prompts to extend)
  'rep:change': { faction: 'directorate' | 'dominion' | 'public'; delta: number; total: number };
  'contract:resolved': { id: string; resolution: 'DELIVER' | 'SURRENDER' | 'SHELTER'; label?: string };
  // Prompt 08: emitted after the stamp animation and before the next contract loads.
  'contract:consequences': { id: string };
  // Prompt 08: diegetic dressing hooks applied by applyContractConsequences. World dressing and Hollow List
  // panels subscribe. The payload names are intentionally opaque strings so Prompt 09 can widen the vocabulary.
  'world:apply': { contract: string; change: string };
  'broadcast:message': { source: 'directorate' | 'dominion' | 'public' | 'hollow'; text: string };
  // Prompt 09: C006 reveal moment — audio and the Hollow List listen for this.
  'finale:reveal': { at: number };
  // Prompt 09: ending sequence lifecycle. Music (Prompt 10) and the City Ledger listen for these.
  'ending:start': { id: 'A' | 'B' | 'C' };
  'ending:end': { id: 'A' | 'B' | 'C' };
  // Prompt 10: audio lifecycle. The first user gesture starts the AudioContext and emits this.
  'audio:started': { at: number };
  'level:enter': { name: string };
  'ambience:chime': { at: number };
  'bark': { id: string; speaker: string; line: string };
  'narration:line': { id: string; line: string; seconds: number };
  'narration:end': { id: string };
  'subtitle': { speaker: string; line: string; seconds: number };
  'ending:reached': { id: 'A' | 'B' | 'C' };

  // Gameplay (stubs for later prompts to extend)
  'player:hit': { source: string; damage: number };
  'player:death': { at: number };
  // Movement (Prompt 04). Prompt 10's audio hooks these; nothing else should play sound for them.
  'player:footstep': { surface: Surface; foot: 'L' | 'R'; speed: number };
  'player:jump': { at: number };
  'player:land': { surface: Surface; impact: number };
  'player:dash': { at: number; from: [number, number, number]; dir: [number, number, number] };
  'player:vault': { height: number };
  'player:glide': { on: boolean };
  'player:splash': { at: [number, number, number]; strength: number };
  'interact:focus': { id: string | null };
  'interact:use': { id: string };

  // Perf
  'perf:toggle': { on: boolean };

  // UI (the audio manager in Prompt 10 subscribes to ui:sound; until then it is silent)
  'ui:sound': { kind: 'focus' | 'confirm' | 'back' | 'toggle' | 'start' | 'error' };
  'ui:screen': { screen: 'title' | 'settings' | 'credits' | 'archives'; open: boolean };

  // Combat (Prompt 06). Pure value payloads; three.js types stay out of the bus.
  'fx:spark': { at: [number, number, number]; count: number };
  'fx:ring': { at: [number, number, number] };
  'hit:land': { who: string; kind: 'player' | 'enemy'; damage: number; at: [number, number, number]; by?: string };
  'hit:parry': { who: string };
  'hit:shockwave': { at: [number, number, number]; count: number };
  'combat:swing': { name: string; heavy: boolean };
  'combat:impact': { at: [number, number, number]; step: number; heavy: boolean; kill: boolean; kind: string };
  'combat:whiff': { step: number; heavy: boolean };
  'enemy:defeated': { kind: string; at: [number, number, number] };
  'player:integrity': { value: number; max: number };
  'player:resonance': { value: number; max: number };
  'player:defeat': { at: number };
  'player:respawn': { at: number };
  'echo:ping': { at: number; radius: number };
  'rep:pulse': { faction: 'directorate' | 'dominion' | 'public'; dir: 'up' | 'down' };
  // Mara's duel (Prompt 08): hits land on her harness-field shell, never her body; she yields at 50 % integrity.
  'duel:hit': { target: 'field' | 'body'; damage: number; hp: number; max: number };
  'duel:yield': { at: [number, number, number] };

  // Missions / encounters.
  'mission:step': { contract: string; step: string; objective: string; marker: string | null };
  'mission:complete': { contract: string };
  'mission:flag': { key: string; value: boolean };
  'encounter:start': { id: string; arena: string };
  'encounter:end': { id: string; win: boolean };
  'insight:gain': { total: number; reason: string };

  // Dialogue (Prompt 07): one runner; the UI and later prompts listen.
  'dialogue:start': { id: string; node: string };
  'dialogue:line': { id: string; node: string; speaker: string; radio: boolean; vo: string | null };
  'dialogue:choice': { id: string; node: string; choice: string; tone: string };
  'dialogue:cue': { id: string; node: string; cue: string };
  'dialogue:end': { id: string; node: string; skipped: boolean };

  // Misc
  'notice': { text: string; ms?: number };
};

type Listener<K extends keyof EventMap> = (payload: EventMap[K]) => void;

export class EventBus {
  private listeners = new Map<keyof EventMap, Set<Listener<any>>>();

  on<K extends keyof EventMap>(event: K, fn: Listener<K>): () => void {
    let set = this.listeners.get(event);
    if (!set) { set = new Set(); this.listeners.set(event, set); }
    set.add(fn as Listener<any>);
    return () => set!.delete(fn as Listener<any>);
  }

  once<K extends keyof EventMap>(event: K, fn: Listener<K>): () => void {
    const off = this.on(event, (p) => { off(); fn(p); });
    return off;
  }

  emit<K extends keyof EventMap>(event: K, payload: EventMap[K]): void {
    const set = this.listeners.get(event);
    if (!set) return;
    for (const fn of Array.from(set)) {
      try { (fn as Listener<K>)(payload); } catch (e) { console.error('[events]', event, e); }
    }
  }

  clear(): void { this.listeners.clear(); }
}

export const events = new EventBus();
