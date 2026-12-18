export type KeyboardPresetId = 'warm' | 'fm' | 'pluck' | 'sampler';

export interface KeyboardPreset {
  id: KeyboardPresetId;
  name: string;
  engineLabel: string;
  blurb: string;
  varName: 'synth' | 'sampler';
  codeLines: string[];
}

export const KEYBOARD_PRESETS: KeyboardPreset[] = [
  {
    id: 'warm',
    name: '三角波合成器',
    engineLabel: 'PolySynth · Synth',
    blurb: '温暖厚实，像一块毛毡。',
    varName: 'synth',
    codeLines: [
      'const synth = new Tone.PolySynth(Tone.Synth, {',
      '  oscillator: { type: "triangle" },',
      '  envelope: {',
      '    attack: 0.03, decay: 0.3,',
      '    sustain: 0.55, release: 1.3,',
      '  },',
      '});',
      'const filter = new Tone.Filter(3000, "lowpass");',
      'const delay = new Tone.FeedbackDelay({',
      '  delayTime: 0.23, feedback: 0.2, wet: 0.14,',
      '});',
      'synth.chain(filter, delay, Tone.getDestination());',
    ],
  },
  {
    id: 'fm',
    name: 'FM 电钢',
    engineLabel: 'PolySynth · FMSynth',
    blurb: '带金属光泽的钟琴质感。',
    varName: 'synth',
    codeLines: [
      'const synth = new Tone.PolySynth(Tone.FMSynth, {',
      '  harmonicity: 2.01,',
      '  modulationIndex: 3.2,',
      '  envelope: { attack: 0.006, release: 1.6 },',
      '  modulation: { type: "sine" },',
      '});',
      'const delay = new Tone.FeedbackDelay({',
      '  delayTime: 0.27, feedback: 0.25,',
      '  wet: 0.18,',
      '});',
      'synth.chain(delay, Tone.getDestination());',
    ],
  },
  {
    id: 'pluck',
    name: '拨弦合成',
    engineLabel: 'PolySynth · Synth',
    blurb: '短促明亮，像被拨动的琴弦。',
    varName: 'synth',
    codeLines: [
      'const synth = new Tone.PolySynth(Tone.Synth, {',
      '  oscillator: { type: "sawtooth" },',
      '  envelope: {',
      '    attack: 0.002, decay: 0.32,',
      '    sustain: 0.02, release: 0.5,',
      '  },',
      '});',
      'const filter = new Tone.Filter(3600, "lowpass");',
      'const delay = new Tone.FeedbackDelay({',
      '  delayTime: 0.19, feedback: 0.32,',
      '  wet: 0.25,',
      '});',
      'synth.chain(filter, delay, Tone.getDestination());',
    ],
  },
  {
    id: 'sampler',
    name: '毛毡电钢',
    engineLabel: 'Sampler · 本地采样',
    blurb: '只加载五个采样，Tone.Sampler 负责把音高铺满键盘。',
    varName: 'sampler',
    codeLines: [
      'const sampler = new Tone.Sampler({',
      '  urls: {',
      '    C4: "C4.wav", "D#4": "Ds4.wav",',
      '    "F#4": "Fs4.wav", A4: "A4.wav",',
      '    C5: "C5.wav",',
      '  },',
      '  baseUrl: "./audio/sampler/",',
      '});',
      'sampler.connect(Tone.getDestination());',
      'await Tone.loaded();',
    ],
  },
];

export function formatTriggerCall(preset: KeyboardPreset, notes: string[]): string {
  if (notes.length === 0) return `${preset.varName}.triggerAttackRelease("C4", "8n");`;
  if (notes.length === 1) {
    return `${preset.varName}.triggerAttackRelease("${notes[0]}", "8n");`;
  }
  return `${preset.varName}.triggerAttackRelease([${notes.map((note) => `"${note}"`).join(', ')}], "8n");`;
}
