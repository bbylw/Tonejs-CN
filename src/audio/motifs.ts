import type * as ToneType from 'tone';
import { engine } from './engine';
import { getLoadedTone, type ToneModule } from './toneLoader';

let overtureSynth: ToneType.PolySynth<ToneType.FMSynth> | null = null;
let overtureFilter: ToneType.Filter | null = null;
let overtureDelay: ToneType.FeedbackDelay | null = null;

function ensureOvertureSynth(Tone: ToneModule): ToneType.PolySynth<ToneType.FMSynth> {
  if (overtureSynth) return overtureSynth;

  const delay = new Tone.FeedbackDelay({
    delayTime: 0.26,
    feedback: 0.28,
    wet: 0.2,
  }).connect(engine.input);
  const filter = new Tone.Filter(4200, 'lowpass', -12);
  filter.connect(delay);

  const synth = new Tone.PolySynth(Tone.FMSynth, {
    harmonicity: 2.5,
    modulationIndex: 2.1,
    oscillator: { type: 'sine' },
    envelope: { attack: 0.008, decay: 0.7, sustain: 0.12, release: 1.5 },
    modulation: { type: 'sine' },
    modulationEnvelope: { attack: 0.01, decay: 0.35, sustain: 0.1, release: 0.7 },
  });
  synth.volume.value = -11;
  synth.maxPolyphony = 16;
  synth.connect(filter);

  overtureFilter = filter;
  overtureDelay = delay;
  overtureSynth = synth;
  return synth;
}

/** 开场动机：五个音上行的 FM 钟声，加一个低音铺底 */
export function playOverture(): void {
  const Tone = getLoadedTone();
  if (!Tone || Tone.getContext().state !== 'running') return;
  const synth = ensureOvertureSynth(Tone);
  const now = Tone.now() + 0.07;
  const melody: Array<[string, number, number, number]> = [
    ['E4', 0, 1.3, 0.62],
    ['G4', 0.14, 1.3, 0.64],
    ['B4', 0.28, 1.3, 0.68],
    ['D5', 0.42, 1.4, 0.68],
    ['G5', 0.62, 1.8, 0.62],
    ['C3', 0, 2.2, 0.4],
  ];
  melody.forEach(([note, offset, duration, velocity]) => {
    synth.triggerAttackRelease(note, duration, now + offset, velocity);
  });
}

export function disposeOverture(): void {
  overtureSynth?.dispose();
  overtureFilter?.dispose();
  overtureDelay?.dispose();
  overtureSynth = null;
  overtureFilter = null;
  overtureDelay = null;
}
