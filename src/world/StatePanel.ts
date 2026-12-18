// A floating dev panel to toggle district state anchors from the browser or from a Playwright test. Open it with
// ?dev=state (the main.ts dev switch) or by calling installStatePanel(play) from the capture hooks. It calls the
// StateAnchors setters directly; Prompt 09's logic plugs into the same anchors from narrative/.

import type { StateAnchors } from './StateAnchors';

export function installStatePanel(anchors: StateAnchors, host = document.body): () => void {
  const el = document.createElement('div');
  el.id = 'state-panel';
  el.className = 'k-root';
  Object.assign(el.style, {
    position: 'fixed', top: '12px', right: '12px', padding: '10px 12px', zIndex: '100',
    background: 'rgba(14,16,22,0.88)', color: '#eaf4ff', font: '12px/1.4 Inter, system-ui, sans-serif',
    border: '1px solid rgba(127,216,255,0.3)', borderRadius: '6px', pointerEvents: 'auto', maxWidth: '280px'
  });
  el.innerHTML = `
    <div style="font-weight:600;letter-spacing:.08em;text-transform:uppercase;font-size:11px;color:#7fd8ff;margin-bottom:8px">District state</div>
    <div class="row"><button data-k="lamps-on">Lamps on</button><button data-k="lamps-off">Lamps off</button></div>
    <div class="row"><button data-k="lantern-magenta">Lantern magenta</button><button data-k="lantern-cyan">Lantern cyan</button><button data-k="lantern-amber">Lantern amber</button></div>
    <div class="row"><button data-k="posters-ivo">Posters: Ivo</button><button data-k="posters-wanted">Wanted</button><button data-k="posters-propaganda">Propaganda</button></div>
    <div class="row"><button data-k="patrols-0">Patrols 0</button><button data-k="patrols-1">1</button><button data-k="patrols-2">2</button></div>
    <div class="row"><button data-k="bc-propaganda">BC Propaganda</button><button data-k="bc-rusk">Rusk resigns</button><button data-k="bc-lucien">Lucien</button><button data-k="bc-ivo">Ivo</button></div>
  `;
  for (const b of el.querySelectorAll('button')) {
    (b as HTMLButtonElement).style.cssText = 'margin:2px;padding:4px 6px;font-size:11px;background:#1a1f2a;border:1px solid #2a3240;color:#dfeeff;border-radius:3px;cursor:pointer';
  }
  for (const r of el.querySelectorAll('.row')) {
    (r as HTMLElement).style.cssText = 'display:flex;flex-wrap:wrap;margin-bottom:4px';
  }
  host.appendChild(el);
  const onClick = (ev: Event) => {
    const b = ev.target as HTMLElement;
    if (b.tagName !== 'BUTTON') return;
    const k = b.dataset.k!;
    if (k === 'lamps-on') anchors.setLamps(true);
    else if (k === 'lamps-off') anchors.setLamps(false);
    else if (k === 'lantern-magenta') anchors.setLanternHex(0xFF3D8B);
    else if (k === 'lantern-cyan') anchors.setLanternHex(0x7FD8FF);
    else if (k === 'lantern-amber') anchors.setLanternHex(0xFFB547);
    else if (k === 'posters-ivo') anchors.setPostersVariant('ivo');
    else if (k === 'posters-wanted') anchors.setPostersVariant('wanted');
    else if (k === 'posters-propaganda') anchors.setPostersVariant('propaganda');
    else if (k === 'patrols-0') anchors.setPatrolDensity(0);
    else if (k === 'patrols-1') anchors.setPatrolDensity(1);
    else if (k === 'patrols-2') anchors.setPatrolDensity(2);
    else if (k === 'bc-propaganda') anchors.setBroadcast('propaganda');
    else if (k === 'bc-rusk') anchors.setBroadcast('rusk_resigns');
    else if (k === 'bc-lucien') anchors.setBroadcast('lucien_address');
    else if (k === 'bc-ivo') anchors.setBroadcast('ivo_broadcast');
  };
  el.addEventListener('click', onClick);
  return () => { el.removeEventListener('click', onClick); el.remove(); };
}
