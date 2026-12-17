// Line icons for HUD and tree targets: one 24-unit grid, one 1.5 stroke, square caps. Never mixed widths.
window.ICON = {
  dash: 'M3 12h12M11 7l5 5-5 5M19 6v12',
  strike: 'M5 19L19 5M14 5h5v5',
  parry: 'M12 3l7 3v6c0 4-3 7-7 9-4-2-7-5-7-9V6z',
  wave: 'M2 12h3m14 0h3M6 12a6 6 0 0 1 12 0M9 12a3 3 0 0 1 6 0',
  echo: 'M12 12m-2 0a2 2 0 1 0 4 0a2 2 0 1 0 -4 0M5 12a7 7 0 0 1 14 0M2 12a10 10 0 0 1 20 0',
  step: 'M6 20l4-16M14 20l4-16M4 12h16',
  over: 'M13 2L5 14h6l-1 8 8-12h-6z',
  glide: 'M2 14l10-6 10 6M7 11v6M17 11v6',
  insight: 'M12 2l2.5 7.5L22 12l-7.5 2.5L12 22l-2.5-7.5L2 12l7.5-2.5z',
  recall: 'M4 12a8 8 0 1 0 3-6.2M4 4v4h4M12 8v4l3 2'
};
window.icon = (name, size = 24, color = 'currentColor') =>
  `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="1.5" stroke-linecap="square" stroke-linejoin="miter"><path d="${ICON[name]}"/></svg>`;
