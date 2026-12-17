import { events } from './Events';

export type GraphicsTier = 'low' | 'medium' | 'high';
export type Difficulty = 'story' | 'standard';

export interface Settings {
  graphicsTier: GraphicsTier;
  pixelRatioCap: number;       // final cap on min(devicePixelRatio, cap)
  volumeMaster: number;        // 0..1
  volumeMusic: number;
  volumeSfx: number;
  volumeVoice: number;
  mouseSensitivity: number;    // 0.1..3
  invertY: boolean;
  cameraShake: boolean;
  flashReduction: boolean;
  subtitleSize: 'small' | 'medium' | 'large';
  bookTextSize: 'small' | 'medium' | 'large';   // The Veyra Archives body text: 17 / 19.5 / 22 px at 1080p
  difficulty: Difficulty;
}

export const SETTINGS_DEFAULTS: Settings = {
  graphicsTier: 'medium',
  pixelRatioCap: 1.5,
  volumeMaster: 0.9,
  volumeMusic: 0.8,
  volumeSfx: 1.0,
  volumeVoice: 1.0,
  mouseSensitivity: 1.0,
  invertY: false,
  cameraShake: true,
  flashReduction: false,
  subtitleSize: 'medium',
  bookTextSize: 'medium',
  difficulty: 'standard'
};

export type SettingGroup = 'graphics' | 'audio' | 'controls' | 'accessibility';

export type SettingField =
  | { key: keyof Settings; group: SettingGroup; label: string; kind: 'select'; options: { value: string | number; label: string }[] }
  | { key: keyof Settings; group: SettingGroup; label: string; kind: 'slider'; min: number; max: number; step: number; format: 'percent' | 'x' }
  | { key: keyof Settings; group: SettingGroup; label: string; kind: 'toggle' };

// One schema: the settings screen is generated from this list; sanitize() enforces the same ranges.
export const SETTINGS_SCHEMA: SettingField[] = [
  { key: 'graphicsTier', group: 'graphics', label: 'Quality', kind: 'select',
    options: [{ value: 'low', label: 'Low' }, { value: 'medium', label: 'Medium' }, { value: 'high', label: 'High' }] },
  { key: 'pixelRatioCap', group: 'graphics', label: 'Resolution scale cap', kind: 'select',
    options: [{ value: 1, label: '1.0×' }, { value: 1.25, label: '1.25×' }, { value: 1.5, label: '1.5×' }, { value: 2, label: '2.0×' }] },
  { key: 'volumeMaster', group: 'audio', label: 'Master', kind: 'slider', min: 0, max: 1, step: 0.05, format: 'percent' },
  { key: 'volumeMusic', group: 'audio', label: 'Music', kind: 'slider', min: 0, max: 1, step: 0.05, format: 'percent' },
  { key: 'volumeSfx', group: 'audio', label: 'Effects', kind: 'slider', min: 0, max: 1, step: 0.05, format: 'percent' },
  { key: 'volumeVoice', group: 'audio', label: 'Voice', kind: 'slider', min: 0, max: 1, step: 0.05, format: 'percent' },
  { key: 'mouseSensitivity', group: 'controls', label: 'Mouse sensitivity', kind: 'slider', min: 0.1, max: 3, step: 0.1, format: 'x' },
  { key: 'invertY', group: 'controls', label: 'Invert vertical look', kind: 'toggle' },
  { key: 'difficulty', group: 'accessibility', label: 'Difficulty', kind: 'select',
    options: [{ value: 'standard', label: 'Standard' }, { value: 'story', label: 'Story' }] },
  { key: 'subtitleSize', group: 'accessibility', label: 'Subtitle size', kind: 'select',
    options: [{ value: 'small', label: 'Small' }, { value: 'medium', label: 'Medium' }, { value: 'large', label: 'Large' }] },
  { key: 'bookTextSize', group: 'accessibility', label: 'Archives text size', kind: 'select',
    options: [{ value: 'small', label: 'Small' }, { value: 'medium', label: 'Medium' }, { value: 'large', label: 'Large' }] },
  { key: 'cameraShake', group: 'accessibility', label: 'Camera shake', kind: 'toggle' },
  { key: 'flashReduction', group: 'accessibility', label: 'Reduce flashes', kind: 'toggle' }
];

