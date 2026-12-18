const ITEMS = [
  { cn: '合成器', en: 'Synth' },
  { cn: '音序器', en: 'Sequence' },
  { cn: '采样器', en: 'Sampler' },
  { cn: '效果器', en: 'Effect' },
  { cn: '信号', en: 'Signal' },
  { cn: '时间引擎', en: 'Transport' },
];

export function Marquee() {
  return (
    <div className="marquee" aria-hidden="true">
      <div className="marquee-track">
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
    </div>
  );
}
