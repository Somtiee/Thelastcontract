// The edit decision lists (Prompt 12). One beat grid (the score's own tempo, 84 BPM) drives cuts, captions, music
// modes and SFX, so picture and sound cannot drift. Every `shot` is a capture in marketing/raw/<shot>/ made from the
// real game (see capture.mjs); `card` entries are title cards (text only, counted against the card budget).
export const BPM = 84;
export const FPS = 60;
export const BEAT = 60 / BPM;
export const frameOf = beat => Math.round(beat * BEAT * FPS);

// caption: lower-third text in Inter (white, soft shadow). card: full-frame title card in Cormorant.
const MASTER = [
  { beats: 8, shot: 'S01', from: 0, caption: 'IT NEVER STOPS RAINING IN VEYRA.' },
  { beats: 4, shot: 'S02', from: 0, caption: 'THE DIRECTORATE OWNS THE GLASS.' },
  { beats: 4, shot: 'S03', from: 0, caption: 'THE DOMINION OWNS THE DARK.' },
  { beats: 4, shot: 'D00', from: 0 },
  { beats: 4, shot: 'D01', from: 0 },
  { beats: 4, shot: 'D02', from: 0 },
  { beats: 4, shot: 'D03', from: 0 },
  { beats: 2, card: 'FIVE CONTRACTS.', hit: 'music.reveal' },
  { beats: 3, shot: 'D04', from: 0, zoom: [320, 180, 1280] },
  { beats: 3, shot: 'D05', from: 0 },
  { beats: 3, shot: 'D06', from: 0 },
  { beats: 3, shot: 'D07', from: 0 },
  { beats: 2, card: 'ONE CITY.', hit: 'music.reveal' },
  { beats: 3, shot: 'S04', from: 0, mode: 'combat' },
  { beats: 2, shot: 'S05', from: 105 },   // glide only: the camera crowds the parapet on the vault (f75-95)
  { beats: 3, shot: 'S06', from: 'parry-70' },
  { beats: 3, shot: 'S07', from: 20 },
  { beats: 3, shot: 'S08', from: 30 },
  { beats: 2, card: 'NO INNOCENT DECISIONS.', hit: 'music.reveal', mode: 'explore' },
  { beats: 1.5, shot: 'D08a', from: 0, zoom: [480, 270, 960], hit: 'contract.stamp' },
  { beats: 1.5, shot: 'D08b', from: 0, zoom: [480, 270, 960], hit: 'contract.stamp' },
  { beats: 1.5, shot: 'D08c', from: 0, zoom: [480, 270, 960], hit: 'contract.stamp' },
  { beats: 3.5, shot: 'D09', from: 0, redact: true, zoom: [320, 180, 1280], caption: 'THERE IS A SIXTH FILE.', hit: 'finale.reveal' },
  { beats: 3, shot: 'S10', from: 0, mode: 'title' },
  { beats: 4, title: 'T01', hit: 'music.reveal', thunder: true },
  { beats: 3, cta: true }
];

const SOCIAL = [
  { beats: 6, shot: 'S01', from: 86, caption: 'IT NEVER STOPS RAINING IN VEYRA.' },
  { beats: 3, shot: 'S02', from: 20 },
  { beats: 3, shot: 'S03', from: 20 },
  { beats: 4, shot: 'D03', from: 0, mode: 'explore' },
  { beats: 2, card: 'FIVE CONTRACTS.', hit: 'music.reveal' },
  { beats: 3, shot: 'D04', from: 0, zoom: [320, 180, 1280] },
  { beats: 3, shot: 'D05', from: 0 },
  { beats: 2, shot: 'S04', from: 20, mode: 'combat' },
  { beats: 2, shot: 'S05', from: 105 },
  { beats: 2, shot: 'S06', from: 'parry-50' },
  { beats: 2, shot: 'S07', from: 26 },
  { beats: 2, shot: 'S08', from: 44 },
  { beats: 2, card: 'NO INNOCENT DECISIONS.', hit: 'music.reveal', mode: 'explore' },
  { beats: 3, shot: 'D09', from: 0, redact: true, zoom: [320, 180, 1280], caption: 'THERE IS A SIXTH FILE.', hit: 'finale.reveal' }
];
const SOCIAL_END = [
  { beats: 3, title: 'T01', hit: 'music.reveal', thunder: true, mode: 'title' },
  { beats: 3, cta: true }
];

// The Meshy segment: what Meshy made, shown as it is (the job thumbnails Meshy returned) and in the live game.
const MESHY = [
  { beats: 4, meshyGrid: true, caption: '17 MESHY MODELS: HERO, ENEMIES, STREETS, SKYLINE.' },
  { beats: 4, shot: 'S09', from: 0, caption: 'MESHY PROPS, PLACED AND COLLIDABLE IN THE LIVE GAME.' },
  { beats: 3, shot: 'S07', from: 40, caption: 'MESHY ENEMY BODIES, IN REAL COMBAT.' },
  { beats: 3, shot: 'S04', from: 40, caption: 'WRAITH: MESHY MESH AND TEXTURE, RIGGED IN CODE.' }
];

export const CUTS = {
  master: { name: 'crownfall_trailer_master_1080p60', segments: MASTER },
  social: { name: 'crownfall_trailer_social', segments: [...SOCIAL, ...SOCIAL_END] },
  meshy: { name: 'crownfall_trailer_meshy', segments: [...SOCIAL, ...MESHY, ...SOCIAL_END] }
};

export const CTA = { line1: 'PLAY FREE IN YOUR BROWSER', line2: 'OPENGAME · GAME JAM #1', line3: 'opengame.io/g/w49dmq8uia' };

// Grade (applied in edit.mjs to captured 3D shots only, never to UI/dialogue shots): the game's night scenes sit very
// low; a lift on the shadows keeps them readable on a phone. Lighter on the already lit shots.
export const GRADE = {
  default: "curves=all='0/0 0.2/0.27 0.6/0.68 1/1',eq=saturation=1.08",
  dark: "curves=all='0/0 0.2/0.36 0.6/0.78 1/1',eq=saturation=1.2",
  darkShots: ['S02', 'S03', 'S09']
};
