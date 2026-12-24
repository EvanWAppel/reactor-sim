// Shapes shared by every plant. A plant module exports a Model (physics) and a Content (words,
// scripted runs, gauges). The engine (engine.ts) drives one plant at a time.

export type Fixes = Record<string, number>;
export type Levers = Record<string, number>;
export type LogKind = 'auto' | 'human' | 'bad' | 'good';
export type Log = (text: string, kind: LogKind) => void;
/** [alarm level 0-4, short label, one-sentence explanation] */
export type Verdict = [number, string, string];

/** Every plant state carries the sim clock in seconds; the rest is plant-specific. */
export interface BaseState { t: number }

export type Act<S> = (s: S, L: Levers, log: Log, F: Fixes) => void;

export interface Model<S extends BaseState = BaseState> {
  /** Sim seconds per tick. */
  dt: number;
  /** Clock time at t = 0, in seconds after midnight. */
  start: number;
  /** Sim seconds that pass per real second at speed 1. */
  rate(s: S): number;
  levers: Levers;
  init(F: Fixes): S;
  acts: Record<string, Act<S>>;
  step(s: S, L: Levers, dt: number, log: Log, F: Fixes): void;
  verdict(s: S, L: Levers): Verdict;
  /** Rod worth in dollars at height z. Only SL-1 has it; the engine uses it to open SL-1 at power. */
  worth?(z: number, L: Levers, F: Fixes): number;
}

/** One scripted moment. `over` ramps levers to new values across `sec` sim seconds. */
export interface ScriptStep<S> {
  t: number;
  say?: string;
  do?: Act<S>;
  over?: Levers;
  sec?: number;
}

export interface Try<S> {
  label: string;
  say: string;
  script: ScriptStep<S>[];
  more?: ScriptStep<S>[];
  set?: Levers;
  fix?: string[];
  prime?: number;
  end?: number;
}

export interface Lever {
  k: string;
  label: string;
  min?: number;
  max?: number;
  step?: number;
  unit?: string;
  hint?: string;
  toggle?: number;
  on?: string;
  off?: string;
}

/** [label, what the panel showed, what was true, whether they disagree dangerously] */
export type Gauge = [string, string, string, boolean];
/** [label, signed bar length -1..1, value text] */
export type BalanceRow = [string, number, string];

export interface Trend<S> {
  label: string;
  f(s: S, L: Levers): number;
  min: number;
  max: number;
  fmt(v: number): string;
  log?: number;
  mark?: number;
  markLabel?: string;
}

export interface Content<S extends BaseState = BaseState> {
  tab: string;
  kind: string;
  year: string;
  place: string;
  slug: string;
  end: number;
  title: string;
  replay: string;
  script: ScriptStep<S>[];
  key: { t: number; label: string; ask: string };
  normal?: { rod: number };
  day?: string[];
  levers: Lever[];
  acts: [string, string][];
  fixes: [string, string, string][];
  gauges(s: S, L: Levers, F: Fixes): Gauge[];
  trends: Trend<S>[];
  balance: { title: string; rows(s: S, L: Levers): BalanceRow[]; note: string };
  tries: Try<S>[];
  path: string[];
  works: [string, string][];
  chain: [string, 'design' | 'people' | 'org', string][];
  cost: string;
  lesson: string;
  lessonText: string;
}

export interface Plant<S extends BaseState = BaseState> {
  model: Model<S>;
  content: Content<S>;
}
