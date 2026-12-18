import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import * as Tone from 'tone';
import { engine } from '../audio/engine';
import {
  KEYBOARD_PRESETS,
  formatTriggerCall,
  type KeyboardPresetId,
} from '../audio/keyboardPresets';
import { useEngine } from '../hooks/useEngine';
import { KEYBOARD_BLACK_KEYS, KEYBOARD_WHITE_KEYS, noteFromSemi, sortNotes } from '../lib/notes';
import { CodeBlock } from './CodeBlock';
import { PlayIcon } from './icons';
import { Scope } from './Scope';

type SampleState = 'idle' | 'loading' | 'ready' | 'error';

interface PlayableInstrument {
  triggerAttack(notes: string | string[], time?: number | string, velocity?: number): unknown;
  triggerRelease(notes: string | string[], time?: number | string): unknown;
  triggerAttackRelease(
    notes: string | string[],
    duration: number | string,
    time?: number | string,
    velocity?: number,
  ): unknown;
  releaseAll(time?: number | string): unknown;
  dispose(): unknown;
}

interface Disposable {
  dispose(): unknown;
}

interface KeyboardChain {
  kind: KeyboardPresetId;
  instrument: PlayableInstrument;
  extras: Disposable[];
}

function createKeyboardChain(
  kind: KeyboardPresetId,
  onSampleState?: (state: SampleState) => void,
): KeyboardChain {
  if (kind === 'warm') {
    const synth = new Tone.PolySynth(Tone.Synth, {
      oscillator: { type: 'triangle' },
      envelope: { attack: 0.03, decay: 0.3, sustain: 0.55, release: 1.3 },
    });
    synth.maxPolyphony = 16;
    synth.volume.value = -9;
    const filter = new Tone.Filter(3000, 'lowpass', -12);
    const delay = new Tone.FeedbackDelay({ delayTime: 0.23, feedback: 0.2, wet: 0.14 });
    synth.chain(filter, delay, engine.input);
    return { kind, instrument: synth, extras: [filter, delay] };
  }

  if (kind === 'fm') {
    const synth = new Tone.PolySynth(Tone.FMSynth, {
      harmonicity: 2.01,
      modulationIndex: 3.2,
      oscillator: { type: 'sine' },
      envelope: { attack: 0.006, decay: 0.6, sustain: 0.25, release: 1.6 },
      modulation: { type: 'sine' },
      modulationEnvelope: { attack: 0.01, decay: 0.35, sustain: 0.15, release: 0.8 },
    });
    synth.maxPolyphony = 12;
    synth.volume.value = -11;
    const delay = new Tone.FeedbackDelay({ delayTime: 0.27, feedback: 0.25, wet: 0.18 });
    synth.chain(delay, engine.input);
    return { kind, instrument: synth, extras: [delay] };
  }

  if (kind === 'pluck') {
    const synth = new Tone.PolySynth(Tone.Synth, {
      oscillator: { type: 'sawtooth' },
      envelope: { attack: 0.002, decay: 0.32, sustain: 0.02, release: 0.5 },
    });
    synth.maxPolyphony = 16;
    synth.volume.value = -16;
    const filter = new Tone.Filter(3600, 'lowpass', -12);
    const delay = new Tone.FeedbackDelay({ delayTime: 0.19, feedback: 0.32, wet: 0.25 });
    synth.chain(filter, delay, engine.input);
    return { kind, instrument: synth, extras: [filter, delay] };
  }

  onSampleState?.('loading');
  const baseUrl = `${import.meta.env.BASE_URL}audio/sampler/`;
  const sampler = new Tone.Sampler({
    urls: {
      C4: 'C4.wav',
      'D#4': 'Ds4.wav',
      'F#4': 'Fs4.wav',
      A4: 'A4.wav',
      C5: 'C5.wav',
    },
    baseUrl,
    attack: 0.002,
    release: 1.1,
    onload: () => onSampleState?.('ready'),
    onerror: (error) => {
      console.error('Tone.Sampler 采样加载失败', error);
      onSampleState?.('error');
    },
  });
  sampler.volume.value = -3;
  sampler.connect(engine.input);
  return { kind, instrument: sampler, extras: [] };
}

