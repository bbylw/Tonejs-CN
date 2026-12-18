import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import type * as ToneType from 'tone';
import { engine } from '../audio/engine';
import {
  DEFAULT_BASS_NOTE,
  PLUCK_DEFAULTS,
  RHYTHM_PRESETS,
  STEP_COUNT,
  TRACK_META,
  clonePattern,
  emptyPattern,
  randomPattern,
  type RhythmPattern,
  type RhythmPreset,
  type RhythmTrackId,
} from '../audio/rhythmPatterns';
import { getLoadedTone, type ToneModule } from '../audio/toneLoader';
import { useEngine } from '../hooks/useEngine';
import { DiceIcon, PlayIcon, ReplayIcon, StopIcon, TrashIcon } from './icons';
import { Scope } from './Scope';

interface RhythmNodes {
  kick: ToneType.MembraneSynth;
  snare: ToneType.NoiseSynth;
  snareFilter: ToneType.Filter;
  hat: ToneType.NoiseSynth;
  hatFilter: ToneType.Filter;
  bass: ToneType.MonoSynth;
  pluck: ToneType.PolySynth<ToneType.FMSynth>;
  pluckDelay: ToneType.FeedbackDelay;
}

const GROUPS = [0, 1, 2, 3];
const BEATS_PER_GROUP = [0, 1, 2, 3];

const INITIAL_MUTED: Record<RhythmTrackId, boolean> = {
  kick: false,
  snare: false,
  hat: false,
  bass: false,
  pluck: false,
};

function hasAnyActiveCell(pattern: RhythmPattern): boolean {
  return (
    pattern.kick.some(Boolean) ||
    pattern.snare.some(Boolean) ||
    pattern.hat.some(Boolean) ||
    pattern.bass.some((cell) => cell !== null) ||
    pattern.pluck.some((cell) => cell !== null)
  );
}

function isCellActive(pattern: RhythmPattern, track: RhythmTrackId, step: number): boolean {
  const cell = pattern[track][step];
  return typeof cell === 'boolean' ? cell : cell !== null;
}

function createRhythmNodes(Tone: ToneModule): RhythmNodes {
  const kick = new Tone.MembraneSynth({
    volume: -4,
    pitchDecay: 0.05,
    octaves: 7,
    oscillator: { type: 'sine' },
    envelope: { attack: 0.001, decay: 0.32, sustain: 0.01, release: 0.9 },
  }).connect(engine.input);

  const snareFilter = new Tone.Filter(1200, 'highpass', -12).connect(engine.input);
  const snare = new Tone.NoiseSynth({
    volume: -10,
    noise: { type: 'white' },
    envelope: { attack: 0.001, decay: 0.15, sustain: 0, release: 0.02 },
  }).connect(snareFilter);

  const hatFilter = new Tone.Filter(7200, 'highpass', -12).connect(engine.input);
  const hat = new Tone.NoiseSynth({
    volume: -16,
    noise: { type: 'white' },
    envelope: { attack: 0.001, decay: 0.035, sustain: 0, release: 0.01 },
  }).connect(hatFilter);

  const bass = new Tone.MonoSynth({
    volume: -11,
    oscillator: { type: 'sawtooth' },
    envelope: { attack: 0.006, decay: 0.2, sustain: 0.45, release: 0.18 },
    filterEnvelope: {
      attack: 0.002,
      decay: 0.16,
      sustain: 0.25,
      release: 0.2,
      baseFrequency: 150,
      octaves: 2.6,
    },
  });
  bass.filter.Q.value = 1.4;
  bass.connect(engine.input);

  const pluckDelay = new Tone.FeedbackDelay({
    delayTime: 0.2,
    feedback: 0.26,
    wet: 0.22,
  }).connect(engine.input);
  const pluck = new Tone.PolySynth(Tone.FMSynth, {
    harmonicity: 3,
    modulationIndex: 2.2,
    oscillator: { type: 'sine' },
    envelope: { attack: 0.002, decay: 0.26, sustain: 0.02, release: 0.45 },
    modulation: { type: 'sine' },
    modulationEnvelope: { attack: 0.002, decay: 0.16, sustain: 0.02, release: 0.25 },
  });
  pluck.maxPolyphony = 8;
  pluck.volume.value = -17;
  pluck.connect(pluckDelay);

  return { kick, snare, snareFilter, hat, hatFilter, bass, pluck, pluckDelay };
}

