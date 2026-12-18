import { useState } from 'react';
import { PauseIcon, PlayIcon } from './icons';

const ITEMS = [
  { cn: '合成器', en: 'Synth' },
  { cn: '音序器', en: 'Sequence' },
  { cn: '采样器', en: 'Sampler' },
  { cn: '效果器', en: 'Effect' },
  { cn: '信号', en: 'Signal' },
  { cn: '时间引擎', en: 'Transport' },
];

export function Marquee() {
  const [paused, setPaused] = useState(false);

  return (
    <div className={`marquee${paused ? ' marquee--paused' : ''}`}>
      <div className="marquee-track" aria-hidden="true">
        {[0, 1].map((group) => (
          <div className="marquee-group" key={group}>
            {ITEMS.map((item) => (
              <span className="marquee-item" key={`${group}-${item.en}`}>
                <span className="marquee-cn">{item.cn}</span>
                <span className="marquee-en">{item.en}</span>
                <span className="marquee-star">✦</span>
              </span>
            ))}
          </div>
        ))}
      </div>
      <button
        type="button"
        className="marquee-toggle"
        onClick={() => setPaused((current) => !current)}
        aria-label={paused ? '继续滚动字幕' : '暂停滚动字幕'}
      >
        {paused ? <PlayIcon /> : <PauseIcon />}
      </button>
    </div>
  );
}
