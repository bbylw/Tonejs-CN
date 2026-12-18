import * as Tone from 'tone';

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
 * 所有乐器与效果器都汇入同一个 master，再经过限制器、Analyser 与扬声器。
 */
class AudioEngine {
  private masterGain: Tone.Gain | null = null;
  private analyser: Tone.Analyser | null = null;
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

  constructor() {
    this.publish('idle', null);
  }

  private ensureGraph(): void {
    if (this.masterGain) return;
    const master = new Tone.Gain(MASTER_LEVEL);
    const limiter = new Tone.Limiter(-1.5);
    const analyser = new Tone.Analyser({
      type: 'waveform',
      size: 512,
      smoothing: 0.25,
      channels: 1,
    });
    master.connect(limiter);
    limiter.toDestination();
    limiter.connect(analyser);
    this.masterGain = master;
    this.analyser = analyser;
  }

  /** 所有模块统一的输入节点 */
  get input(): Tone.Gain {
    this.ensureGraph();
    return this.masterGain!;
  }

  /** 必须从用户手势中调用，用来唤醒浏览器的 AudioContext */
  async start(): Promise<boolean> {
    if (this.status === 'running') return true;
    if (this.startPromise) return this.startPromise;

    this.startPromise = (async () => {
      try {
        if (!Tone.supported) {
          throw new Error('当前浏览器不支持 Web Audio API');
        }
        this.ensureGraph();
        await Tone.start();
        const context = Tone.getContext();
        if (context.state !== 'running') {
          throw new Error('浏览器还没有允许音频启动，请再点一次播放按钮');
        }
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
    this.masterGain.gain.cancelScheduledValues(Tone.now());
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

  private publish(status: EngineStatus, error: string | null): void {
    let sampleRate = this.snapshot.sampleRate;
    let contextState = this.snapshot.contextState;
    try {
      const context = Tone.getContext();
      sampleRate = context.sampleRate;
      contextState = context.state;
    } catch {
      // AudioContext 不可用时保持上一次读数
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
