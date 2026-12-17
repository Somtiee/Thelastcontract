#!/usr/bin/env node
// Builds the brand marks from OFL font outlines (no font needed at runtime):
//   public/brand/logo.svg, logo-horizontal.svg, logo-animated.svg, public/favicon.svg,
//   src/ui/brand/logo-animated.svg (raw import for the title), and the inline logo in index.html.
// Run: node tools/build-brand.mjs   (then tools/build-favicons.mjs for the PNGs)

import { readFile, writeFile, mkdir } from 'node:fs/promises';
import opentype from 'opentype.js';

const INK = '#EAF4FF';
const serif = opentype.parse((await readFile('tools/fonts-src/cormorant-garamond-latin-600-normal.woff')).buffer);
const sans = opentype.parse((await readFile('tools/fonts-src/inter-latin-500-normal.woff')).buffer);

/** Lay out text as one outline path. tracking is in em. Returns { d, width }. */
function textPath(font, text, size, tracking) {
  const glyphs = font.stringToGlyphs(text);
  const scale = size / font.unitsPerEm;
  let x = 0;
  const parts = [];
  glyphs.forEach((g, i) => {
    parts.push(g.getPath(x, 0, size).toPathData(2));
    x += g.advanceWidth * scale;
    const next = glyphs[i + 1];
    if (next) x += font.getKerningValue(g, next) * scale + tracking * size;
  });
  return { d: parts.join(''), width: x };
}

/** Fit text to a max width by shrinking the size. */
function fitted(font, text, size, tracking, maxW) {
  let t = textPath(font, text, size, tracking);
  if (t.width > maxW) { size *= maxW / t.width; t = textPath(font, text, size, tracking); }
  return { ...t, size };
}

// Headless crown, centred on (0,0) at its base. The centre peak is missing: a crown with no head.
const CROWN = 'M-84 0 L-96 -78 L-52 -34 L-28 -88 L-10 -46 M10 -46 L28 -88 L52 -34 L96 -78 L84 0 M-84 0 L84 0';
const CUT_Y = -40;   // the hairline that cuts the crown
const SLIP = 3;      // the part above the cut is slipped sideways, as if sliced

function crownGroup(id, { stroke = 1.6, anim = false } = {}) {
  const pl = anim ? ' pathLength="1" class="cr"' : '';
  return `
  <defs>
    <clipPath id="${id}-a"><rect x="-140" y="-120" width="280" height="${120 + CUT_Y - 1.6}"/></clipPath>
    <clipPath id="${id}-b"><rect x="-140" y="${CUT_Y + 1.6}" width="280" height="60"/></clipPath>
  </defs>
  <g fill="none" stroke="${INK}" stroke-width="${stroke}" stroke-linejoin="miter" stroke-miterlimit="10">
    <g clip-path="url(#${id}-a)"><path transform="translate(${SLIP} 0)" d="${CROWN}"${pl}/></g>
    <g clip-path="url(#${id}-b)"><path d="${CROWN}"${pl}/></g>
  </g>`;
}

