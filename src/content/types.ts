// Content-file schemas. Later prompts fill the JSON; this file only types it.

import type { Resolution, ContractId, TestimonyId, AbilityId, EndingId } from '../core/Save';

export interface CharacterEntry {
  id: string;
  name: string;
  codename?: string;
  contractNumber?: number | null;
  age?: number;
  role: string;
  look: string;
  voiceSignature: string;
  publicBio: string;
  sealedBio?: string;
  /** Book-only spoiler lines (Persons of Interest). `unlock` is a book unlock key: c001–c005, ending, ending:A|B|C. */
  sealedLines?: { unlock: string; label: string; text: string }[];
  dossier: {
    subject: string;
    knownAssociates?: string[];
    lastSeen?: string;
    risk?: 'low' | 'moderate' | 'high' | 'critical';
  };
  portraitDossier: string | null;
  portraitBust: string | null;
}

export interface ClueEntry {
  id: string;
  district: 'old-veyra' | 'underline' | 'glass' | 'spire';
  title: string;
  text: string;
  insightOption?: string | null;  // option id gated by this clue
}

export interface ContractEntry {
  id: ContractId | 'prologue' | 'finale';
  title: string;
  subject?: string;
  district: string;
  briefing?: string;
  steps: ContractStep[];
  resolutions?: {
    DELIVER?: ContractEffects;
    SURRENDER?: ContractEffects;
    SHELTER?: ContractEffects & { grantsTestimony?: TestimonyId };
  };
}

export interface ContractEffects {
  rep?: Partial<{ directorate: number; dominion: number; public: number }>;
  rel?: Partial<{ sera: number; lucien: number; ivo: number; rusk: number; mara: number; nera: number }>;
  flags?: Record<string, boolean | number | string>;
}

export interface ContractStep {
  id: string;
  kind: 'goto' | 'interact' | 'investigate' | 'encounter' | 'chase' | 'talk' | 'choose' | 'cutscene' | 'transition';
  objective?: string;
  marker?: string;    // world-ids.json ref
  dialogueId?: string;
  checkpoint?: boolean;
}

export interface EndingEntry {
  id: EndingId;
  title: string;
  tone: string;
  availability: 'always' | 'secret';
  requirements?: { publicRep?: number; testimonies?: number; relNera?: number };
  tier1: { spireLight: string; finalFrame: string; text: string[]; musicCue: string };
}

export interface DialogueFile {
  id: string;
  speakerDefault?: string;
  nodes: DialogueNode[];
}

export interface DialogueNode {
  id: string;
  speaker: string;
  line: string;
  vo?: string | null;
  radio?: boolean;
  conditions?: string[];          // narrative-store queries (DSL interpreted later)
  effects?: string[];             // narrative-store reducers
  next?: string;                  // id of next node
  choices?: DialogueChoice[];
  end?: boolean;
}

export interface DialogueChoice {
  id: string;
  label: string;
  tone: 'measured' | 'pressing' | 'insight' | 'silent';
  conditions?: string[];
  effects?: string[];
  next: string;
  insightClue?: string;           // clue id that unlocks, if any
}

export interface StringsFile {
  // small UI strings (title screen, menu items, loading quotes, notices).
  [key: string]: string;
}

export interface TimelineEvent { id: string; year: number; yearEnd?: number; date?: string; title: string; text: string; sealed: boolean }
export interface Timeline {
  calendar: string;
  presentYear: number;
  canon: { livesLost: number; blackoutDays: number; keyActivation: string; unrestBegins: string; charterClause: number };
  times: { time: string; label: string; sealed: boolean }[];
  events: TimelineEvent[];
}
export interface FactionEntry {
  id: string; name: string; short: string; founded: number | null; claim: string; truth: string; sealedTruth?: string;
  symbol: string; colours: string[]; voice: string; presence: string; repKey: 'directorate' | 'dominion' | 'public' | null;
}