export function RhythmSection() {
  const snapshot = useEngine();
  const initialPreset = RHYTHM_PRESETS[0];
  const [pattern, setPattern] = useState<RhythmPattern>(() => clonePattern(initialPreset.pattern));
  const [activePresetId, setActivePresetId] = useState<string | null>(initialPreset.id);
  const [bpm, setBpm] = useState(initialPreset.bpm);
  const [swing, setSwing] = useState(initialPreset.swing);
  const [isPlaying, setIsPlaying] = useState(false);
  const [starting, setStarting] = useState(false);
  const [currentStep, setCurrentStep] = useState(-1);
  const [mutedTracks, setMutedTracks] = useState<Record<RhythmTrackId, boolean>>(INITIAL_MUTED);
  const [undoPattern, setUndoPattern] = useState<RhythmPattern | null>(null);

  const nodesRef = useRef<RhythmNodes | null>(null);
  const patternRef = useRef<RhythmPattern>(clonePattern(initialPreset.pattern));
  const mutedTracksRef = useRef<Record<RhythmTrackId, boolean>>({ ...INITIAL_MUTED });
  const bpmRef = useRef(initialPreset.bpm);
  const swingRef = useRef(initialPreset.swing);
  const stepRef = useRef(0);
  const repeatIdRef = useRef<number | null>(null);
  const playSessionRef = useRef(0);
  const isPlayingRef = useRef(false);
  const paintRef = useRef<{ track: RhythmTrackId; value: boolean; pointerId: number } | null>(null);
  const suppressClickRef = useRef(false);

  const triggerStep = useCallback((Tone: ToneModule, time: number) => {
    if (!isPlayingRef.current) return;
    const nodes = nodesRef.current;
    if (!nodes) return;

    const step = stepRef.current % STEP_COUNT;
    stepRef.current = step + 1;
    const current = patternRef.current;
    const muted = mutedTracksRef.current;

    if (!muted.kick && current.kick[step]) nodes.kick.triggerAttackRelease('C1', '8n', time, 0.92);
    if (!muted.snare && current.snare[step]) nodes.snare.triggerAttackRelease('16n', time, 0.7);
    if (!muted.hat && current.hat[step]) nodes.hat.triggerAttackRelease('32n', time, 0.5);

    const bassNote = current.bass[step];
    if (!muted.bass && bassNote) nodes.bass.triggerAttackRelease(bassNote, '16n', time, 0.82);

    const pluckNote = current.pluck[step];
    if (!muted.pluck && pluckNote) nodes.pluck.triggerAttackRelease(pluckNote, '16n', time, 0.52);

    const session = playSessionRef.current;
    Tone.getDraw().schedule(() => {
      if (isPlayingRef.current && playSessionRef.current === session) {
        setCurrentStep(step);
      }
    }, time);
  }, []);

  const ensureSetup = useCallback(
    (Tone: ToneModule) => {
      if (!nodesRef.current) {
        nodesRef.current = createRhythmNodes(Tone);
      }
      const transport = Tone.getTransport();
      transport.bpm.value = bpmRef.current;
      transport.timeSignature = 4;
      transport.swing = swingRef.current;
      transport.swingSubdivision = '8n';
      if (repeatIdRef.current === null) {
        repeatIdRef.current = transport.scheduleRepeat((time) => triggerStep(Tone, time), '16n', 0);
      }
      return transport;
    },
    [triggerStep],
  );

  // 结束拖拽涂抹状态
  useEffect(() => {
    const endPaint = () => {
      paintRef.current = null;
    };
    window.addEventListener('pointerup', endPaint);
    window.addEventListener('pointercancel', endPaint);
    return () => {
      window.removeEventListener('pointerup', endPaint);
      window.removeEventListener('pointercancel', endPaint);
    };
  }, []);

  useEffect(() => {
    return () => {
      isPlayingRef.current = false;
      playSessionRef.current += 1;
      const Tone = getLoadedTone();
      if (Tone) {
        const transport = Tone.getTransport();
        transport.stop();
        try {
          transport.position = 0;
        } catch {
          // Transport 可能在卸载过程中已被重置
        }
        if (repeatIdRef.current !== null) {
          transport.clear(repeatIdRef.current);
          repeatIdRef.current = null;
        }
        transport.swing = 0;
      }
      const nodes = nodesRef.current;
      nodesRef.current = null;
      if (nodes) {
        (Object.values(nodes) as Array<{ dispose: () => unknown }>).forEach((node) =>
          node.dispose(),
        );
      }
    };
  }, []);

  const stopPlayback = useCallback(() => {
    isPlayingRef.current = false;
    playSessionRef.current += 1;
    const Tone = getLoadedTone();
    if (Tone) {
      const transport = Tone.getTransport();
      transport.stop();
      try {
        transport.position = 0;
      } catch {
        // 忽略停止时的位置异常
      }
    }
    stepRef.current = 0;
    setCurrentStep(-1);
    setIsPlaying(false);
  }, []);

  const handleToggle = async () => {
    if (isPlayingRef.current) {
      stopPlayback();
      return;
    }
    if (starting) return;
    setStarting(true);
    try {
      const okay = await engine.start();
      if (!okay) return;
      const Tone = getLoadedTone();
      if (!Tone) return;
      const transport = ensureSetup(Tone);
      transport.stop();
      transport.position = 0;
      transport.bpm.value = bpmRef.current;
      transport.swing = swingRef.current;
      stepRef.current = 0;
      playSessionRef.current += 1;
      setCurrentStep(-1);
      isPlayingRef.current = true;
      transport.start('+0.05');
      setIsPlaying(true);
    } catch (error) {
      console.error('节奏引擎启动失败', error);
      isPlayingRef.current = false;
      setIsPlaying(false);
    } finally {
      setStarting(false);
    }
  };

  const updateBpm = (value: number) => {
    const next = Math.min(170, Math.max(72, Math.round(value)));
    bpmRef.current = next;
    setBpm(next);
    const Tone = getLoadedTone();
    if (Tone && nodesRef.current) {
      Tone.getTransport().bpm.value = next;
    }
  };

  const updateSwing = (value: number) => {
    const next = Math.min(0.6, Math.max(0, value));
    swingRef.current = next;
    setSwing(next);
    const Tone = getLoadedTone();
    if (Tone && nodesRef.current) {
      Tone.getTransport().swing = next;
    }
  };

  const selectPreset = (preset: RhythmPreset) => {
    const nextPattern = clonePattern(preset.pattern);
    patternRef.current = nextPattern;
    setPattern(nextPattern);
    setActivePresetId(preset.id);
    setUndoPattern(null);
    updateBpm(preset.bpm);
    updateSwing(preset.swing);
  };

  const setCell = (track: RhythmTrackId, step: number, active: boolean) => {
    if (isCellActive(patternRef.current, track, step) === active) return;
    const next = clonePattern(patternRef.current);
    if (track === 'kick' || track === 'snare' || track === 'hat') {
      next[track][step] = active;
    } else if (track === 'bass') {
      next.bass[step] = active ? DEFAULT_BASS_NOTE : null;
    } else {
      next.pluck[step] = active ? PLUCK_DEFAULTS[step % PLUCK_DEFAULTS.length] : null;
    }
    patternRef.current = next;
    setPattern(next);
    setActivePresetId(null);
    setUndoPattern(null);
  };

  const toggleCell = (track: RhythmTrackId, step: number) => {
    setCell(track, step, !isCellActive(patternRef.current, track, step));
  };

  const toggleMute = (track: RhythmTrackId) => {
    const nextMuted = {
      ...mutedTracksRef.current,
      [track]: !mutedTracksRef.current[track],
    };
    mutedTracksRef.current = nextMuted;
    setMutedTracks(nextMuted);
  };

  const handleCellPointerDown = (
    event: ReactPointerEvent<HTMLButtonElement>,
    track: RhythmTrackId,
    step: number,
  ) => {
    if (event.pointerType !== 'mouse' || event.button !== 0) return;
    event.preventDefault();
    const nextActive = !isCellActive(patternRef.current, track, step);
    suppressClickRef.current = true;
    paintRef.current = { track, value: nextActive, pointerId: event.pointerId };
    setCell(track, step, nextActive);
  };

  const handleCellPointerEnter = (track: RhythmTrackId, step: number) => {
    const paint = paintRef.current;
    if (!paint || paint.track !== track) return;
    setCell(track, step, paint.value);
  };

  const handleRandom = () => {
    const next = randomPattern();
    patternRef.current = next;
    setPattern(next);
    setActivePresetId(null);
    setUndoPattern(null);
  };

  const handleClear = () => {
    if (hasAnyActiveCell(patternRef.current)) {
      setUndoPattern(clonePattern(patternRef.current));
    }
    const next = emptyPattern();
    patternRef.current = next;
    setPattern(next);
    setActivePresetId(null);
  };

  const handleUndoClear = () => {
    if (!undoPattern) return;
    const restored = clonePattern(undoPattern);
    patternRef.current = restored;
    setPattern(restored);
    setUndoPattern(null);
  };

  const activePreset = useMemo(
    () => RHYTHM_PRESETS.find((preset) => preset.id === activePresetId) ?? null,
    [activePresetId],
  );

  const glowDuration = Math.round((60 / bpm) * 1000) / 4;
  const swingPercent = Math.round(swing * 100);
  const bpmId = useId();
  const swingId = useId();
  const bpmProgress = ((bpm - 72) / (170 - 72)) * 100;
  const swingProgress = (swingPercent / 60) * 100;

  return (
    <section id="rhythm" className="section rhythm-section" aria-labelledby="rhythm-title">
      <div className="container">
        <div className="section-head section-head--light">
          <div className="section-head-main">
            <span className="module-pill module-pill--sun">
              <span className="module-pill-num">02</span>
              节奏引擎
            </span>
            <h2 id="rhythm-title">
              十六步，
              <br />
              搭出一整支乐队。
            </h2>
          </div>
          <div className="section-lead">
            <p>
              Tone.Transport
              是整台机器的指挥：它可以让事件开始、停止、循环，还能边跑边改速度和摇摆。
              在一个十六分音符的回调里，把底鼓、军鼓、踩镲、贝斯和拨弦排进网格，剩下的交给它准时触发。
            </p>
            <p className="rhythm-tip">
              点按或拖动连续涂抹格子；点轨道名可静音，清空后也能随时撤销。
            </p>
          </div>
        </div>

        <div className="seq-console">
          <div className="seq-top">
            <div className="seq-preset-row">
              <div className="seq-presets" role="group" aria-label="节奏预设">
                {RHYTHM_PRESETS.map((preset) => {
                  const active = activePresetId === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      className={`seq-preset${active ? ' is-active' : ''}`}
                      aria-pressed={active}
                      onClick={() => selectPreset(preset)}
                    >
                      {preset.name}
                    </button>
                  );
                })}
                {activePresetId === null ? <span className="seq-custom-tag">自由编排</span> : null}
              </div>
              <span className="seq-vibe">
                {activePreset ? activePreset.vibe : '这是你自己的节奏，点预设可以随时还原。'}
              </span>
            </div>

            <div className="seq-controls">
              <button
                type="button"
                className={`seq-play${isPlaying ? ' is-playing' : ''}`}
                onClick={handleToggle}
                disabled={starting}
              >
                {isPlaying ? <StopIcon /> : <PlayIcon />}
                <span>{isPlaying ? '停止节奏' : starting ? '准备中…' : '播放节奏'}</span>
              </button>

              <div className="seq-slider">
                <div className="seq-slider-head">
                  <label htmlFor={bpmId}>速度</label>
                  <output htmlFor={bpmId}>
                    <strong>
                      {bpm} <small>BPM</small>
                    </strong>
                  </output>
                </div>
                <input
                  id={bpmId}
                  type="range"
                  min={72}
                  max={170}
                  step={1}
                  value={bpm}
                  onChange={(event) => updateBpm(Number(event.target.value))}
                  aria-valuetext={`${bpm} BPM`}
                  style={{ '--slider-progress': `${bpmProgress}%` } as CSSProperties}
                />
              </div>

              <div className="seq-slider seq-slider--swing">
                <div className="seq-slider-head">
                  <label htmlFor={swingId}>摇摆</label>
                  <output htmlFor={swingId}>
                    <strong>
                      {swingPercent}
                      <small>%</small>
                    </strong>
                  </output>
                </div>
                <input
                  id={swingId}
                  type="range"
                  min={0}
                  max={60}
                  step={1}
                  value={swingPercent}
                  onChange={(event) => updateSwing(Number(event.target.value) / 100)}
                  aria-valuetext={`${swingPercent}%`}
                  style={{ '--slider-progress': `${swingProgress}%` } as CSSProperties}
                />
              </div>

              <div className="seq-tools">
                {undoPattern ? (
                  <button
                    type="button"
                    className="seq-tool-btn seq-tool-btn--undo"
                    onClick={handleUndoClear}
                  >
                    <ReplayIcon />
                    <span>撤销清空</span>
                  </button>
                ) : null}
                <button type="button" className="seq-tool-btn" onClick={handleRandom}>
                  <DiceIcon />
                  <span>随机编排</span>
                </button>
                <button type="button" className="seq-tool-btn" onClick={handleClear}>
                  <TrashIcon />
                  <span>清空</span>
                </button>
              </div>
            </div>
          </div>

          <p className="seq-swipe-hint">在网格上左右滑动，查看全部 16 步。</p>

          <div className="seq-body">
            <div className="seq-grid-scroll" tabIndex={0} role="region" aria-label="十六步音序网格">
              <div className="seq-grid">
                <div className="seq-row seq-row--head" aria-hidden="true">
                  <div className="seq-track-head seq-track-head--empty">轨道 · 静音</div>
                  <div className="seq-groups">
                    {GROUPS.map((group) => (
                      <div className="seq-group" key={group}>
                        {BEATS_PER_GROUP.map((beat) => {
                          const step = group * 4 + beat;
                          return (
                            <span
                              key={step}
                              className={`seq-step-num${currentStep === step ? ' is-current' : ''}${
                                beat === 0 ? ' is-beat' : ''
                              }`}
                            >
                              {step + 1}
                            </span>
                          );
                        })}
                      </div>
                    ))}
                  </div>
                </div>

                {TRACK_META.map((meta) => {
                  const muted = mutedTracks[meta.id];
                  return (
                    <div
                      className={`seq-row${muted ? ' is-muted' : ''}`}
                      key={meta.id}
                      style={{ '--track-color': meta.color } as CSSProperties}
                    >
                      <button
                        type="button"
                        className={`seq-track-head seq-track-btn${muted ? ' is-muted' : ''}`}
                        aria-pressed={muted}
                        title={muted ? '点击恢复此轨道' : '点击静音此轨道'}
                        onClick={() => toggleMute(meta.id)}
                      >
                        <span className="seq-track-dot" aria-hidden="true" />
                        <span className="seq-track-names">
                          <strong>{meta.name}</strong>
                          <small>{muted ? '已静音' : meta.code}</small>
                        </span>
                        <span className="visually-hidden">，静音轨道</span>
                      </button>
                      <div className="seq-groups">
                        {GROUPS.map((group) => (
                          <div className="seq-group" key={group}>
                            {BEATS_PER_GROUP.map((beat) => {
                              const step = group * 4 + beat;
                              const cell = pattern[meta.id][step];
                              const active = typeof cell === 'boolean' ? cell : cell !== null;
                              const noteText = typeof cell === 'string' ? `，${cell}` : '';
                              return (
                                <button
                                  key={step}
                                  type="button"
                                  className={`seq-cell${active ? ' is-active' : ''}${
                                    currentStep === step ? ' is-current' : ''
                                  }`}
                                  aria-pressed={active}
                                  aria-label={`${meta.name}，第 ${step + 1} 步${noteText}`}
                                  onPointerDown={(event) =>
                                    handleCellPointerDown(event, meta.id, step)
                                  }
                                  onPointerEnter={() => handleCellPointerEnter(meta.id, step)}
                                  onClick={() => {
                                    if (suppressClickRef.current) {
                                      suppressClickRef.current = false;
                                      return;
                                    }
                                    toggleCell(meta.id, step);
                                  }}
                                >
                                  {typeof cell === 'string' ? (
                                    <span className="seq-cell-note" aria-hidden="true">
                                      {cell}
                                    </span>
                                  ) : null}
                                </button>
                              );
                            })}
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <aside className="seq-side" aria-label="播放状态">
              <div className="seq-side-label">当前步</div>
              <div className="seq-step-readout" aria-live="off">
                <span className={currentStep >= 0 ? undefined : 'is-idle'}>
                  {currentStep >= 0 ? String(currentStep + 1).padStart(2, '0') : '00'}
                </span>
                <small>/ 16</small>
              </div>
              <div className="seq-side-screen">
                <Scope className="seq-side-canvas" color="#FFE4A0" area lineWidth={2} />
                <span className="seq-side-screen-tag">Master</span>
              </div>
              <div className="seq-side-status">
                <span className={`led${isPlaying ? ' is-on' : ''}`} aria-hidden="true" />
                <span>
                  {snapshot.status === 'error'
                    ? '音频不可用，请检查浏览器设置'
                    : isPlaying
                      ? 'Transport 正在运行'
                      : '等待启动 Transport'}
                </span>
              </div>
              <p className="seq-side-note">
                每个回调都会收到精确的 <code>time</code> 参数，并交给 <code>Tone.getDraw()</code>{' '}
                同步刷新播放头，避免定时器漂移。
              </p>
              <span
                className="seq-glow-hint"
                style={{ '--glow-ms': `${glowDuration}ms` } as CSSProperties}
              >
                步进间隔约 {Math.round(glowDuration)} ms
              </span>
            </aside>
          </div>
        </div>
      </div>
    </section>
  );
}