function stacked(id, { anim = false } = {}) {
  const W = 1000;
  const top = fitted(sans, 'THE LAST CONTRACT', 30, 0.42, 640);
  const main = fitted(serif, 'CROWNFALL', 158, 0.05, 900);
  const tallY = 1.16;
  const css = anim ? `
  <style>
    .cr{stroke-dasharray:1;stroke-dashoffset:1;animation:cr 700ms cubic-bezier(.65,0,.35,1) forwards}
    .hl{transform-box:fill-box;transform-origin:50% 50%;transform:scaleX(0);animation:hl 520ms cubic-bezier(.2,.7,.1,1) 220ms forwards}
    .t1{opacity:0;animation:fd 420ms ease-out 480ms forwards}
    .t2{clip-path:inset(100% 0 0 0);animation:rv 600ms cubic-bezier(.2,.7,.1,1) 500ms forwards}
    @keyframes cr{to{stroke-dashoffset:0}}
    @keyframes hl{to{transform:scaleX(1)}}
    @keyframes fd{to{opacity:1}}
    @keyframes rv{to{clip-path:inset(0 0 0 0)}}
    .done .cr,.done .hl,.done .t1,.done .t2{animation:none;stroke-dashoffset:0;transform:none;opacity:1;clip-path:none}
    @media (prefers-reduced-motion:reduce){.cr,.hl,.t1,.t2{animation:none;stroke-dashoffset:0;transform:none;opacity:1;clip-path:none}}
  </style>` : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} 440" role="img" aria-label="The Last Contract: Crownfall">${css}
  <g transform="translate(500 130)">${crownGroup(id, { anim })}</g>
  <line class="${anim ? 'hl' : ''}" x1="190" y1="${130 + CUT_Y}" x2="810" y2="${130 + CUT_Y}" stroke="${INK}" stroke-width="1.2" stroke-opacity=".85"/>
  <g class="${anim ? 't1' : ''}" fill="${INK}" fill-opacity=".78"><path transform="translate(${(W - top.width) / 2} 205)" d="${top.d}"/></g>
  <g class="${anim ? 't2' : ''}" fill="${INK}"><path transform="translate(${(W - main.width) / 2} 400) scale(1 ${tallY})" d="${main.d}"/></g>
</svg>
`;
}

function horizontal(id) {
  const top = fitted(sans, 'THE LAST CONTRACT', 26, 0.42, 560);
  const main = fitted(serif, 'CROWNFALL', 120, 0.05, 820);
  const W = 320 + Math.max(top.width, main.width) + 40;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${Math.ceil(W)} 240" role="img" aria-label="The Last Contract: Crownfall">
  <g transform="translate(140 166)">${crownGroup(id)}</g>
  <line x1="30" y1="${166 + CUT_Y}" x2="250" y2="${166 + CUT_Y}" stroke="${INK}" stroke-width="1.2" stroke-opacity=".85"/>
  <line x1="282" y1="40" x2="282" y2="200" stroke="${INK}" stroke-width="1" stroke-opacity=".35"/>
  <g fill="${INK}" fill-opacity=".78"><path transform="translate(320 78)" d="${top.d}"/></g>
  <g fill="${INK}"><path transform="translate(316 200) scale(1 1.16)" d="${main.d}"/></g>
</svg>
`;
}

// Favicon: the headless crown, white on black, drawn heavier so it survives 16–32 px.
const favicon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <rect width="64" height="64" fill="#07080C"/>
  <g transform="translate(32 46) scale(.30)" fill="none" stroke="#EAF4FF" stroke-width="9" stroke-linejoin="miter">
    <path d="${CROWN}"/>
  </g>
  <rect x="6" y="${46 + CUT_Y * 0.30 - 1.4}" width="52" height="2.8" fill="#07080C"/>
  <line x1="4" y1="${46 + CUT_Y * 0.30}" x2="60" y2="${46 + CUT_Y * 0.30}" stroke="#EAF4FF" stroke-width="1.1"/>
</svg>
`;

await mkdir('public/brand', { recursive: true });
await mkdir('src/ui/brand', { recursive: true });
await writeFile('public/brand/logo.svg', stacked('lg'));
await writeFile('public/brand/logo-horizontal.svg', horizontal('lh'));
const animated = stacked('la', { anim: true });
await writeFile('public/brand/logo-animated.svg', animated);
await writeFile('src/ui/brand/logo-animated.svg', animated);
await writeFile('public/favicon.svg', favicon);

// Inline the static logo into the offline first frame.
const html = await readFile('index.html', 'utf8');
const inline = stacked('lb', { anim: true }).replace('<svg ', '<svg class="logo-svg" aria-hidden="true" ').trim();
const marked = html.replace(/<!--LOGO-->[\s\S]*?<!--\/LOGO-->/, `<!--LOGO-->${inline}<!--/LOGO-->`);
if (marked === html && !html.includes('<!--LOGO-->')) throw new Error('index.html is missing <!--LOGO--> markers');
await writeFile('index.html', marked);
console.log('[brand] wrote logo.svg, logo-horizontal.svg, logo-animated.svg, favicon.svg; inlined logo into index.html');
