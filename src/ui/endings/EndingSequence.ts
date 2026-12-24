// Tier 1 ending sequence (Prompt 09, bible §6.2/§6.4). A DOM overlay with the Spire light wash as a
// full-screen gradient, the ending title, cast-state-filtered narration lines, then the epilogue cards
// and City Ledger. This is DOM-only — Tier 2 (authored camera paths in engine) is the §14.4 cut-line
// for this prompt if time is tight. The music cue is emitted as `ending:start` for Prompt 10 to pick up.

import { voice } from '../../audio/Voice';
import './endings.css';
import { h, prefersReducedMotion, button } from '../kit';
import { events } from '../../core/Events';
import { narrative } from '../../narrative/Store';
import { endingSequence, epilogueCards } from '../../narrative/Endings';
import { unlockFromEnding } from '../../book/unlocks';
import type { EndingId } from '../../core/Save';

const LIGHT_BG: Record<EndingId, string> = {
  A: 'linear-gradient(180deg, #050810 0%, #0e1324 40%, #2a2f44 70%, #c8d6f0 100%)',
  B: 'linear-gradient(180deg, #0b0407 0%, #22080f 40%, #4c0e17 70%, #c33a4a 100%)',
  C: 'linear-gradient(180deg, #030308 0%, #0a1420 35%, #1c3348 65%, #ffd089 100%)'
};
const LIGHT_LABEL: Record<EndingId, string> = { A: 'white', B: 'crimson', C: 'three lights' };

export async function playEndingSequence(id: EndingId): Promise<void> {
  const seq = endingSequence(id);
  events.emit('ending:start', { id });
  narrative.recordEnding(id);
  unlockFromEnding(id);

  const root = h('div', { class: `endseq endseq-${id.toLowerCase()}`, role: 'dialog', 'aria-label': `Ending ${id}` });
  root.style.background = LIGHT_BG[id];
  document.body.append(root);

  const title = h('div', { class: 'endseq-title' }, h('span', { class: 'endseq-letter' }, id), h('span', { class: 'endseq-name' }, seq.title));
  const hint = h('div', { class: 'endseq-hint' }, `Spire light: ${LIGHT_LABEL[id]}`);
  root.append(title, hint);

  const body = h('div', { class: 'endseq-body' });
  root.append(body);

  const calm = prefersReducedMotion();
  requestAnimationFrame(() => root.classList.add('in'));
  await wait(calm ? 0 : 600);

  // Narration text — three short lines, one at a time.
  for (const line of seq.text) {
    const p = h('p', { class: 'endseq-narration' }, line);
    body.append(p);
    requestAnimationFrame(() => p.classList.add('in'));
    const d = voice.say('narrator', line);
    await wait(calm ? 0 : Math.max(1100, (d ?? 0) * 1000 + 250));
  }

  // Cast-state-filtered spoken lines.
  const lines = h('ul', { class: 'endseq-lines' });
  body.append(lines);
  for (const l of seq.lines) {
    const li = h('li', { class: `endseq-line sp-${l.speaker}${l.radio ? ' radio' : ''}` },
      h('span', { class: 'sp' }, l.speaker.toUpperCase()),
      h('span', { class: 'ln' }, l.line));
    lines.append(li);
    requestAnimationFrame(() => li.classList.add('in'));
    const d = voice.say(l.speaker, l.line, { radio: !!l.radio });
    await wait(calm ? 0 : Math.max(900, (d ?? 0) * 1000 + 300));
  }

  // One tap to continue to the epilogue.
  await oneTap(root, 'Continue to the epilogue');
  voice.stop();

  // Epilogue cards.
  await playEpilogue(root);

  // City Ledger.
  await playLedger(root);

  // Credits.
  await playCredits(root);

  events.emit('ending:end', { id });
  root.classList.remove('in'); root.classList.add('out');
  await wait(calm ? 0 : 400);
  root.remove();
}

