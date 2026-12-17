// Settings screen, generated from SETTINGS_SCHEMA. Keyboard: ↑↓ rows, ←→ change, Enter toggles,
// Q/E or Tab switch tabs, Esc goes back. Every change is saved at once.
import { settings, SETTINGS_SCHEMA, SETTINGS_DEFAULTS, type SettingGroup, type Settings } from '../../core/Settings';
import { bindingList } from '../../core/Input';
import { h, tabs, slider, toggle, select, button, hints, keycap, sound, confirmModal, type Control } from '../kit';

const GROUPS: { id: SettingGroup; label: string }[] = [
  { id: 'graphics', label: 'Graphics' },
  { id: 'audio', label: 'Audio' },
  { id: 'controls', label: 'Controls' },
  { id: 'accessibility', label: 'Accessibility' }
];

export class SettingsScreen {
  readonly el: HTMLElement;
  private body: HTMLElement;
  private rows: { row: HTMLElement; control: Control }[] = [];
  private active = 0;
  private tabApi: ReturnType<typeof tabs>;
  private modal = false;

  constructor(private onBack: () => void) {
    this.tabApi = tabs(GROUPS.map(g => g.label), () => this.renderTab());
    this.body = h('div', { class: 'k-screen-body settings-body' });
    const back = button('Back', { onClick: () => this.back() });
    const reset = button('Reset to defaults', { onClick: () => void this.reset() });
    this.el = h('section', { class: 'k-screen k-root settings', id: 'settings-screen', role: 'dialog', 'aria-label': 'Settings' },
      h('header', { class: 'k-screen-head' }, h('h1', { class: 'k-screen-title', text: 'Settings' }), h('span', { class: 'k-mono', text: 'Saved automatically' })),
      this.tabApi.el,
      this.body,
      h('footer', { class: 'k-screen-foot' },
        hints([[['Q', 'E'], 'Tab'], [['↑', '↓'], 'Select'], [['←', '→'], 'Change'], [['Esc'], 'Back']]),
        h('div', { style: 'display:flex;gap:12px' }, reset, back)));
    this.renderTab();
    window.addEventListener('keydown', this.key, { passive: false });
  }

  dispose(): void {
    window.removeEventListener('keydown', this.key);
    this.el.remove();
  }

  private back(): void { settings.save(); sound('back'); this.onBack(); }

  private async reset(): Promise<void> {
    this.modal = true;
    const ok = await confirmModal({ title: 'Reset all settings?', body: 'Every setting returns to its default. Your save is not touched.', confirm: 'Reset', cancel: 'Cancel' });
    this.modal = false;
    if (!ok) return;
    settings.replace({ ...SETTINGS_DEFAULTS });
    settings.save();
    this.renderTab();
  }

  private change<K extends keyof Settings>(key: K, value: Settings[K]): void {
    settings.set(key, value);
    settings.save();
  }

  private renderTab(): void {
    const group = GROUPS[this.tabApi.index()]!.id;
    const s = settings.get();
    this.body.innerHTML = '';
    this.rows = [];
    for (const f of SETTINGS_SCHEMA.filter(x => x.group === group)) {
      let control: Control;
      if (f.kind === 'slider') control = slider({ min: f.min, max: f.max, step: f.step, value: s[f.key] as number, format: f.format, label: f.label, onInput: v => this.change(f.key, v as never) });
      else if (f.kind === 'toggle') control = toggle({ value: s[f.key] as boolean, label: f.label, onChange: v => this.change(f.key, v as never) });
      else control = select({ options: f.options, value: s[f.key] as string | number, label: f.label, onChange: v => this.change(f.key, v as never) });
      const row = h('div', { class: 'k-row', 'data-key': f.key }, h('span', { class: 'k-row-label', text: f.label }), control.el);
      const i = this.rows.length;
      row.addEventListener('mouseenter', () => this.setActive(i));
      this.rows.push({ row, control });
      this.body.append(row);
    }
    if (group === 'controls') {
      this.body.append(h('h2', { class: 'k-caps settings-sub', text: 'Key bindings' }));
      const list = h('div', { class: 'settings-binds' });
      for (const b of bindingList()) list.append(h('div', { class: 'settings-bind' }, h('span', { text: b.label }), h('span', { class: 'settings-keys' }, ...b.keys.map(keycap))));
      this.body.append(list, h('p', { class: 'k-mono settings-note', text: 'Fixed layout. The arrow keys also move. Remapping arrives in an update.' }));
    }
    this.active = 0;
    this.paintActive();
  }

  private setActive(i: number): void {
    if (i === this.active) return;
    this.active = i;
    this.paintActive();
  }

  private paintActive(): void { this.rows.forEach((r, j) => r.row.classList.toggle('is-active', j === this.active)); }

  private key = (e: KeyboardEvent): void => {
    if (this.modal) return;
    const c = e.code;
    const handled = ['Escape', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyW', 'KeyS', 'KeyA', 'KeyD', 'KeyQ', 'KeyE', 'Tab', 'Enter', 'NumpadEnter', 'Space', 'Backspace'];
    if (!handled.includes(c)) return;
    e.preventDefault();
    e.stopPropagation();
    if (c === 'Escape' || c === 'Backspace') return this.back();
    if (c === 'KeyQ' || (c === 'Tab' && e.shiftKey)) return this.tabApi.select(this.tabApi.index() - 1);
    if (c === 'KeyE' || c === 'Tab') return this.tabApi.select(this.tabApi.index() + 1);
    if (!this.rows.length) return;
    if (c === 'ArrowDown' || c === 'KeyS') { this.active = (this.active + 1) % this.rows.length; sound('focus'); this.paintActive(); }
    else if (c === 'ArrowUp' || c === 'KeyW') { this.active = (this.active - 1 + this.rows.length) % this.rows.length; sound('focus'); this.paintActive(); }
    else if (c === 'ArrowLeft' || c === 'KeyA') this.rows[this.active]!.control.step(-1);
    else if (c === 'ArrowRight' || c === 'KeyD') this.rows[this.active]!.control.step(1);
    else this.rows[this.active]!.control.activate();
  };
}
