import type * as ToneType from 'tone';
import { getLoadedTone, loadTone, type ToneModule } from './toneLoader';

export type EngineStatus = 'idle' | 'running' | 'muted' | 'error';

export interface EngineSnapshot {
  status: EngineStatus;
  sampleRate: number;
  contextState: string;
  error: string | null;
}

const MASTER_LEVEL = 0.82;

/**
 * 全站唯一的音频引擎入口。
 * 所有乐器与效果器都汇入同一个 master，再经过限制器、波形/频谱 Analyser 与扬声器。
 */
class AudioEngine {
  private masterGain: ToneType.Gain | null = null;
  private analyser: ToneType.Analyser | null = null;
  private fftAnalyser: ToneType.Analyser | null = null;
  private contextListenerBound = false;
  private status: EngineStatus = 'idle';
  private errorMessage: string | null = null;
  private listeners = new Set<() => void>();
  private startPromise: Promise<boolean> | null = null;
  private snapshot: EngineSnapshot = {
    status: 'idle',
    sampleRate: 0,
    contextState: 'suspended',
    error: null,
  };

  private ensureGraph(Tone: ToneModule): void {
    if (this.masterGain) return;
    const master = new Tone.Gain(MASTER_LEVEL);
    const limiter = new Tone.Limiter(-1.5);
    const analyser = new Tone.Analyser({
      type: 'waveform',
      size: 512,
      smoothing: 0.25,
      channels: 1,
    });
    const fftAnalyser = new Tone.Analyser({
      type: 'fft',
      size: 64,
      smoothing: 0.78,
    });
    master.connect(limiter);
    limiter.toDestination();
    limiter.connect(analyser);
    limiter.connect(fftAnalyser);
    this.masterGain = master;
    this.analyser = analyser;
    this.fftAnalyser = fftAnalyser;
  }

  private bindContextStateListener(Tone: ToneModule): void {
    if (this.contextListenerBound) return;
    try {
      const context = Tone.getContext();
      const rawContext = context.rawContext as AudioContext | undefined;
      if (!rawContext || typeof rawContext.addEventListener !== 'function') return;
      rawContext.addEventListener('statechange', () => {
        const nextState = context.state as string;
        if (
          (nextState === 'suspended' || nextState === 'interrupted') &&
          this.status === 'running'
        ) {
          this.publish('idle', null);
        }
      });
      this.contextListenerBound = true;
    } catch {
      // 忽略旧环境不支持 statechange 监听的情况
    }
  }

  /** 所有模块统一的输入节点 */
  get input(): ToneType.Gain {
    const Tone = getLoadedTone();
    if (!Tone) {
      throw new Error('AudioEngine 尚未启动');
    }
    this.ensureGraph(Tone);
    return this.masterGain!;
  }

  /** 必须从用户手势中调用，按需加载 Tone.js 并唤醒浏览器 AudioContext */
  async start(): Promise<boolean> {
    if (this.status === 'running') return true;
    if (this.startPromise) return this.startPromise;

    this.startPromise = (async () => {
      try {
        const Tone = await loadTone();
        if (!Tone.supported) {
          throw new Error('当前浏览器不支持 Web Audio API');
        }
        this.ensureGraph(Tone);
        await Tone.start();
        const context = Tone.getContext();
        if (context.state !== 'running') {
          throw new Error('浏览器还没有允许音频启动，请再点一次播放按钮');
        }
        this.bindContextStateListener(Tone);
        this.masterGain!.gain.cancelScheduledValues(Tone.now());
        this.masterGain!.gain.rampTo(MASTER_LEVEL, 0.05);
        this.publish('running', null);
        return true;
      } catch (error) {
        const message = error instanceof Error ? error.message : '音频引擎启动失败';
        this.publish('error', message);
        return false;
      } finally {
        this.startPromise = null;
      }
    })();

    return this.startPromise;
  }

  mute(): void {
    if (this.status !== 'running' || !this.masterGain) return;
    const now = getLoadedTone()?.now() ?? 0;
    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.rampTo(0, 0.04);
    this.publish('muted', null);
  }

  /** 实时波形，未启动或静音时返回 null */
  getWaveform(): Float32Array | null {
    if (this.status !== 'running' || !this.analyser) return null;
    const data = this.analyser.getValue();
    if (Array.isArray(data)) return data[0] ?? null;
    return data;
  }

  /** 实时频谱（dB），未启动或静音时返回 null */
  getSpectrum(): Float32Array | null {
    if (this.status !== 'running' || !this.fftAnalyser) return null;
    const data = this.fftAnalyser.getValue();
    if (Array.isArray(data)) return data[0] ?? null;
    return data;
  }

  private publish(status: EngineStatus, error: string | null): void {
    let sampleRate = this.snapshot.sampleRate;
    let contextState = this.snapshot.contextState;
    const Tone = getLoadedTone();
    if (Tone) {
      try {
        const context = Tone.getContext();
        sampleRate = context.sampleRate;
        contextState = context.state;
      } catch {
        // AudioContext 不可用时保持上一次读数
      }
    }
    this.status = status;
    this.errorMessage = error;
    this.snapshot = {
      status,
      sampleRate,
      contextState,
      error: this.errorMessage,
    };
    this.listeners.forEach((listener) => listener());
  }

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  getSnapshot = (): EngineSnapshot => this.snapshot;
}

export const engine = new AudioEngine();