async function playEpilogue(root: HTMLElement): Promise<void> {
  const cards = epilogueCards(narrative.state());
  const stage = h('div', { class: 'endseq-epilogue' }, h('h2', { class: 'endseq-sub' }, 'The Veyra Ledger — epilogue'));
  const calm = prefersReducedMotion();
  root.append(stage);
  for (const c of cards) {
    const card = h('div', { class: `epilogue-card epilogue-${c.resolution.toLowerCase()}` },
      h('div', { class: 'epilogue-head' }, h('span', { class: 'epilogue-who' }, c.person.toUpperCase()), h('span', { class: 'epilogue-stamp' }, stampFor(c.resolution))),
      h('p', { class: 'epilogue-text' }, c.text)
    );
    stage.append(card);
    requestAnimationFrame(() => card.classList.add('in'));
    await wait(calm ? 0 : 400);
  }
  await oneTap(root, 'Continue to the Ledger');
  stage.classList.add('out');
  await wait(calm ? 0 : 300);
  stage.remove();
}

async function playLedger(root: HTMLElement): Promise<void> {
  const s = narrative.state();
  const stage = h('div', { class: 'endseq-ledger' },
    h('h2', { class: 'endseq-sub' }, 'The City Ledger'),
    h('dl', { class: 'ledger-list' },
      kv('Directorate', String(s.rep.directorate)),
      kv('Dominion', String(s.rep.dominion)),
      kv('Public', String(s.rep.public)),
      kv('Testimonies', String(s.testimony.length)),
      kv('Clues', `${s.clues.length} / 12`),
      kv('Abilities', String(s.unlockedAbilities.length)),
      kv('Play time', fmtTime(s.playtimeMs)),
      kv('Endings discovered', `${s.endingsSeen.length} / 3`)
    )
  );
  root.append(stage);
  const calm = prefersReducedMotion();
  requestAnimationFrame(() => stage.classList.add('in'));
  await wait(calm ? 0 : 500);
  await oneTap(root, 'Credits');
  stage.classList.add('out');
  await wait(calm ? 0 : 300);
  stage.remove();
}

async function playCredits(root: HTMLElement): Promise<void> {
  const stage = h('div', { class: 'endseq-credits' },
    h('h2', { class: 'endseq-sub' }, 'The Last Contract: Crownfall'),
    h('p', {}, 'Written and built by the creator, for OpenGame Jam #1.'),
    h('p', {}, 'Engine: Three.js + Vite + TypeScript.'),
    h('p', {}, 'Music, VO and VFX: Prompt 10.'),
    h('p', {}, 'Thank you for playing.')
  );
  root.append(stage);
  const calm = prefersReducedMotion();
  requestAnimationFrame(() => stage.classList.add('in'));
  await wait(calm ? 0 : 500);
  await oneTap(root, 'Return to title');
  stage.classList.add('out');
  await wait(calm ? 0 : 300);
  stage.remove();
}

function kv(k: string, v: string): HTMLElement {
  return h('div', { class: 'ledger-row' }, h('dt', {}, k), h('dd', {}, v));
}
function stampFor(r: string): string { return r === 'DELIVER' ? 'DELIVERED' : r === 'SURRENDER' ? 'SURRENDERED' : 'SHELTERED'; }
function fmtTime(ms: number): string {
  const s = Math.floor(ms / 1000), m = Math.floor(s / 60), sec = s % 60;
  return `${m}:${String(sec).padStart(2, '0')}`;
}
function wait(ms: number): Promise<void> { return new Promise(r => setTimeout(r, ms)); }
function oneTap(root: HTMLElement, label: string): Promise<void> {
  return new Promise(done => {
    const btn = button(label, { variant: 'primary' });
    btn.classList.add('endseq-continue');
    root.append(btn);
    const finish = () => { cleanup(); done(); };
    const key = (e: KeyboardEvent) => { if (e.key === ' ' || e.key === 'Enter' || e.key === 'e' || e.key === 'E') { e.preventDefault(); finish(); } };
    btn.addEventListener('click', finish);
    window.addEventListener('keydown', key, true);
    function cleanup() { btn.remove(); window.removeEventListener('keydown', key, true); }
  });
}
