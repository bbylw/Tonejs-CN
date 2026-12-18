import { useState } from 'react';
import { engine } from '../audio/engine';
import { playOverture } from '../audio/motifs';
import { useEngine } from '../hooks/useEngine';
import { PlayIcon, ReplayIcon } from './icons';
import { Scope } from './Scope';

const STATUS_LABEL = {
  idle: '待唤醒',
  running: '实时响应中',
  muted: '已静音',
  error: '启动失败',
} as const;

const CONTEXT_LABEL = {
  idle: '待唤醒',
  running: '运行中',
  muted: '已静音',
  error: '不可用',
} as const;

function formatSampleRate(rate: number): string {
  if (!rate) return '—';
  return rate % 1000 === 0 ? `${rate / 1000} kHz` : `${(rate / 1000).toFixed(1)} kHz`;
}

export function Hero() {
  const snapshot = useEngine();
  const { status } = snapshot;
  const [starting, setStarting] = useState(false);
  const [scopeMode, setScopeMode] = useState<'waveform' | 'fft'>('waveform');

  const handleStart = async () => {
    if (starting) return;
    setStarting(true);
    const okay = await engine.start();
    if (okay) playOverture();
    setStarting(false);
  };

  let startLabel = '启动声音引擎';
  if (starting) startLabel = '正在唤醒声音…';
  else if (status === 'running') startLabel = '重播开场曲';
  else if (status === 'muted') startLabel = '恢复并重播开场曲';

  let hint = '浏览器默认保持安静，一次点击即可开始。';
  if (status === 'error')
    hint = `启动失败：${snapshot.error ?? '请检查浏览器音频权限'}，再点一次试试。`;
  else if (status === 'running') hint = '音频引擎已就绪，主输出正在监听。';
  else if (status === 'muted') hint = '声音已静音，点一下按钮就能恢复。';

  return (
    <section id="top" className="hero" aria-labelledby="hero-title">
      <div className="container hero-grid">
        <div className="hero-copy">
          <div className="hero-badge-row">
            <span className="hero-badge">
              <span className="badge-dot" aria-hidden="true" />
              Web Audio 框架 · 交互式音乐
            </span>
            <span className="hero-version">Tone.js v15</span>
          </div>

          <h1 id="hero-title" className="hero-title" tabIndex={-1}>
            <span className="hero-line">
              <span>把浏览器</span>
            </span>
            <span className="hero-line">
              <span>变成一台</span>
            </span>
            <span className="hero-line">
              <span className="hero-highlight">乐器</span>
              <span>。</span>
            </span>
          </h1>

          <p className="hero-lead">
            Tone.js 是面向交互式音乐的 Web Audio 框架。合成器、采样器、效果链与时间引擎，都能用几行
            JavaScript 写出来——而且，现在就能在浏览器里听见。
          </p>

          <div className="hero-cta-row">
            <button
              type="button"
              className="btn btn-primary hero-start"
              onClick={handleStart}
              disabled={starting}
            >
              {status === 'running' || status === 'muted' ? <ReplayIcon /> : <PlayIcon />}
              <span>{startLabel}</span>
            </button>
            <a className="btn btn-ghost" href="#docs">
              翻阅手册
            </a>
          </div>

          <p
            className={`hero-hint${status === 'error' ? ' is-error' : ''}`}
            role={status === 'error' ? 'alert' : undefined}
            aria-live={status === 'error' ? undefined : 'polite'}
          >
            {hint}
          </p>
        </div>

        <div className="hero-visual">
          <div className="scope-deck">
            <span className="deck-bolt deck-bolt--tl" aria-hidden="true" />
            <span className="deck-bolt deck-bolt--tr" aria-hidden="true" />
            <span className="deck-bolt deck-bolt--bl" aria-hidden="true" />
            <span className="deck-bolt deck-bolt--br" aria-hidden="true" />
            <div className="scope-head">
              <span className="scope-head-title">
                <span className={`led${status === 'running' ? ' is-on' : ''}`} aria-hidden="true" />
                主输出
                <span className="scope-head-en">Master Out</span>
              </span>
              <span className="scope-rate">{formatSampleRate(snapshot.sampleRate)}</span>
            </div>

            <div className="scope-screen">
              <Scope
                className="scope-canvas"
                color="#FFE4A0"
                grid
                area
                lineWidth={2.6}
                mode={scopeMode}
              />
              <div className="scope-overlay">
                <div className="scope-mode-toggle" role="group" aria-label="示波器显示模式">
                  <button
                    type="button"
                    className={`scope-mode-btn${scopeMode === 'waveform' ? ' is-active' : ''}`}
                    aria-pressed={scopeMode === 'waveform'}
                    onClick={() => setScopeMode('waveform')}
                  >
                    波形
                  </button>
                  <button
                    type="button"
                    className={`scope-mode-btn${scopeMode === 'fft' ? ' is-active' : ''}`}
                    aria-pressed={scopeMode === 'fft'}
                    onClick={() => setScopeMode('fft')}
                  >
                    频谱
                  </button>
                </div>
                <span className={`scope-state scope-state--${status}`}>{STATUS_LABEL[status]}</span>
              </div>
            </div>

            <div className="scope-readouts">
              <div className="scope-readout">
                <span className="readout-label">AudioContext</span>
                <span className="readout-value">{CONTEXT_LABEL[status]}</span>
              </div>
              <div className="scope-readout">
                <span className="readout-label">采样率</span>
                <span className="readout-value">{formatSampleRate(snapshot.sampleRate)}</span>
              </div>
              <div className="scope-readout">
                <span className="readout-label">信号路径</span>
                <span className="readout-value">Limiter → 扬声器</span>
              </div>
            </div>
          </div>

          <div className="hero-sticker" aria-hidden="true">
            <span>先点一下</span>
            <span>声音就来了</span>
          </div>
        </div>
      </div>
    </section>
  );
}
