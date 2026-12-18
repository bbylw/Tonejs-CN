import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import type * as ToneType from 'tone';
import { engine } from '../audio/engine';
import {
  DEFAULT_SCULPT_POINT,
  SCULPT_PRESETS,
  buildSculptCode,
  computeSculptValues,
  type SculptPoint,
  type SculptPreset,
} from '../audio/sculptPresets';
import { getLoadedTone, loadTone, type ToneModule } from '../audio/toneLoader';
import { CodeBlock } from './CodeBlock';
import { ChevronRightIcon } from './icons';

interface SculptGraph {
  synth: ToneType.FMSynth;
  filter: ToneType.Filter;
  delay: ToneType.FeedbackDelay;
}

const clamp01 = (value: number) => Math.min(1, Math.max(0, value));
const roundPoint = (value: number) => Math.round(clamp01(value) * 1000) / 1000;

function applyValues(
  preset: SculptPreset,
  point: SculptPoint,
  filter: ToneType.Filter,
  delay: ToneType.FeedbackDelay,
  synth: ToneType.FMSynth | null,
  ramp: number,
): void {
  const values = computeSculptValues(preset, point);
  filter.frequency.rampTo(values.cutoff, ramp);
  filter.Q.rampTo(values.q, ramp);
  delay.wet.rampTo(values.delayWet, ramp);
  delay.feedback.rampTo(values.delayFeedback, ramp);
  delay.delayTime.rampTo(preset.delayTime, ramp);
  if (synth) synth.modulationIndex.rampTo(Math.max(0.01, values.fmIndex), ramp);
}

function createSculptSynth(
  Tone: ToneModule,
  preset: SculptPreset,
  point: SculptPoint,
  destination: ToneType.Filter,
): ToneType.FMSynth {
  const values = computeSculptValues(preset, point);
  const synth = new Tone.FMSynth({
    harmonicity: preset.harmonicity,
    modulationIndex: Math.max(0.01, values.fmIndex),
    oscillator: { type: preset.oscillator },
    envelope: {
      attack: preset.attack,
      decay: preset.decay,
      sustain: preset.sustain,
      release: preset.release,
    },
    modulation: { type: preset.modulation },
    modulationEnvelope: {
      attack: preset.modAttack,
      decay: preset.modDecay,
      sustain: preset.modSustain,
      release: preset.modRelease,
    },
  });
  synth.volume.value = preset.volume;
  synth.connect(destination);
  return synth;
}

