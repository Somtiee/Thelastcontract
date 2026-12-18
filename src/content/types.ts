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
  marker?: string;         // world-ids.json ref
  dialogueId?: string;     // e.g. "c002" or "hollow:c004"
  encounter?: string;      // encounter catalogue id
  count?: number;          // for investigate / interact (valves) steps
  onEnter?: string;        // flag to set when the step begins
  onComplete?: string;     // flag to set when the step is done
  checkpoint?: boolean;
}

export interface EndingEntry {
  id: EndingId;
  title: string;
  tone: string;
  availability: 'always' | 'secret';
  requirements?: { publicRep?: number; testimonies?: number; relNera?: number };
  tier1: { spireLight: string; finalFrame: string; text: string[]; lines: EndingLine[]; musicCue: string };
}

/** A spoken line of an ending sequence; `when` (dialogue DSL) keeps it true to the cast state (bible §6.4). */
export interface EndingLine { speaker: string; line: string; when?: string[]; radio?: boolean; subtitle?: string; cue?: string }

export type EpiloguePerson = 'sera' | 'lucien' | 'ivo' | 'rusk' | 'mara';
export interface EndingsFile {
  endings: EndingEntry[];
  /** 5 people × 3 resolutions (bible §6.3). */
  epilogue: Record<EpiloguePerson, Record<Resolution, string>>;
}

export interface DialogueFile {
  id: string;
  /** Where the conversation is staged (a district id, or 'radio' for a voice with no body). */
  location?: string;
  /** Who Wraith faces in the two-shot (a character / NPC id); radio files have none. */
  partner?: string;
  /** Entry nodes (the first node when omitted). Every node must be reachable from one of them. */
  entries?: string[];
  /** For a contract conversation: the contract it resolves (the lint checks its three resolutions). */
  contract?: 'c001' | 'c002' | 'c003' | 'c004' | 'c005';
  speakerDefault?: string;
  nodes: DialogueNode[];
}

/** Conditions and effects are a small DSL over the narrative store (src/narrative/Dialogue.ts documents it). */
export interface DialogueNode {
  id: string;
  speaker: string;
  line: string;
  vo?: string | null;
  radio?: boolean;
  conditions?: string[];          // narrative-store queries; all must hold (a ' | ' inside one string means OR)
  effects?: string[];             // narrative-store reducers, applied when the line is shown
  /** The next node, or candidates: the first whose conditions hold is taken (the last must be unconditional). */
  next?: string | string[];
  choices?: DialogueChoice[];
  end?: boolean;
  /** A presentation cue for the UI / audio (e.g. 'duckName'); never changes state. */
  cue?: string;
  /** Subtitle shown instead of the line (e.g. '—' while the audio ducks a name). */
  subtitle?: string;
}

export interface DialogueChoice {
  id: string;
  label: string;
  tone: 'measured' | 'pressing' | 'insight' | 'silent';
  conditions?: string[];
  effects?: string[];
  /** The next node, or candidates (first whose conditions hold; the last is the unconditional fallback). */
  next: string | string[];
  insightClue?: string;           // clue id that unlocks, if any (with MIND II)
  /** Shown, disabled, with this requirement when its conditions fail (otherwise a failing choice is hidden). */
  locked?: string;
  /** A locked secret shows only its `locked` text, blurred, never its label (ending C, bible §6.1). */
  secret?: boolean;
  /** The resolution this choice records (for the lint and the stamp). */
  resolution?: 'DELIVER' | 'SURRENDER' | 'SHELTER';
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
