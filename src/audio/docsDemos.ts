import * as Tone from 'tone';
import { engine } from './engine';

export type DocDemoId = 'hello' | 'arp';

let docSynth: Tone.PolySynth<Tone.Synth> | null = null;

function ensureDocSynth(): Tone.PolySynth<Tone.Synth> {
  if (docSynth) return docSynth;
  const synth = new Tone.PolySynth(Tone.Synth, {
    oscillator: { type: 'triangle' },
    envelope: { attack: 0.01, decay: 0.28, sustain: 0.5, release: 0.9 },
  });
  synth.volume.value = -10;
  synth.connect(engine.input);
  docSynth = synth;
  return synth;
}

/** 手册里的“试听”按钮：把 README 的两个示例直接弹出来 */
export async function runDocDemo(id: DocDemoId): Promise<boolean> {
  const ready = await engine.start();
  if (!ready) return false;

  const synth = ensureDocSynth();
  const now = Tone.now() + 0.06;

  if (id === 'hello') {
    synth.triggerAttackRelease('C4', 0.45, now, 0.8);
    return true;
  }

  if (id === 'arp') {
    synth.triggerAttackRelease('C4', 0.38, now, 0.72);
    synth.triggerAttackRelease('E4', 0.38, now + 0.5, 0.76);
    synth.triggerAttackRelease('G4', 0.5, now + 1, 0.8);
    return true;
  }

  return false;
}