const SETTINGS_KEY = 'crownfall.settings.v1';
const SETTINGS_VERSION = 1;

interface Stored {
  version: number;
  settings: Settings;
}

function sanitize(s: Partial<Settings>): Settings {
  const clamp = (n: unknown, lo: number, hi: number, fb: number) => {
    const x = typeof n === 'number' && isFinite(n) ? n : fb;
    return Math.min(hi, Math.max(lo, x));
  };
  return {
    graphicsTier: (['low', 'medium', 'high'] as const).includes(s.graphicsTier as GraphicsTier)
      ? s.graphicsTier as GraphicsTier : SETTINGS_DEFAULTS.graphicsTier,
    pixelRatioCap: clamp(s.pixelRatioCap, 1.0, 2.0, SETTINGS_DEFAULTS.pixelRatioCap),
    volumeMaster: clamp(s.volumeMaster, 0, 1, SETTINGS_DEFAULTS.volumeMaster),
    volumeMusic: clamp(s.volumeMusic, 0, 1, SETTINGS_DEFAULTS.volumeMusic),
    volumeSfx: clamp(s.volumeSfx, 0, 1, SETTINGS_DEFAULTS.volumeSfx),
    volumeVoice: clamp(s.volumeVoice, 0, 1, SETTINGS_DEFAULTS.volumeVoice),
    mouseSensitivity: clamp(s.mouseSensitivity, 0.1, 3, SETTINGS_DEFAULTS.mouseSensitivity),
    invertY: !!s.invertY,
    cameraShake: s.cameraShake === undefined ? SETTINGS_DEFAULTS.cameraShake : !!s.cameraShake,
    flashReduction: !!s.flashReduction,
    subtitleSize: (['small', 'medium', 'large'] as const).includes(s.subtitleSize as any)
      ? s.subtitleSize as Settings['subtitleSize'] : SETTINGS_DEFAULTS.subtitleSize,
    bookTextSize: (['small', 'medium', 'large'] as const).includes(s.bookTextSize as any)
      ? s.bookTextSize as Settings['bookTextSize'] : SETTINGS_DEFAULTS.bookTextSize,
    difficulty: s.difficulty === 'story' ? 'story' : 'standard'
  };
}

export class SettingsStore {
  private _s: Settings;
  constructor(initial?: Partial<Settings>) {
    this._s = initial ? sanitize({ ...SETTINGS_DEFAULTS, ...initial }) : { ...SETTINGS_DEFAULTS };
  }
  get(): Settings { return { ...this._s }; }
  set<K extends keyof Settings>(key: K, value: Settings[K]): void {
    (this._s as Settings)[key] = value;
    const san = sanitize(this._s);
    this._s = san;
    events.emit('settings:change', { key: key as string, value: san[key] });
  }
  replace(all: Partial<Settings>): void {
    this._s = sanitize({ ...this._s, ...all });
    events.emit('settings:change', { key: '*', value: this._s });
  }
  // Persistence
  save(storage: Storage = localStorage): void {
    try {
      const payload: Stored = { version: SETTINGS_VERSION, settings: this._s };
      storage.setItem(SETTINGS_KEY, JSON.stringify(payload));
    } catch { /* storage full or disabled */ }
  }
  load(storage: Storage = localStorage): boolean {
    try {
      const raw = storage.getItem(SETTINGS_KEY);
      if (!raw) return false;
      const parsed = JSON.parse(raw) as Stored;
      if (!parsed || typeof parsed !== 'object' || !parsed.settings) return false;
      this._s = sanitize(parsed.settings);
      return true;
    } catch { return false; }
  }
}

export const settings = new SettingsStore();
