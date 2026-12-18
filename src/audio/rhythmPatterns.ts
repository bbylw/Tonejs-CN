export interface RhythmPattern {
  kick: boolean[];
  snare: boolean[];
  hat: boolean[];
  bass: (string | null)[];
  pluck: (string | null)[];
}

export type RhythmTrackId = keyof RhythmPattern;

export interface RhythmPreset {
  id: string;
  name: string;
  vibe: string;
  bpm: number;
  swing: number;
  pattern: RhythmPattern;
}

export const STEP_COUNT = 16;

export const TRACK_META: Array<{
  id: RhythmTrackId;
  name: string;
  code: string;
  color: string;
}> = [
  { id: 'kick', name: '底鼓', code: 'MembraneSynth', color: '#FF5A36' },
  { id: 'snare', name: '军鼓', code: 'NoiseSynth', color: '#F4EFE3' },
  { id: 'hat', name: '踩镲', code: 'NoiseSynth', color: '#FFC53D' },
  { id: 'bass', name: '贝斯', code: 'MonoSynth', color: '#62E6FF' },
  { id: 'pluck', name: '拨弦', code: 'PolySynth', color: '#FF9EE6' },
];

export const DEFAULT_BASS_NOTE = 'C2';
export const PLUCK_DEFAULTS = ['C4', 'Eb4', 'G4', 'Bb4'];
export const BASS_SCALE = ['C2', 'Eb2', 'F2', 'G2', 'Bb2', 'C3', 'Bb1'];
export const PLUCK_SCALE = ['C4', 'Eb4', 'F4', 'G4', 'Bb4', 'C5', 'D5'];

function bits(spec: string): boolean[] {
  const clean = spec.replace(/\s/g, '');
  if (clean.length !== STEP_COUNT) {
    throw new Error(`节奏行长度应为 16：${spec}`);
  }
  return [...clean].map((char) => char === 'x');
}

function notes(spec: string): (string | null)[] {
  const cells = spec.trim().split(/\s+/);
  if (cells.length !== STEP_COUNT) {
    throw new Error(`音符行应有 16 个单元格：${spec}`);
  }
  return cells.map((cell) => (cell === '.' ? null : cell));
}

export const RHYTHM_PRESETS: RhythmPreset[] = [
  {
    id: 'neon',
    name: '霓虹浩室',
    vibe: '四拍底鼓，闪烁的十六分音符',
    bpm: 118,
    swing: 0.12,
    pattern: {
      kick: bits('x...x...x...x...'),
      snare: bits('....x.......x...'),
      hat: bits('..x...x...x...xx'),
      bass: notes('C2 . . C2 . . C2 . . . C2 . Eb2 . G2 .'),
      pluck: notes('C4 . . G4 . . Eb4 . Bb4 . . G4 . . C5 .'),
    },
  },
  {
    id: 'lofi',
    name: 'Lo-fi 午后',
    vibe: '拖后半拍的鼓点，配上慵懒和弦',
    bpm: 82,
    swing: 0.3,
    pattern: {
      kick: bits('x..x......x...x.'),
      snare: bits('....x.......x...'),
      hat: bits('x.x.x.x.x.x.x.xx'),
      bass: notes('C2 . . . . . C2 . A1 . . . G1 . Bb1 .'),
      pluck: notes('C4 . . . . . Bb3 . Eb4 . . . . . G4 .'),
    },
  },
  {
    id: 'breakbeat',
    name: '碎拍实验',
    vibe: '切分的鼓、流动的贝斯线',
    bpm: 136,
    swing: 0.04,
    pattern: {
      kick: bits('x.x...x...x.x...'),
      snare: bits('....x..x....x..x'),
      hat: bits('x.xxx.x.x.xxx.x.'),
      bass: notes('A1 . A1 . . A1 . . G1 . A1 . . C2 . A1'),
      pluck: notes('A4 . . . C5 . . . E5 . . . D5 . C5 .'),
    },
  },
];

export function clonePattern(pattern: RhythmPattern): RhythmPattern {
  return {
    kick: [...pattern.kick],
    snare: [...pattern.snare],
    hat: [...pattern.hat],
    bass: [...pattern.bass],
    pluck: [...pattern.pluck],
  };
}

export function emptyPattern(): RhythmPattern {
  return {
    kick: Array<boolean>(STEP_COUNT).fill(false),
    snare: Array<boolean>(STEP_COUNT).fill(false),
    hat: Array<boolean>(STEP_COUNT).fill(false),
    bass: Array<string | null>(STEP_COUNT).fill(null),
    pluck: Array<string | null>(STEP_COUNT).fill(null),
  };
}

export function pick<T>(items: T[]): T {
  return items[Math.floor(Math.random() * items.length)];
}

export function randomPattern(): RhythmPattern {
  const pattern = emptyPattern();
  for (let step = 0; step < STEP_COUNT; step += 1) {
    const inBar = step % 4;
    const secondHalf = step >= 8;

    pattern.kick[step] =
      step === 0 ||
      step === 8 ||
      (inBar === 2 && Math.random() < 0.28) ||
      (inBar !== 0 && Math.random() < 0.12);

    pattern.snare[step] =
      step === 4 ||
      step === 12 ||
      ((step === 7 || step === 15) && Math.random() < 0.5) ||
      ((step === 2 || step === 10) && Math.random() < 0.15);

    pattern.hat[step] = step % 2 === 0 || Math.random() < 0.34;

    const bassChance = inBar === 0 ? 0.72 : 0.4;
    if (step === 0) {
      pattern.bass[step] = 'C2';
    } else if (step !== 4 && step !== 12 && Math.random() < bassChance) {
      pattern.bass[step] = pick(BASS_SCALE);
    } else if (secondHalf && step % 2 === 1 && Math.random() < 0.25) {
      pattern.bass[step] = pick(BASS_SCALE);
    }

    const pluckChance = step === 0 ? 0.85 : inBar === 0 ? 0.56 : 0.24;
    if (Math.random() < pluckChance) {
      pattern.pluck[step] = pick(PLUCK_SCALE);
    }
  }
  return pattern;
}
