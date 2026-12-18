// Interactables: anything the player can use with E (read, open, talk). The nearest valid one in view gets an
// on-screen prompt built from the UI kit ("E — Read"). Prompt 07's NPC talk and Prompt 05's props register here.

import * as THREE from 'three';
import { events } from '../core/Events';
import { keycap } from '../ui/kit';

export interface Interactable {
  id: string;
  /** The verb shown after the key, e.g. "Read", "Open", "Talk". */
  prompt: string;
  /** World position of the thing (where the prompt's distance is measured to). */
  position: THREE.Vector3;
  /** Metres from the player's chest. Default 2. */
  range?: number;
  enabled?: () => boolean;
  onInteract: () => void;
}

const _frustum = new THREE.Frustum();
const _m = new THREE.Matrix4();
const _v = new THREE.Vector3();

export class Interactions {
  private items = new Map<string, Interactable>();
  private focused: Interactable | null = null;
  readonly el: HTMLElement;
  private label: HTMLElement;

  constructor(parent: HTMLElement = document.body) {
    this.el = document.createElement('div');
    this.el.id = 'interact-prompt';
    this.el.className = 'k-root';
    this.el.setAttribute('role', 'status');
    this.el.setAttribute('aria-live', 'polite');
    this.label = document.createElement('span');
    this.label.className = 'ip-label';
    const dash = document.createElement('span');
    dash.className = 'ip-dash';
    dash.textContent = '—';
    this.el.append(keycap('E'), dash, this.label);
    parent.appendChild(this.el);
  }

  register(it: Interactable): () => void {
    this.items.set(it.id, it);
    return () => { this.items.delete(it.id); if (this.focused?.id === it.id) this.setFocus(null); };
  }

  current(): string | null { return this.focused?.id ?? null; }

  /** Pick the nearest enabled interactable within range and inside the camera's view. */
  update(chest: THREE.Vector3, camera: THREE.PerspectiveCamera): void {
    _m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    _frustum.setFromProjectionMatrix(_m);
    let best: Interactable | null = null, bestD = Infinity;
    for (const it of this.items.values()) {
      if (it.enabled && !it.enabled()) continue;
      const d = _v.copy(it.position).distanceTo(chest);
      if (d > (it.range ?? 2) || d >= bestD) continue;
      if (!_frustum.containsPoint(it.position)) continue;
      best = it; bestD = d;
    }
    if (best !== this.focused) this.setFocus(best);
  }

  private setFocus(it: Interactable | null): void {
    this.focused = it;
    this.el.classList.toggle('on', !!it);
    if (it) this.label.textContent = it.prompt;
    events.emit('interact:focus', { id: it?.id ?? null });
  }

  /** E pressed: use the focused interactable. */
  use(): boolean {
    const it = this.focused;
    if (!it) return false;
    events.emit('interact:use', { id: it.id });
    it.onInteract();
    return true;
  }

  dispose(): void { this.items.clear(); this.el.remove(); }
}
