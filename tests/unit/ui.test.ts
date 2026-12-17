import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import credits from '../../src/content/credits.json';
import { SETTINGS_SCHEMA, SETTINGS_DEFAULTS } from '../../src/core/Settings';
import { bindingList } from '../../src/core/Input';

describe('credits mirror the asset ledger', () => {
  const ledger = readFileSync('docs/ASSET_LEDGER.md', 'utf8');
  const ledgerFiles = [...ledger.matchAll(/^\| `?([^|`]+?)`? \|/gm)].map(m => m[1]!.trim()).filter(f => f.includes('/'));
  const creditFiles = credits.sections.flatMap(s => ('assets' in s ? (s as { assets: { file: string }[] }).assets.map(a => a.file) : []));

  it('every shipped font file has a ledger row', () => {
    for (const f of readdirSync('public/fonts').filter(f => f.endsWith('.woff2'))) expect(ledgerFiles).toContain(`public/fonts/${f}`);
  });
  it('every ledger row is credited, and every credited file is in the ledger', () => {
    for (const f of ledgerFiles) expect(creditFiles).toContain(f);
    for (const f of creditFiles) expect(ledgerFiles).toContain(f);
  });
});

describe('settings schema', () => {
  it('covers real keys whose defaults are allowed values', () => {
    for (const f of SETTINGS_SCHEMA) {
      const d = SETTINGS_DEFAULTS[f.key];
      expect(d).not.toBeUndefined();
      if (f.kind === 'select') expect(f.options.map(o => o.value)).toContain(d);
      if (f.kind === 'slider') { expect(d as number).toBeGreaterThanOrEqual(f.min); expect(d as number).toBeLessThanOrEqual(f.max); }
      if (f.kind === 'toggle') expect(typeof d).toBe('boolean');
    }
  });
  it('lists each setting once and every group is non-empty', () => {
    const keys = SETTINGS_SCHEMA.map(f => f.key);
    expect(new Set(keys).size).toBe(keys.length);
    for (const g of ['graphics', 'audio', 'controls', 'accessibility']) expect(SETTINGS_SCHEMA.some(f => f.group === g)).toBe(true);
  });
});

describe('bindings (bible §10.6)', () => {
  const list = bindingList();
  const keysOf = (a: string) => list.find(b => b.action === a)!.keys;
  it('matches the control table', () => {
    expect(keysOf('sprint')).toEqual(['Shift']);
    expect(keysOf('dash')).toEqual(['Q']);
    expect(keysOf('shockwave')).toEqual(['R']);
    expect(keysOf('strike')).toContain('LMB');
    expect(keysOf('parry')).toContain('RMB');
    expect(keysOf('hollowList')).toEqual(['Tab']);
  });
  it('no key drives two gameplay actions', () => {
    const seen = new Map<string, string>();
    for (const b of list) for (const k of b.keys) {
      expect(seen.get(k), `${k} is bound to ${seen.get(k)} and ${b.action}`).toBeUndefined();
      seen.set(k, b.action);
    }
  });
});
