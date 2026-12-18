import type * as ToneType from 'tone';
import { engine } from './engine';
import { getLoadedTone, type ToneModule } from './toneLoader';

export type DocDemoId = 'hello' | 'attackRelease' | 'arp' | 'transport' | 'poly' | 'signal';

let docSynth: ToneType.PolySynth<ToneType.Synth> | null = null;

function ensureDocSynth(Tone: ToneModule): ToneType.PolySynth<ToneType.Synth> {
  if (docSynth) return docSynth;
  const synth = new Tone.PolySynth(Tone.Synth, {
    oscillator: { type: 'triangle' },
    envelope: { attack: 0.01, decay: 0.28, sustain: 0.5, release: 0.9 },
  });
  synth.volume.value = -10;
  synth.maxPolyphony = 12;
  synth.connect(engine.input);
  docSynth = synth;
  return synth;
}

/** 手册里的“试听”按钮：用 Tone.now() 直接调度示例，避免打断节奏引擎的 Transport */
export async function runDocDemo(id: DocDemoId): Promise<boolean> {
  const ready = await engine.start();
  if (!ready) return false;

  const Tone = getLoadedTone();
  if (!Tone) return false;

  const now = Tone.now() + 0.06;

  if (id === 'hello') {
    const synth = ensureDocSynth(Tone);
    synth.triggerAttackRelease('C4', 0.45, now, 0.8);
    return true;
  }

  if (id === 'attackRelease') {
    const synth = ensureDocSynth(Tone);
    synth.triggerAttack('C4', now, 0.78);
    synth.triggerRelease('C4', now + 1);
    return true;
  }

  if (id === 'arp') {
    const synth = ensureDocSynth(Tone);
    synth.triggerAttackRelease('C4', 0.38, now, 0.72);
    synth.triggerAttackRelease('E4', 0.38, now + 0.5, 0.76);
    synth.triggerAttackRelease('G4', 0.5, now + 1, 0.8);
    return true;
  }

  if (id === 'poly') {
    const synth = ensureDocSynth(Tone);
    const notes = ['D4', 'F4', 'A4', 'C5', 'E5'];
    notes.forEach((note, index) => {
      synth.triggerAttack(note, now + index * 0.32, 0.58);
    });
    synth.triggerRelease(notes, now + 2.6);
    return true;
  }

  if (id === 'transport') {
    const synthA = new Tone.FMSynth({
      volume: -12,
      harmonicity: 1.5,
      modulationIndex: 3.5,
      envelope: { attack: 0.005, decay: 0.16, sustain: 0.05, release: 0.18 },
    }).connect(engine.input);
    const synthB = new Tone.AMSynth({
      volume: -14,
      harmonicity: 2,
      envelope: { attack: 0.005, decay: 0.14, sustain: 0.04, release: 0.16 },
    }).connect(engine.input);

    let offset = 0;
    let stepDuration = 0.34;
    for (let i = 0; i < 10; i += 1) {
      synthA.triggerAttackRelease('C2', Math.min(0.16, stepDuration * 0.6), now + offset, 0.8);
      synthB.triggerAttackRelease(
        'C4',
        Math.min(0.14, stepDuration * 0.5),
        now + offset + stepDuration * 0.5,
        0.65,
      );
      offset += stepDuration;
      stepDuration = Math.max(0.14, stepDuration * 0.9);
    }

    const cleanupMs = Math.ceil((offset + 0.8) * 1000);
    window.setTimeout(() => {
      synthA.dispose();
      synthB.dispose();
    }, cleanupMs);
    return true;
  }

  if (id === 'signal') {
    const gain = new Tone.Gain(0).connect(engine.input);
    const osc = new Tone.Oscillator('C4', 'sine').connect(gain);
    osc.frequency.setValueAtTime('C4', now);
    osc.frequency.rampTo('C2', 1.9, now);
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(0.18, now + 0.03);
    gain.gain.setValueAtTime(0.18, now + 1.95);
    gain.gain.linearRampToValueAtTime(0, now + 2.18);
    osc.start(now).stop(now + 2.25);

    window.setTimeout(() => {
      osc.dispose();
      gain.dispose();
    }, 2600);
    return true;
  }

  return false;
}