export function SculptSection() {
  const initialPreset = SCULPT_PRESETS[0];
  const [presetId, setPresetId] = useState(initialPreset.id);
  const [point, setPoint] = useState<SculptPoint>(DEFAULT_SCULPT_POINT);
  const [held, setHeld] = useState(false);

  const padRef = useRef<HTMLDivElement>(null);
  const filterRef = useRef<ToneType.Filter | null>(null);
  const delayRef = useRef<ToneType.FeedbackDelay | null>(null);
  const synthRef = useRef<ToneType.FMSynth | null>(null);
  const presetRef = useRef<SculptPreset>(initialPreset);
  const pointRef = useRef<SculptPoint>(DEFAULT_SCULPT_POINT);
  const heldRef = useRef(false);
  const attackedRef = useRef(false);
  const activePointerRef = useRef<number | null>(null);

  const ensureGraph = useCallback((Tone: ToneModule): SculptGraph => {
    if (!filterRef.current) {
      const filter = new Tone.Filter(1860, 'lowpass', -24);
      const delay = new Tone.FeedbackDelay({
        delayTime: presetRef.current.delayTime,
        feedback: 0.3,
        wet: 0.3,
      });
      filter.connect(delay);
      delay.connect(engine.input);
      filterRef.current = filter;
      delayRef.current = delay;
    }
    if (!synthRef.current) {
      synthRef.current = createSculptSynth(
        Tone,
        presetRef.current,
        pointRef.current,
        filterRef.current,
      );
    }
    const graph: SculptGraph = {
      synth: synthRef.current,
      filter: filterRef.current,
      delay: delayRef.current!,
    };
    applyValues(presetRef.current, pointRef.current, graph.filter, graph.delay, graph.synth, 0.03);
    return graph;
  }, []);

  const releaseSynth = useCallback(() => {
    if (!attackedRef.current) return;
    attackedRef.current = false;
    try {
      synthRef.current?.triggerRelease();
    } catch {
      // 合成器可能已经被重建
    }
  }, []);

  const attackSynth = useCallback(
    (Tone: ToneModule) => {
      const graph = ensureGraph(Tone);
      graph.synth.triggerAttack(presetRef.current.note, undefined, 0.78);
      attackedRef.current = true;
    },
    [ensureGraph],
  );

  useEffect(() => {
    return () => {
      heldRef.current = false;
      attackedRef.current = false;
      try {
        synthRef.current?.triggerRelease();
      } catch {
        // 忽略卸载时的释放异常
      }
      synthRef.current?.dispose();
      filterRef.current?.dispose();
      delayRef.current?.dispose();
      synthRef.current = null;
      filterRef.current = null;
      delayRef.current = null;
    };
  }, []);

  const updatePoint = useCallback((next: SculptPoint, ramp = 0.05) => {
    pointRef.current = next;
    setPoint(next);
    const filter = filterRef.current;
    const delay = delayRef.current;
    if (filter && delay) {
      applyValues(presetRef.current, next, filter, delay, synthRef.current, ramp);
    }
  }, []);

  const endHold = useCallback(() => {
    activePointerRef.current = null;
    if (!heldRef.current) return;
    heldRef.current = false;
    setHeld(false);
    releaseSynth();
  }, [releaseSynth]);

  const beginHold = async () => {
    heldRef.current = true;
    setHeld(true);
    const okay = await engine.start();
    if (!okay) {
      if (heldRef.current) {
        heldRef.current = false;
        setHeld(false);
      }
      return;
    }
    if (!heldRef.current) return;
    const Tone = getLoadedTone();
    if (!Tone) return;
    try {
      attackSynth(Tone);
    } catch (error) {
      console.error('FMSynth 启动失败', error);
      heldRef.current = false;
      setHeld(false);
    }
  };

  const pointFromEvent = (event: ReactPointerEvent<HTMLDivElement>): SculptPoint => {
    const rect = event.currentTarget.getBoundingClientRect();
    return {
      x: roundPoint((event.clientX - rect.left) / rect.width),
      y: roundPoint(1 - (event.clientY - rect.top) / rect.height),
    };
  };

  const handlePointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    if (activePointerRef.current !== null) return;
    event.preventDefault();
    event.currentTarget.focus({ preventScroll: true });
    activePointerRef.current = event.pointerId;
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // 某些浏览器不支持指针捕获
    }
    const next = pointFromEvent(event);
    updatePoint(next, 0.03);
    if (!heldRef.current) void beginHold();
  };

  const handlePointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (activePointerRef.current !== event.pointerId) return;
    updatePoint(pointFromEvent(event), 0.045);
  };

  const handlePointerUp = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (activePointerRef.current !== event.pointerId) return;
    endHold();
  };

  const handlePadKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (event.key === ' ' || event.key === 'Enter') {
      event.preventDefault();
      if (event.repeat || heldRef.current) return;
      void beginHold();
      return;
    }
    if (event.key === 'Escape') {
      endHold();
      return;
    }
    if (!event.key.startsWith('Arrow')) return;
    event.preventDefault();
    const step = event.shiftKey ? 0.1 : 0.04;
    const current = pointRef.current;
    let { x, y } = current;
    if (event.key === 'ArrowLeft') x -= step;
    else if (event.key === 'ArrowRight') x += step;
    else if (event.key === 'ArrowUp') y += step;
    else if (event.key === 'ArrowDown') y -= step;
    updatePoint({ x: roundPoint(x), y: roundPoint(y) }, 0.06);
  };

  const handlePadKeyUp = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (event.key === ' ' || event.key === 'Enter') {
      event.preventDefault();
      endHold();
    }
  };

  const selectPreset = (preset: SculptPreset) => {
    presetRef.current = preset;
    setPresetId(preset.id);

    attackedRef.current = false;
    const oldSynth = synthRef.current;
    synthRef.current = null;
    if (oldSynth) {
      try {
        oldSynth.triggerRelease();
      } catch {
        // 忽略旧合成器的释放异常
      }
      oldSynth.dispose();
    }

    const loadedTone = getLoadedTone();
    if (heldRef.current && loadedTone) {
      let graph: SculptGraph;
      try {
        graph = ensureGraph(loadedTone);
      } catch (error) {
        console.error('FMSynth 重建失败', error);
        return;
      }
      applyValues(preset, pointRef.current, graph.filter, graph.delay, graph.synth, 0.03);
      graph.synth.triggerAttack(preset.note, undefined, 0.78);
      attackedRef.current = true;
      return;
    }

    void (async () => {
      const okay = await engine.start();
      if (!okay || heldRef.current || presetRef.current.id !== preset.id) return;
      const Tone = await loadTone();
      if (heldRef.current || presetRef.current.id !== preset.id) return;
      const readyGraph = ensureGraph(Tone);
      applyValues(
        preset,
        pointRef.current,
        readyGraph.filter,
        readyGraph.delay,
        readyGraph.synth,
        0.03,
      );
      readyGraph.synth.triggerAttackRelease(preset.note, 0.85, Tone.now() + 0.04, 0.7);
    })();
  };

  const preset = useMemo(
    () => SCULPT_PRESETS.find((item) => item.id === presetId) ?? initialPreset,
    [initialPreset, presetId],
  );
  const values = useMemo(() => computeSculptValues(preset, point), [point, preset]);
  const code = useMemo(() => buildSculptCode(preset, values), [preset, values]);

  const padStyle = {
    '--px': `${(point.x * 100).toFixed(2)}%`,
    '--py': `${((1 - point.y) * 100).toFixed(2)}%`,
    '--pad-accent': preset.color,
  } as CSSProperties;

  const cutoffRatio =
    Math.log(values.cutoff / preset.cutoffMin) / Math.log(preset.cutoffMax / preset.cutoffMin);
  const qRatio = clamp01((values.q - 0.5) / 3.5);
  const fmRatio = clamp01(values.fmIndex / preset.indexMax);
  const delayRatio = clamp01(values.delayFeedback / 0.64);

  return (
    <section id="sculpt" className="section sculpt-section" aria-labelledby="sculpt-title">
      <div className="container">
        <div className="section-head">
          <div className="section-head-main">
            <span className="module-pill module-pill--orange">
              <span className="module-pill-num">03</span>
              声音雕塑
            </span>
            <h2 id="sculpt-title">
              捏一个，
              <br />
              只属于你的声音。
            </h2>
          </div>
          <p className="section-lead">
            声音也可以像橡皮泥一样被捏出来。按住坐标垫并拖动：横向推开滤波器，纵向往声音里注入延迟与反馈。
            一个 FMSynth 信号流过 Filter 和
            FeedbackDelay，再进入主输出——每拉一下，参数都在实时变化。
          </p>
        </div>

        <div className="sculpt-console">
          <div className="sculpt-pad-col">
            <div
              ref={padRef}
              className={`sculpt-pad${held ? ' is-held' : ''}`}
              style={padStyle}
              role="application"
              tabIndex={0}
              aria-label="二维声音控制垫。按住空格或回车发声，松开收音；方向键移动坐标，按住 Shift 可加速移动。"
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              onLostPointerCapture={handlePointerUp}
              onKeyDown={handlePadKeyDown}
              onKeyUp={handlePadKeyUp}
              onBlur={() => {
                if (heldRef.current) endHold();
              }}
            >
              <div className="sculpt-pad-grid" aria-hidden="true" />
              <div className="sculpt-pad-top">
                <div className="sculpt-pad-tags">
                  <span>
                    X 明亮度 <b>{Math.round(point.x * 100)}%</b>
                  </span>
                  <span>
                    Y 空间感 <b>{Math.round(point.y * 100)}%</b>
                  </span>
                </div>
                <span className={`sculpt-pad-state${held ? ' is-live' : ''}`}>
                  {held ? '正在发声' : '按住这里'}
                </span>
              </div>

              <div className="sculpt-cross sculpt-cross--x" aria-hidden="true" />
              <div className="sculpt-cross sculpt-cross--y" aria-hidden="true" />
              <div className="sculpt-puck" aria-hidden="true">
                <span />
                <span />
                <span />
              </div>

              <span className="sculpt-axis sculpt-axis--x-left" aria-hidden="true">
                暗
              </span>
              <span className="sculpt-axis sculpt-axis--x-right" aria-hidden="true">
                亮
              </span>
              <span className="sculpt-axis sculpt-axis--y-top" aria-hidden="true">
                湿
              </span>
              <span className="sculpt-axis sculpt-axis--y-bottom" aria-hidden="true">
                干
              </span>

              <div className="sculpt-pad-hint" aria-hidden="true">
                {held ? '继续拖动，雕刻音色' : '按住并拖动'}
              </div>
            </div>

            <div className="sculpt-under-pad">
              <span>
                <kbd>空格</kbd> 按住发声
              </span>
              <span>
                <kbd>方向键</kbd> 微调坐标
              </span>
              <span>鼠标与触屏都可以拖动</span>
            </div>
          </div>

          <div className="sculpt-panel">
            <div className="sculpt-block">
              <div className="sculpt-block-head">
                <h3>选一个音色</h3>
                <span>点选时会试听 0.8 秒</span>
              </div>
              <div className="sculpt-presets" role="group" aria-label="FMSynth 音色预设">
                {SCULPT_PRESETS.map((item) => {
                  const active = item.id === preset.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      className={`sculpt-preset${active ? ' is-active' : ''}`}
                      aria-pressed={active}
                      onClick={() => selectPreset(item)}
                    >
                      <span
                        className="sculpt-preset-dot"
                        style={{ background: item.color }}
                        aria-hidden="true"
                      />
                      <span>{item.name}</span>
                    </button>
                  );
                })}
              </div>
              <p className="sculpt-tagline">
                {preset.tagline}。当前音高 <code>{preset.note}</code>，载波振荡器为{' '}
                <code>{preset.oscillator}</code>。
              </p>
            </div>

            <div className="sculpt-block">
              <div className="sculpt-block-head">
                <h3>信号链</h3>
                <span>{held ? '声音正在穿过四个节点' : '按下坐标垫，信号开始流动'}</span>
              </div>
              <div className={`sculpt-flow${held ? ' is-live' : ''}`}>
                <div className="sculpt-node sculpt-node--fm">
                  <strong>FMSynth</strong>
                  <small>调制指数 {values.fmIndex.toFixed(1)}</small>
                </div>
                <span className="sculpt-flow-line" aria-hidden="true">
                  <ChevronRightIcon />
                </span>
                <div className="sculpt-node sculpt-node--filter">
                  <strong>Filter</strong>
                  <small>{values.cutoff.toLocaleString('en-US')} Hz</small>
                </div>
                <span className="sculpt-flow-line" aria-hidden="true">
                  <ChevronRightIcon />
                </span>
                <div className="sculpt-node sculpt-node--delay">
                  <strong>FeedbackDelay</strong>
                  <small>反馈 {Math.round(values.delayFeedback * 100)}%</small>
                </div>
                <span className="sculpt-flow-line" aria-hidden="true">
                  <ChevronRightIcon />
                </span>
                <div className="sculpt-node sculpt-node--out">
                  <strong>主输出</strong>
                  <small>Limiter</small>
                </div>
              </div>
            </div>

            <div className="sculpt-block">
              <div className="sculpt-block-head">
                <h3>实时读数</h3>
                <span>拖动坐标垫时更新</span>
              </div>
              <dl className="sculpt-values">
                <div
                  style={
                    {
                      '--meter-ratio': clamp01(cutoffRatio).toFixed(3),
                      '--meter-color': '#ff5a36',
                    } as CSSProperties
                  }
                >
                  <dt>滤波截止</dt>
                  <dd>
                    {values.cutoff.toLocaleString('en-US')}
                    <small>Hz</small>
                  </dd>
                </div>
                <div
                  style={
                    {
                      '--meter-ratio': qRatio.toFixed(3),
                      '--meter-color': '#e04f2e',
                    } as CSSProperties
                  }
                >
                  <dt>共振 Q</dt>
                  <dd>{values.q.toFixed(1)}</dd>
                </div>
                <div
                  style={
                    {
                      '--meter-ratio': fmRatio.toFixed(3),
                      '--meter-color': '#1f3bff',
                    } as CSSProperties
                  }
                >
                  <dt>FM 调制</dt>
                  <dd>{values.fmIndex.toFixed(1)}</dd>
                </div>
                <div
                  style={
                    {
                      '--meter-ratio': delayRatio.toFixed(3),
                      '--meter-color': '#d99800',
                    } as CSSProperties
                  }
                >
                  <dt>延迟反馈</dt>
                  <dd>
                    {Math.round(values.delayFeedback * 100)}
                    <small>%</small>
                  </dd>
                </div>
              </dl>
            </div>

            <CodeBlock code={code} label="此刻的代码" compact />
          </div>
        </div>
      </div>
    </section>
  );
}