export function KeysSection() {
  const snapshot = useEngine();
  const [presetId, setPresetId] = useState<KeyboardPresetId>('warm');
  const [octave, setOctave] = useState(4);
  const [activeNotes, setActiveNotes] = useState<Set<string>>(() => new Set());
  const [sampleState, setSampleState] = useState<SampleState>('idle');
  const [inView, setInView] = useState(false);

  const sectionRef = useRef<HTMLElement>(null);
  const chainRef = useRef<KeyboardChain | null>(null);
  const pressedRef = useRef<Set<string>>(new Set());
  const soundingRef = useRef<Set<string>>(new Set());
  const demoTimersRef = useRef<Set<number>>(new Set());
  const sampleTokenRef = useRef(0);
  const sampleStateRef = useRef<SampleState>('idle');

  useEffect(() => {
    sampleStateRef.current = sampleState;
  }, [sampleState]);

  useEffect(() => {
    const element = sectionRef.current;
    if (!element) return;
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => setInView(entry.isIntersecting));
      },
      { threshold: 0.08 },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const disposeChain = useCallback(() => {
    const chain = chainRef.current;
    if (!chain) return;
    chainRef.current = null;
    try {
      chain.instrument.releaseAll();
    } catch {
      // 旧乐器可能已被释放
    }
    chain.instrument.dispose();
    chain.extras.forEach((node) => node.dispose());
  }, []);

  const ensureChain = useCallback((): KeyboardChain => {
    if (chainRef.current?.kind === presetId) return chainRef.current;
    disposeChain();
    const token = sampleTokenRef.current;
    const chain = createKeyboardChain(presetId, (state) => {
      if (token === sampleTokenRef.current) setSampleState(state);
    });
    chainRef.current = chain;
    return chain;
  }, [disposeChain, presetId]);

  const clearDemoTimers = useCallback(() => {
    demoTimersRef.current.forEach((id) => window.clearTimeout(id));
    demoTimersRef.current.clear();
  }, []);

  const clearHeldNotes = useCallback(() => {
    pressedRef.current.clear();
    soundingRef.current.clear();
    setActiveNotes(new Set());
    try {
      chainRef.current?.instrument.releaseAll();
    } catch {
      // 乐器尚未创建或已经释放
    }
  }, []);

  // 采样器需要提前开始加载，因此选中时立即准备乐器链
  useEffect(() => {
    if (presetId !== 'sampler' || chainRef.current) return;
    setSampleState('loading');
    try {
      ensureChain();
    } catch (error) {
      console.error(error);
      setSampleState('error');
    }
  }, [ensureChain, presetId]);

  // 卸载时释放全部音频节点，避免 HMR 或路由切换留下重复乐器
  useEffect(() => {
    return () => {
      sampleTokenRef.current += 1;
      clearDemoTimers();
      disposeChain();
    };
  }, [clearDemoTimers, disposeChain]);

  const pressNote = useCallback(
    async (note: string) => {
      if (pressedRef.current.has(note)) return;
      pressedRef.current.add(note);
      setActiveNotes(new Set(pressedRef.current));

      const okay = await engine.start();
      if (!okay) {
        pressedRef.current.delete(note);
        setActiveNotes(new Set(pressedRef.current));
        return;
      }
      if (!pressedRef.current.has(note)) return;

      let chain: KeyboardChain;
      try {
        chain = ensureChain();
      } catch (error) {
        console.error(error);
        return;
      }
      if (chain.kind === 'sampler' && sampleStateRef.current !== 'ready') return;

      chain.instrument.triggerAttack(note, undefined, 0.85);
      soundingRef.current.add(note);
    },
    [ensureChain],
  );

  const releaseNote = useCallback((note: string) => {
    pressedRef.current.delete(note);
    setActiveNotes(new Set(pressedRef.current));
    if (soundingRef.current.delete(note)) {
      try {
        chainRef.current?.instrument.triggerRelease(note);
      } catch {
        // 乐器已经被释放
      }
    }
  }, []);

  // 只有当琴键区域出现在视口中时，电脑键盘才接管发声
  useEffect(() => {
    if (!inView) return;

    const keyMap = new Map<string, number>();
    KEYBOARD_WHITE_KEYS.forEach(({ semi, computerKey }) => keyMap.set(computerKey, semi));
    KEYBOARD_BLACK_KEYS.forEach(({ semi, computerKey }) => keyMap.set(computerKey, semi));

    const isTypingTarget = (target: EventTarget | null) => {
      if (!(target instanceof HTMLElement)) return false;
      if (target.isContentEditable) return true;
      return ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName);
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.repeat || event.metaKey || event.ctrlKey || event.altKey) return;
      if (isTypingTarget(event.target)) return;
      const semi = keyMap.get(event.key.toLowerCase());
      if (semi === undefined) return;
      event.preventDefault();
      void pressNote(noteFromSemi(octave, semi));
    };

    const handleKeyUp = (event: KeyboardEvent) => {
      const semi = keyMap.get(event.key.toLowerCase());
      if (semi === undefined) return;
      releaseNote(noteFromSemi(octave, semi));
    };

    const handleBlur = () => {
      Array.from(pressedRef.current).forEach((note) => releaseNote(note));
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('blur', handleBlur);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('blur', handleBlur);
      handleBlur();
    };
  }, [inView, octave, pressNote, releaseNote]);

  const preset = useMemo(
    () => KEYBOARD_PRESETS.find((item) => item.id === presetId) ?? KEYBOARD_PRESETS[0],
    [presetId],
  );

  const switchPreset = (nextId: KeyboardPresetId) => {
    if (nextId === presetId) return;
    sampleTokenRef.current += 1;
    clearDemoTimers();
    clearHeldNotes();
    disposeChain();
    setPresetId(nextId);
    setSampleState(nextId === 'sampler' ? 'loading' : 'idle');
  };

  const changeOctave = (delta: number) => {
    const next = Math.min(5, Math.max(3, octave + delta));
    if (next === octave) return;
    clearDemoTimers();
    clearHeldNotes();
    setOctave(next);
  };

  const scheduleHighlight = (note: string, startMs: number, holdMs: number) => {
    const startId = window.setTimeout(() => {
      setActiveNotes((previous) => new Set(previous).add(note));
    }, startMs);
    const endId = window.setTimeout(() => {
      setActiveNotes((previous) => {
        const next = new Set(previous);
        next.delete(note);
        return next;
      });
    }, startMs + holdMs);
    demoTimersRef.current.add(startId);
    demoTimersRef.current.add(endId);
  };

  const handleDemo = async () => {
    const okay = await engine.start();
    if (!okay) return;

    let chain: KeyboardChain;
    try {
      chain = ensureChain();
    } catch (error) {
      console.error(error);
      return;
    }
    if (chain.kind === 'sampler' && sampleStateRef.current !== 'ready') return;

    clearDemoTimers();
    const now = Tone.now() + 0.08;
    const melodySemis = [4, 7, 11, 12, 11, 7, 4, 2];
    melodySemis.forEach((semi, index) => {
      const note = noteFromSemi(octave, semi);
      chain.instrument.triggerAttackRelease(note, 0.36, now + index * 0.19, 0.78);
      scheduleHighlight(note, index * 190, 260);
    });

    const chordSemis = [0, 4, 7, 12];
    chordSemis.forEach((semi) => {
      const note = noteFromSemi(octave, semi);
      chain.instrument.triggerAttackRelease(note, 1.05, now + 1.66, 0.7);
      scheduleHighlight(note, 1660, 1000);
    });
  };

  const activeList = useMemo(() => sortNotes(Array.from(activeNotes)), [activeNotes]);
  const code = useMemo(
    () => `${preset.codeLines.join('\n')}\n\n${formatTriggerCall(preset, activeList)}`,
    [activeList, preset],
  );

  const isSampler = presetId === 'sampler';
  const samplerLoading = isSampler && sampleState === 'loading';
  const samplerFailed = isSampler && sampleState === 'error';
  const demoDisabled = samplerLoading || samplerFailed;

  let screenText = '等待触键';
  if (activeList.length > 0) screenText = activeList.join('  +  ');
  else if (samplerLoading) screenText = '采样钢琴加载中…';
  else if (samplerFailed) screenText = '采样加载失败，请刷新页面重试';

  const makeKeyProps = (note: string, keyLabel: string) => ({
    type: 'button' as const,
    onPointerDown: (event: ReactPointerEvent<HTMLButtonElement>) => {
      if (event.pointerType === 'mouse' && event.button !== 0) return;
      event.preventDefault();
      try {
        event.currentTarget.setPointerCapture(event.pointerId);
      } catch {
        // 某些浏览器在合成事件中不支持捕获
      }
      void pressNote(note);
    },
    onPointerUp: () => releaseNote(note),
    onPointerCancel: () => releaseNote(note),
    onLostPointerCapture: () => releaseNote(note),
    onKeyDown: (event: ReactKeyboardEvent<HTMLButtonElement>) => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        if (!event.repeat) void pressNote(note);
      }
    },
    onKeyUp: (event: ReactKeyboardEvent<HTMLButtonElement>) => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        releaseNote(note);
      }
    },
    onContextMenu: (event: ReactMouseEvent<HTMLButtonElement>) => event.preventDefault(),
    'aria-label': `${note}，电脑按键 ${keyLabel}`,
  });

  return (
    <section
      id="keys"
      ref={sectionRef}
      className="section keys-section"
      aria-labelledby="keys-title"
    >
      <div className="container">
        <div className="section-head">
          <div className="section-head-main">
            <span className="module-pill">
              <span className="module-pill-num">01</span>
              即兴演奏
            </span>
            <h2 id="keys-title">
              按下去，
              <br />
              就是合成器。
            </h2>
          </div>
          <p className="section-lead">
            同一排琴键，背后可以换四种发声方式：三角波合成器、FM
            电钢、拨弦合成，以及只用五个采样就铺满键盘的
            Tone.Sampler。用鼠标、触屏，或者直接敲电脑键盘。
          </p>
        </div>

        <div className="keys-layout">
          <div className="keys-console">
            <div className="keys-toolbar">
              <div className="preset-tabs" role="group" aria-label="音色预设">
                {KEYBOARD_PRESETS.map((item) => {
                  const active = item.id === presetId;
                  const loading = item.id === 'sampler' && sampleState === 'loading';
                  return (
                    <button
                      key={item.id}
                      type="button"
                      className={`preset-tab${active ? ' is-active' : ''}`}
                      aria-pressed={active}
                      onClick={() => switchPreset(item.id)}
                    >
                      <span className="preset-tab-name">{item.name}</span>
                      <span className="preset-tab-engine">
                        {loading ? '加载中…' : item.engineLabel}
                      </span>
                    </button>
                  );
                })}
              </div>
              <button
                type="button"
                className="keys-demo-btn"
                onClick={handleDemo}
                disabled={demoDisabled}
                title={demoDisabled ? '采样加载完成后即可试听' : '自动弹一小段旋律'}
              >
                <PlayIcon />
                <span>听一段示范</span>
              </button>
            </div>

            <div className="keys-screen">
              <Scope className="keys-screen-canvas" color="#FFE6A8" grid area lineWidth={2.2} />
              <div className="keys-screen-overlay">
                {activeList.length > 0 ? (
                  <div className="screen-notes" aria-label={screenText}>
                    {activeList.map((note) => (
                      <span key={note} className="screen-note-chip">
                        {note}
                      </span>
                    ))}
                  </div>
                ) : (
                  <span className="screen-tag" title={screenText}>
                    {screenText}
                  </span>
                )}
                <span className="screen-meta">{preset.engineLabel}</span>
              </div>
            </div>

            <div className="keys-keys-head">
              <p className="keys-help">{preset.blurb}</p>
              <div className="octave-stepper" role="group" aria-label="切换八度">
                <span className="octave-label">八度</span>
                <button
                  type="button"
                  className="octave-btn"
                  onClick={() => changeOctave(-1)}
                  disabled={octave <= 3}
                  aria-label="降低一个八度"
                >
                  −
                </button>
                <span className="octave-value" aria-live="polite">
                  C{octave}–E{octave + 1}
                </span>
                <button
                  type="button"
                  className="octave-btn"
                  onClick={() => changeOctave(1)}
                  disabled={octave >= 5}
                  aria-label="升高一个八度"
                >
                  +
                </button>
              </div>
            </div>

            <div className="piano-scroll" tabIndex={0} role="region" aria-label="钢琴键盘">
              <div className="piano">
                <div className="piano-whites">
                  {KEYBOARD_WHITE_KEYS.map(({ semi, computerKey }) => {
                    const note = noteFromSemi(octave, semi);
                    const active = activeNotes.has(note);
                    const isRoot = semi % 12 === 0;
                    const keyLabel = computerKey === ';' ? ';' : computerKey.toUpperCase();
                    return (
                      <button
                        key={semi}
                        {...makeKeyProps(note, keyLabel)}
                        className={`piano-key piano-key--white${isRoot ? ' is-root' : ''}${active ? ' is-active' : ''}`}
                      >
                        <span className="key-hint">{keyLabel}</span>
                        <span className="key-name">{note}</span>
                      </button>
                    );
                  })}
                </div>
                {KEYBOARD_BLACK_KEYS.map(({ semi, computerKey, left }) => {
                  const note = noteFromSemi(octave, semi);
                  const active = activeNotes.has(note);
                  const keyLabel = computerKey.toUpperCase();
                  return (
                    <button
                      key={semi}
                      {...makeKeyProps(note, keyLabel)}
                      className={`piano-key piano-key--black${active ? ' is-active' : ''}`}
                      style={{ left: `${left}%` }}
                    >
                      <span className="key-hint">{keyLabel}</span>
                    </button>
                  );
                })}
              </div>
            </div>
            <p className="swipe-hint">在琴键上左右滑动，可以弹到更高的音。</p>
          </div>

          <aside className="keys-aside" aria-label="演奏说明与代码">
            <CodeBlock code={code} label="实时生成的代码" compact />
            <div className="keys-legend">
              <h3>怎么弹</h3>
              <ul>
                <li>
                  <span className="legend-label">白键</span>
                  <span className="kbd-row">
                    {['A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L', ';'].map((key) => (
                      <kbd key={key}>{key}</kbd>
                    ))}
                  </span>
                </li>
                <li>
                  <span className="legend-label">黑键</span>
                  <span className="kbd-row">
                    {['W', 'E', 'T', 'Y', 'U', 'O', 'P'].map((key) => (
                      <kbd key={key}>{key}</kbd>
                    ))}
                  </span>
                </li>
              </ul>
              <p>
                只要琴键区域出现在屏幕里，电脑键盘就会自动接管。也可以用鼠标或手指直接按，按住不放就能持续发声。
              </p>
              <span className="keys-engine-state">
                <span
                  className={`led${snapshot.status === 'running' ? ' is-on' : ''}`}
                  aria-hidden="true"
                />
                {snapshot.status === 'running'
                  ? '音频已连接'
                  : snapshot.status === 'muted'
                    ? '当前静音'
                    : '首次触键时开启音频'}
              </span>
            </div>
          </aside>
        </div>
      </div>
    </section>
  );
}
