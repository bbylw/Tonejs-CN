import { useEffect, useRef, useState } from 'react';
import { engine } from '../audio/engine';
import { playOverture } from '../audio/motifs';
import { useEngine } from '../hooks/useEngine';
import { copyText } from '../lib/clipboard';
import { ArrowDownIcon, CheckIcon, CopyIcon, PlayIcon, ReplayIcon, WaveMark } from './icons';
import { Scope } from './Scope';

const FOOTER_LINKS = [
  { href: 'https://tonejs.github.io/docs/', label: '官方 API' },
  { href: 'https://tonejs.github.io/examples/', label: '在线示例' },
  { href: 'https://github.com/Tonejs/Tone.js', label: 'GitHub' },
  { href: 'https://github.com/Tonejs/Tone.js/wiki', label: 'Wiki' },
];

export function Footer() {
  const snapshot = useEngine();
  const [copied, setCopied] = useState<'idle' | 'copied' | 'failed'>('idle');
  const timerRef = useRef<number | null>(null);
  const [starting, setStarting] = useState(false);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, []);

  const handleStart = async () => {
    if (starting) return;
    setStarting(true);
    const okay = await engine.start();
    if (okay) playOverture();
    setStarting(false);
  };

  const handleCopy = async () => {
    const okay = await copyText('pnpm add tone');
    setCopied(okay ? 'copied' : 'failed');
    if (timerRef.current) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => setCopied('idle'), 1800);
  };

  const running = snapshot.status === 'running';
  const buttonLabel = starting
    ? '正在唤醒声音…'
    : running
      ? '再听一次开场曲'
      : snapshot.status === 'muted'
        ? '恢复并重播开场曲'
        : '启动声音引擎';

  return (
    <footer className="site-footer">
      <div className="container">
        <div className="footer-cta">
          <div className="footer-cta-copy">
            <h2>
              声音已经就绪。
              <br />
              轮到你发声了。
            </h2>
            <p>
              打开编辑器，安装 Tone.js，把刚才听到的琴声、鼓点和回声写进自己的项目里。 从一行{' '}
              <code>synth.triggerAttackRelease("C4", "8n")</code>{' '}
              <span className="nowrap">开始就很好。</span>
            </p>

            <div className="footer-actions">
              <button
                type="button"
                className="btn btn-primary footer-start"
                onClick={handleStart}
                disabled={starting}
              >
                {running || snapshot.status === 'muted' ? <ReplayIcon /> : <PlayIcon />}
                <span>{buttonLabel}</span>
              </button>
              <div className="footer-install">
                <code>
                  <span aria-hidden="true">$</span> pnpm add tone
                </code>
                <button
                  type="button"
                  className={copied === 'copied' ? 'is-copied' : undefined}
                  onClick={handleCopy}
                >
                  {copied === 'copied' ? <CheckIcon /> : <CopyIcon />}
                  {copied === 'copied' ? (
                    '已复制'
                  ) : copied === 'failed' ? (
                    '复制失败'
                  ) : (
                    <>
                      复制<span className="visually-hidden">安装命令</span>
                    </>
                  )}
                </button>
              </div>
            </div>
            <p className="footer-note">
              也可以在终端里运行 npm install tone，或使用 tone@next 体验最新版本。
            </p>
          </div>

          <div className="footer-deck" aria-hidden="true">
            <span className="deck-bolt deck-bolt--tl" />
            <span className="deck-bolt deck-bolt--tr" />
            <span className="deck-bolt deck-bolt--bl" />
            <span className="deck-bolt deck-bolt--br" />
            <div className="footer-deck-head">
              <span>
                <span className={`led${running ? ' is-on' : ''}`} />
                主输出 · 常驻待命
              </span>
              <span>tone.js</span>
            </div>
            <div className="footer-screen">
              <Scope className="footer-screen-canvas" color="#FFE4A0" grid area lineWidth={2.4} />
            </div>
            <div className="footer-deck-foot">
              <span>合成器</span>
              <span>音序器</span>
              <span>采样器</span>
              <span>效果器</span>
              <span>信号</span>
            </div>
          </div>
        </div>

        <div className="footer-bottom">
          <a className="footer-brand" href="#top" aria-label="Tone.js，回到页面顶部">
            <WaveMark className="footer-mark" />
            <span>Tone.js</span>
          </a>
          <nav className="footer-links" aria-label="相关链接">
            {FOOTER_LINKS.map((link) => (
              <a key={link.href} href={link.href} target="_blank" rel="noreferrer">
                {link.label}
              </a>
            ))}
            <a href="#top" className="footer-top">
              回到顶部
              <ArrowDownIcon className="footer-top-icon" />
            </a>
          </nav>
        </div>
        <p className="footer-disclaimer">
          本站内容依据 Tone.js 官方 README 翻译整理。Tone.js 由 Yotam Mann 与社区贡献者共同打造。
          页面使用 vite-plus、Tone.js 与 pnpm 构建。
        </p>
      </div>
    </footer>
  );
}
