// Dev-only UI kit showcase (?dev=ui-kit). Imported only behind __DEV_HOOKS__, so production never ships it.
import { h, button, menuItem, paper, stamp, tabs, slider, toggle, select, keycap, hints, tooltip, toast, loadingCard, confirmModal, installUiScale } from './index';
import { inkWipe, rainDissolve } from './transitions';

export function showUiKit(): void {
  installUiScale();
  const cell = (label: string, ...kids: (Node | string)[]) => h('div', { class: 'sc-cell' }, h('div', { class: 'k-caps', text: label }), ...kids);
  const menu = h('ul', { class: 'k-menu' });
  ['Continue', 'New Game', 'Settings'].forEach((l, i) => { const li = menuItem(l, { id: String(i) }); if (i === 0) li.classList.add('is-active'); menu.append(li); });
  const t = tabs(['Graphics', 'Audio', 'Controls'], () => {});
  const load = loadingCard({ place: 'Old Veyra' });
  load.set(0.62, 'Streaming district');
  const tipBtn = tooltip(button('Hover me'), 'Tooltips sit on a hairline, never in a bubble.');
  const root = h('div', { class: 'k-root sc', id: 'ui-kit' },
    h('h1', { class: 'k-display', text: 'UI kit' }),
    h('div', { class: 'sc-grid' },
      cell('Buttons', h('div', { style: 'display:flex;gap:12px;flex-wrap:wrap' }, button('Default'), button('Primary', { variant: 'primary' }), button('Danger', { variant: 'danger' }), button('Disabled', { disabled: true }))),
      cell('Menu items', menu),
      cell('Keycaps & hints', h('div', {}, keycap('Esc'), ' ', keycap('Tab'), ' ', keycap('E')), hints([[['↑', '↓'], 'Select'], [['↵'], 'Confirm']])),
      cell('Tabs', t.el),
      cell('Slider', slider({ min: 0, max: 1, step: 0.05, value: 0.8, format: 'percent', label: 'Music', onInput: () => {} }).el),
      cell('Toggle', toggle({ value: true, label: 'Camera shake', onChange: () => {} }).el),
      cell('Select', select({ options: [{ value: 'low', label: 'Low' }, { value: 'medium', label: 'Medium' }, { value: 'high', label: 'High' }], value: 'medium', label: 'Quality', onChange: () => {} }).el),
      cell('Tooltip', tipBtn),
      cell('Stamp', h('div', { style: 'background:var(--c-paper);padding:24px' }, stamp('Sheltered'))),
      cell('Loading card', load.el),
      cell('Toast & modal & transitions', h('div', { style: 'display:flex;gap:12px;flex-wrap:wrap' },
        button('Rep toast', { onClick: () => { toast('Directorate', { color: 'var(--c-directorate)', dir: 'up' }); toast('Public trust', { color: 'var(--c-public)', dir: 'down' }); } }),
        button('Confirm', { onClick: () => void confirmModal({ title: 'Quit to title?', body: 'Progress since the last checkpoint is lost.', confirm: 'Quit', cancel: 'Stay', danger: true }) }),
        button('Ink wipe', { onClick: async () => { const c = await inkWipe('cover'); await inkWipe('reveal', 560, c); } }),
        button('Rain dissolve', { onClick: async () => { const c = await rainDissolve('cover'); await rainDissolve('reveal', 720, c); } }))),
    ),
    h('div', { style: 'max-width:560px;margin-top:32px' }, paper({ file: 'File 001 · Old Veyra', title: 'Dr. Sera Venn', body: ['The Architect. Hiding in the flooded basement of the Civic Records Hall.', h('p', { class: 'k-typed', text: 'LAST SEEN 02:14 · SEL FOOTBRIDGE · TENANTS OWE HER POWER' })], stampText: 'Delivered' })));
  const css = h('style', { text: `
    .sc{position:fixed;inset:0;z-index:50;overflow:auto;background:var(--c-black);padding:48px 64px}
    .sc-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(340px,1fr));gap:32px 48px;margin-top:24px}
    .sc-cell{display:flex;flex-direction:column;gap:14px;padding-top:12px;border-top:1px solid var(--c-hair)}` });
  document.body.append(css, root);
}
