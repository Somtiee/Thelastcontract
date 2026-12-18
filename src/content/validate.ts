// Tiny, dependency-free validator. Later prompts can swap in zod if needed.

import type {
  CharacterEntry, ClueEntry, ContractEntry, ContractStep,
  EndingEntry, EndingsFile, DialogueFile, DialogueNode, StringsFile
} from './types';

export interface ValidationError { path: string; msg: string }
export type Result<T> = { ok: true; value: T } | { ok: false; errors: ValidationError[] };

function err(errors: ValidationError[], path: string, msg: string): void { errors.push({ path, msg }); }

function isStr(v: unknown): v is string { return typeof v === 'string'; }
function isObj(v: unknown): v is Record<string, unknown> { return typeof v === 'object' && v !== null && !Array.isArray(v); }

export function validateCharacters(data: unknown): Result<CharacterEntry[]> {
  const errors: ValidationError[] = [];
  if (!Array.isArray(data)) { err(errors, '$', 'expected array'); return { ok: false, errors }; }
  const out: CharacterEntry[] = [];
  for (let i = 0; i < data.length; i++) {
    const d = data[i] as any;
    const path = `$[${i}]`;
    if (!isObj(d)) { err(errors, path, 'expected object'); continue; }
    if (!isStr(d.id)) err(errors, `${path}.id`, 'required string');
    if (!isStr(d.name)) err(errors, `${path}.name`, 'required string');
    if (!isStr(d.role)) err(errors, `${path}.role`, 'required string');
    if (!isStr(d.look)) err(errors, `${path}.look`, 'required string');
    if (!isStr(d.voiceSignature)) err(errors, `${path}.voiceSignature`, 'required string');
    if (!isStr(d.publicBio)) err(errors, `${path}.publicBio`, 'required string');
    if (!isObj(d.dossier)) err(errors, `${path}.dossier`, 'required object');
    out.push(d as unknown as CharacterEntry);
  }
  return errors.length ? { ok: false, errors } : { ok: true, value: out };
}

export function validateClues(data: unknown): Result<ClueEntry[]> {
  const errors: ValidationError[] = [];
  if (!Array.isArray(data)) { err(errors, '$', 'expected array'); return { ok: false, errors }; }
  const out: ClueEntry[] = [];
  const districts = ['old-veyra', 'underline', 'glass', 'spire'];
  for (let i = 0; i < data.length; i++) {
    const d = data[i] as any;
    const path = `$[${i}]`;
    if (!isObj(d)) { err(errors, path, 'expected object'); continue; }
    if (!isStr(d.id)) err(errors, `${path}.id`, 'required');
    if (!isStr(d.district) || !districts.includes(d.district)) err(errors, `${path}.district`, 'invalid district');
    if (!isStr(d.title)) err(errors, `${path}.title`, 'required');
    if (!isStr(d.text)) err(errors, `${path}.text`, 'required');
    out.push(d as unknown as ClueEntry);
  }
  return errors.length ? { ok: false, errors } : { ok: true, value: out };
}

export function validateContracts(data: unknown): Result<ContractEntry[]> {
  const errors: ValidationError[] = [];
  if (!Array.isArray(data)) { err(errors, '$', 'expected array'); return { ok: false, errors }; }
  const out: ContractEntry[] = [];
  const kinds = ['goto', 'interact', 'investigate', 'encounter', 'chase', 'talk', 'choose', 'cutscene', 'transition'];
  for (let i = 0; i < data.length; i++) {
    const d = data[i] as any;
    const path = `$[${i}]`;
    if (!isObj(d)) { err(errors, path, 'expected object'); continue; }
    if (!isStr(d.id)) err(errors, `${path}.id`, 'required');
    if (!isStr(d.title)) err(errors, `${path}.title`, 'required');
    if (!Array.isArray(d.steps)) { err(errors, `${path}.steps`, 'required array'); continue; }
    (d.steps as unknown[]).forEach((s: any, j: number) => {
      const sp = `${path}.steps[${j}]`;
      if (!isObj(s)) err(errors, sp, 'object');
      else {
        if (!isStr(s.id)) err(errors, `${sp}.id`, 'required');
        if (!isStr(s.kind) || !kinds.includes(s.kind)) err(errors, `${sp}.kind`, 'invalid');
      }
    });
    out.push(d as unknown as ContractEntry);
  }
  return errors.length ? { ok: false, errors } : { ok: true, value: out };
}

export function validateDialogue(data: unknown): Result<DialogueFile> {
  const errors: ValidationError[] = [];
  if (!isObj(data)) { err(errors, '$', 'object'); return { ok: false, errors }; }
  const d = data as any;
  if (!isStr(d.id)) err(errors, '$.id', 'required');
  if (!Array.isArray(d.nodes)) { err(errors, '$.nodes', 'array'); return { ok: false, errors }; }
  const ids = new Set<string>();
  (d.nodes as unknown[]).forEach((n: any, i: number) => {
    const p = `$.nodes[${i}]`;
    if (!isObj(n)) { err(errors, p, 'object'); return; }
    if (!isStr(n.id)) err(errors, `${p}.id`, 'required');
    else if (ids.has(n.id)) err(errors, `${p}.id`, 'duplicate');
    else ids.add(n.id);
    if (!isStr(n.speaker)) err(errors, `${p}.speaker`, 'required');
    if (!isStr(n.line)) err(errors, `${p}.line`, 'required');
  });
  return errors.length ? { ok: false, errors } : { ok: true, value: data as unknown as DialogueFile };
}

export function validateEndings(data: unknown): Result<EndingsFile> {
  const errors: ValidationError[] = [];
  if (!isObj(data)) { err(errors, '$', 'object'); return { ok: false, errors }; }
  const d = data as any;
  if (!Array.isArray(d.endings)) err(errors, '$.endings', 'array');
  else (d.endings as any[]).forEach((e: any, i: number) => {
    if (!e || typeof e !== 'object' || !['A', 'B', 'C'].includes(e.id)) err(errors, `$.endings[${i}].id`, 'A|B|C');
    else if (!Array.isArray(e.tier1?.text) || !e.tier1.text.length) err(errors, `$.endings[${i}].tier1.text`, 'non-empty');
    else if (!Array.isArray(e.tier1?.lines)) err(errors, `$.endings[${i}].tier1.lines`, 'array');
  });
  for (const p of ['sera', 'lucien', 'ivo', 'rusk', 'mara']) for (const r of ['DELIVER', 'SURRENDER', 'SHELTER']) {
    if (!isStr(d.epilogue?.[p]?.[r])) err(errors, `$.epilogue.${p}.${r}`, 'required');
  }
  return errors.length ? { ok: false, errors } : { ok: true, value: data as unknown as EndingsFile };
}

export function validateStrings(data: unknown): Result<StringsFile> {
  if (!isObj(data)) return { ok: false, errors: [{ path: '$', msg: 'object' }] };
  return { ok: true, value: data as StringsFile };
}
