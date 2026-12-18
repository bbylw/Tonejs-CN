export type SculptOscType = 'sine' | 'triangle' | 'sawtooth';

export interface SculptPreset {
  id: string;
  name: string;
  tagline: string;
  note: string;
  harmonicity: number;
  indexMax: number;
  cutoffMin: number;
  cutoffMax: number;
  q: number;
  delayTime: number;
  oscillator: SculptOscType;
  modulation: SculptOscType;
  attack: number;
  decay: number;
  sustain: number;
  release: number;
  modAttack: number;
  modDecay: number;
  modSustain: number;
  modRelease: number;
  volume: number;
  color: string;
}

export interface SculptPoint {
  /** 0 = 暗，1 = 亮 */
  x: number;
  /** 0 = 干，1 = 湿 */
  y: number;
}

export interface SculptValues {
  cutoff: number;
  q: number;
  fmIndex: number;
  delayWet: number;
  delayFeedback: number;
}

export const SCULPT_PRESETS: SculptPreset[] = [
  {
    id: 'glass',
    name: '玻璃雨',
    tagline: '清亮透明，像雨滴落在玻璃上',
    note: 'C4',
    harmonicity: 2.5,
    indexMax: 7,
    cutoffMin: 700,
    cutoffMax: 9500,
    q: 1.6,
    delayTime: 0.27,
    oscillator: 'sine',
    modulation: 'sine',
    attack: 0.015,
    decay: 0.55,
    sustain: 0.3,
    release: 1.4,
    modAttack: 0.01,
    modDecay: 0.35,
    modSustain: 0.15,
    modRelease: 0.6,
    volume: -10,
    color: '#6FE7FF',
  },
  {
    id: 'horn',
    name: '深海号角',
    tagline: '缓慢展开的低频铜管',
    note: 'C3',
    harmonicity: 1.5,
    indexMax: 9,
    cutoffMin: 180,
    cutoffMax: 4200,
    q: 2.4,
    delayTime: 0.36,
    oscillator: 'sawtooth',
    modulation: 'sine',
    attack: 0.14,
    decay: 0.6,
    sustain: 0.72,
    release: 2,
    modAttack: 0.2,
    modDecay: 0.5,
    modSustain: 0.5,
    modRelease: 1.2,
    volume: -14,
    color: '#1F3BFF',
  },
  {
    id: 'rubber',
    name: '橡皮低音',
    tagline: '短促、弹牙的合成贝斯',
    note: 'A1',
    harmonicity: 1,
    indexMax: 8,
    cutoffMin: 110,
    cutoffMax: 2600,
    q: 3.2,
    delayTime: 0.17,
    oscillator: 'triangle',
    modulation: 'sine',
    attack: 0.006,
    decay: 0.24,
    sustain: 0.5,
    release: 0.4,
    modAttack: 0.004,
    modDecay: 0.18,
    modSustain: 0.1,
    modRelease: 0.2,
    volume: -8,
    color: '#FF5A36',
  },
  {
    id: 'radio',
    name: '电波拨弦',
    tagline: '带着延迟回声的清脆拨弦',
    note: 'D3',
    harmonicity: 3.01,
    indexMax: 5,
    cutoffMin: 420,
    cutoffMax: 8000,
    q: 1.8,
    delayTime: 0.31,
    oscillator: 'triangle',
    modulation: 'sine',
    attack: 0.002,
    decay: 0.28,
    sustain: 0.06,
    release: 0.7,
    modAttack: 0.002,
    modDecay: 0.15,
    modSustain: 0.05,
    modRelease: 0.3,
    volume: -9,
    color: '#FFC53D',
  },
];

export const DEFAULT_SCULPT_POINT: SculptPoint = { x: 0.62, y: 0.38 };

export function computeSculptValues(preset: SculptPreset, point: SculptPoint): SculptValues {
  const x = Math.min(1, Math.max(0, point.x));
  const y = Math.min(1, Math.max(0, point.y));
  return {
    cutoff: Math.round(preset.cutoffMin * Math.pow(preset.cutoffMax / preset.cutoffMin, x)),
    q: Math.round(preset.q * 10) / 10,
    fmIndex: Math.round(preset.indexMax * (0.12 + 0.88 * x) * 10) / 10,
    delayWet: Math.round((0.04 + y * 0.52) * 100) / 100,
    delayFeedback: Math.round((0.06 + y * 0.58) * 100) / 100,
  };
}

export function buildSculptCode(preset: SculptPreset, values: SculptValues): string {
  return [
    'const synth = new Tone.FMSynth({',
    `  harmonicity: ${preset.harmonicity}, modulationIndex: ${values.fmIndex},`,
    `  oscillator: { type: "${preset.oscillator}" },`,
    '});',
    `const filter = new Tone.Filter(${values.cutoff}, "lowpass");`,
    'const delay = new Tone.FeedbackDelay({',
    `  delayTime: ${preset.delayTime}, feedback: ${values.delayFeedback},`,
    `  wet: ${values.delayWet},`,
    '});',
    'synth.chain(filter, delay, Tone.getDestination());',
    `synth.triggerAttack("${preset.note}");`,
  ].join('\n');
}
