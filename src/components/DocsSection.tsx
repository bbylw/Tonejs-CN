import {
  useEffect,
  useState,
  type CSSProperties,
  type MouseEvent as ReactMouseEvent,
  type ReactNode,
} from 'react';
import { runDocDemo } from '../audio/docsDemos';
import { CodeBlock } from './CodeBlock';
import { AlertIcon, ArrowUpRightIcon, InfoIcon } from './icons';

const TOC = [
  { id: 'doc-install', num: '01', label: '安装' },
  { id: 'doc-hello', num: '02', label: 'Hello Tone' },
  { id: 'doc-synth', num: '03', label: 'Tone.Synth' },
  { id: 'doc-time', num: '04', label: '时间' },
  { id: 'doc-start', num: '05', label: '启动音频' },
  { id: 'doc-scheduling', num: '06', label: '调度' },
  { id: 'doc-instruments', num: '07', label: '乐器' },
  { id: 'doc-samples', num: '08', label: '采样' },
  { id: 'doc-effects', num: '09', label: '效果' },
  { id: 'doc-signals', num: '10', label: '信号' },
  { id: 'doc-context', num: '11', label: 'AudioContext' },
  { id: 'doc-performance', num: '12', label: '性能' },
  { id: 'doc-testing', num: '13', label: '测试与贡献' },
  { id: 'doc-references', num: '14', label: '参考与灵感' },
];

const CODE_INSTALL = `# npm
npm install tone      # 安装最新稳定版
npm install tone@next # 或使用 next 版本

# pnpm
pnpm add tone`;

const CODE_IMPORT = `import * as Tone from "tone";`;

const CODE_HELLO = `// 创建一个合成器，并连接到主输出（扬声器）
const synth = new Tone.Synth().toDestination();

// 弹奏中央 C，时值为一个八分音符
synth.triggerAttackRelease("C4", "8n");`;

const CODE_ATTACK_RELEASE = `const synth = new Tone.Synth().toDestination();
const now = Tone.now();
// 立即触发起音
synth.triggerAttack("C4", now);
// 等一秒后触发释音
synth.triggerRelease(now + 1);`;

const CODE_ATTACK_RELEASE_COMBINED = `const synth = new Tone.Synth().toDestination();
const now = Tone.now();
synth.triggerAttackRelease("C4", "8n", now);
synth.triggerAttackRelease("E4", "8n", now + 0.5);
synth.triggerAttackRelease("G4", "8n", now + 1);`;

const CODE_NOW = `setInterval(() => console.log(Tone.now()), 100);`;

const CODE_START = `// 给播放按钮绑定点击事件
document.querySelector("button")?.addEventListener("click", async () => {
  await Tone.start();
  console.log("音频已就绪");
});`;

const CODE_TRANSPORT = `// 创建两个单音合成器
const synthA = new Tone.FMSynth().toDestination();
const synthB = new Tone.AMSynth().toDestination();
// 每个四分音符播放一次
const loopA = new Tone.Loop((time) => {
  synthA.triggerAttackRelease("C2", "8n", time);
}, "4n").start(0);
// 另一个循环从 "8n" 处开始，在每拍的后半拍播放
const loopB = new Tone.Loop((time) => {
  synthB.triggerAttackRelease("C4", "8n", time);
}, "4n").start("8n");
// 所有循环都会在 Transport 启动后开始
Tone.getTransport().start();
// 在 10 秒内逐渐加速到 800 BPM
Tone.getTransport().bpm.rampTo(800, 10);`;

const CODE_POLY = `const synth = new Tone.PolySynth(Tone.Synth).toDestination();
const now = Tone.now();
synth.triggerAttack("D4", now);
synth.triggerAttack("F4", now + 0.5);
synth.triggerAttack("A4", now + 1);
synth.triggerAttack("C5", now + 1.5);
synth.triggerAttack("E5", now + 2);
synth.triggerRelease(["D4", "F4", "A4", "C5", "E5"], now + 4);`;

const CODE_PLAYER = `const player = new Tone.Player(
  "https://tonejs.github.io/audio/berklee/gong_1.mp3"
).toDestination();
await Tone.loaded();
player.start();`;

const CODE_SAMPLER = `const sampler = new Tone.Sampler({
  urls: {
    C4: "C4.mp3",
    "D#4": "Ds4.mp3",
    "F#4": "Fs4.mp3",
    A4: "A4.mp3",
  },
  release: 1,
  baseUrl: "https://tonejs.github.io/audio/salamander/",
}).toDestination();
await Tone.loaded();
sampler.triggerAttackRelease(["Eb4", "G4", "Bb4"], 4);`;

const CODE_DISTORTION = `const player = new Tone.Player({
  url: "https://tonejs.github.io/audio/berklee/gurgling_theremin_1.mp3",
  loop: true,
  autostart: true,
});
// 创建一个失真效果器
const distortion = new Tone.Distortion(0.4).toDestination();
// 把播放器连接到失真
player.connect(distortion);`;

const CODE_PARALLEL = `const player = new Tone.Player({
  url: "https://tonejs.github.io/audio/drum-samples/loops/ominous.mp3",
  autostart: true,
});
const filter = new Tone.Filter(400, "lowpass").toDestination();
const feedbackDelay = new Tone.FeedbackDelay(0.125, 0.5).toDestination();

// 把播放器并行连接到反馈延迟与滤波器
player.connect(filter);
player.connect(feedbackDelay);`;

const CODE_SIGNAL = `const osc = new Tone.Oscillator().toDestination();
// 从 "C4" 开始
osc.frequency.value = "C4";
// 在 2 秒内滑到 "C2"
osc.frequency.rampTo("C2", 2);
// 启动振荡器，2 秒后停止
osc.start().stop("+3");`;

function DocHeading({ id, num, title }: { id: string; num: string; title: string }) {
  return (
    <div className="doc-heading-row">
      <h3 id={id} className="doc-heading">
        <span className="doc-heading-num" aria-hidden="true">
          {num}
        </span>
        <span>{title}</span>
      </h3>
      <a className="doc-heading-hash" href={`#${id}`} aria-label={`链接到「${title}」`}>
        #
      </a>
    </div>
  );
}

function Callout({
  tone = 'note',
  title,
  children,
}: {
  tone?: 'note' | 'warn';
  title: string;
  children: ReactNode;
}) {
  return (
    <div className={`doc-callout doc-callout--${tone}`}>
      <strong className="doc-callout-title">
        {tone === 'warn' ? <AlertIcon /> : <InfoIcon />}
        <span>{title}</span>
      </strong>
      <div className="doc-callout-body">{children}</div>
    </div>
  );
}

export function DocsSection() {
  const [activeId, setActiveId] = useState('doc-install');

  useEffect(() => {
    const sections = Array.from(
      document.querySelectorAll<HTMLElement>('.doc-section[aria-labelledby]'),
    );
    if (sections.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          const id = entry.target.getAttribute('aria-labelledby');
          if (id) setActiveId(id);
        });
      },
      { rootMargin: '-16% 0px -72% 0px', threshold: 0 },
    );
    sections.forEach((section) => observer.observe(section));
    return () => observer.disconnect();
  }, []);

  const playHello = async () => {
    await runDocDemo('hello');
  };
  const playAttackRelease = async () => {
    await runDocDemo('attackRelease');
  };
  const playArp = async () => {
    await runDocDemo('arp');
  };
  const playTransport = async () => {
    await runDocDemo('transport');
  };
  const playPoly = async () => {
    await runDocDemo('poly');
  };
  const playSignal = async () => {
    await runDocDemo('signal');
  };

  const activeIndex = Math.max(
    0,
    TOC.findIndex((item) => item.id === activeId),
  );
  const tocProgress = TOC.length > 1 ? activeIndex / (TOC.length - 1) : 1;

  const handleTocClick = (event: ReactMouseEvent<HTMLAnchorElement>) => {
    const details = event.currentTarget.closest('details');
    if (!details?.open) return;
    const hash = event.currentTarget.getAttribute('href');
    if (!hash?.startsWith('#')) return;

    // 先收起目录，等布局稳定后再滚动，避免目标标题被折起的目录顶偏
    event.preventDefault();
    details.open = false;
    window.history.replaceState(null, '', hash);
    const target = document.getElementById(hash.slice(1));
    if (!target) return;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    requestAnimationFrame(() => {
      target.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'start' });
    });
  };

  const renderTocLinks = (className: string) =>
    TOC.map((item) => (
      <li key={item.id}>
        <a
          href={`#${item.id}`}
          className={`${className}${activeId === item.id ? ' is-active' : ''}`}
          onClick={handleTocClick}
          aria-current={activeId === item.id ? 'location' : undefined}
        >
          <span className="toc-num">{item.num}</span>
          <span>{item.label}</span>
        </a>
      </li>
    ));

  return (
    <section id="docs" className="section docs-section" aria-labelledby="docs-title">
      <div className="container">
        <div className="docs-header">
          <span className="module-pill module-pill--ink">
            <span className="module-pill-num">04</span>
            使用手册
          </span>
          <h2 id="docs-title">
            从第一行代码，
            <br />
            到完整编曲。
          </h2>
          <p>
            以下内容根据 Tone.js 官方 README
            翻译整理，代码示例保留原意、注释已翻译。你可以先在上面玩一圈，
            再回来查每一块积木的用法；标着「试听」的代码块可以直接在浏览器里响起来。
          </p>
        </div>

        <div className="docs-layout">
          <aside className="docs-sidebar">
            <nav className="docs-toc" aria-label="手册目录">
              <div className="docs-toc-head">
                <span className="docs-toc-title">目录</span>
                <span className="docs-toc-count">
                  {String(activeIndex + 1).padStart(2, '0')} / {TOC.length}
                </span>
              </div>
              <div
                className="docs-toc-progress"
                aria-hidden="true"
                style={{ '--toc-progress': tocProgress.toFixed(3) } as CSSProperties}
              >
                <span />
              </div>
              <ol>{renderTocLinks('docs-toc-link')}</ol>
            </nav>
            <div className="docs-resources">
              <span className="docs-resources-title">官方资源</span>
              <a href="https://tonejs.github.io/docs/" target="_blank" rel="noreferrer">
                <span>API 文档</span>
                <ArrowUpRightIcon />
              </a>
              <a href="https://tonejs.github.io/examples/" target="_blank" rel="noreferrer">
                <span>在线示例</span>
                <ArrowUpRightIcon />
              </a>
              <a href="https://github.com/Tonejs/Tone.js" target="_blank" rel="noreferrer">
                <span>GitHub 仓库</span>
                <ArrowUpRightIcon />
              </a>
              <a href="https://github.com/Tonejs/Tone.js/wiki" target="_blank" rel="noreferrer">
                <span>Tone.js Wiki</span>
                <ArrowUpRightIcon />
              </a>
            </div>
          </aside>

          <div className="docs-main">
            <details className="docs-mobile-toc">
              <summary>
                <span>手册目录</span>
                <span className="docs-mobile-toc-current">
                  {TOC.find((item) => item.id === activeId)?.label}
                </span>
              </summary>
              <ol>{renderTocLinks('docs-mobile-toc-link')}</ol>
            </details>

            <article className="docs-article">
              <section className="doc-section" aria-labelledby="doc-install">
                <DocHeading id="doc-install" num="01" title="安装" />
                <p>
                  Tone.js 是一个用来在浏览器里创建交互式音乐的 Web Audio
                  框架。它的架构同时照顾了音乐人和音频程序员： 高层有 DAW 式的全局
                  Transport、预置合成器与效果器；底层则提供高性能的积木，让你搭建自己的合成器、效果器和复杂控制信号。
                </p>
                <p>把 Tone.js 加入项目最直接的方式，是通过 npm 或 pnpm 安装：</p>
                <CodeBlock code={CODE_INSTALL} language="bash" label="安装依赖" />
                <p>
                  安装完成后，用 JavaScript 的 <code>import</code> 语法引入：
                </p>
                <CodeBlock code={CODE_IMPORT} label="引入 Tone.js" />
                <p>
                  也可以直接前往{' '}
                  <a href="https://tonejs.github.io/docs/" target="_blank" rel="noreferrer">
                    API 文档
                  </a>{' '}
                  和{' '}
                  <a href="https://tonejs.github.io/examples/" target="_blank" rel="noreferrer">
                    在线示例
                  </a>{' '}
                  继续探索。
                </p>
              </section>

              <section className="doc-section" aria-labelledby="doc-hello">
                <DocHeading id="doc-hello" num="02" title="Hello Tone" />
                <p>创建一个合成器，把它接到主输出（你的扬声器），然后弹一个中央 C。</p>
                <CodeBlock
                  code={CODE_HELLO}
                  label="hello-tone.js"
                  onRun={playHello}
                  runLabel="试听"
                />
                <p className="doc-footnote">
                  记得先启动音频（见下一节「启动音频」）。点击代码块右上角的「试听」，可以直接听到这个中央
                  C。
                </p>
              </section>

              <section className="doc-section" aria-labelledby="doc-synth">
                <DocHeading id="doc-synth" num="03" title="Tone.Synth" />
                <p>
                  <code>Tone.Synth</code> 是最基础的合成器：一个振荡器，加一个 ADSR 包络。
                </p>
                <h4>triggerAttack / triggerRelease</h4>
                <p>
                  <code>triggerAttack</code> 开始一个音符（音量开始上升）；
                  <code>triggerRelease</code> 让音量回到 0，也就是“松开琴键”（note off）。
                </p>
                <CodeBlock
                  code={CODE_ATTACK_RELEASE}
                  label="attack-and-release.js"
                  onRun={playAttackRelease}
                  runLabel="试听"
                />
                <h4>triggerAttackRelease</h4>
                <p>
                  <code>triggerAttackRelease</code> 是 <code>triggerAttack</code> 与{' '}
                  <code>triggerRelease</code> 的组合。
                </p>
                <ul className="doc-list">
                  <li>
                    第一个参数是音符，可以是赫兹为单位的频率（如 <code>440</code>），也可以是“音名 +
                    八度”的写法（如 <code>"D#2"</code>）。
                  </li>
                  <li>
                    第二个参数是音符保持的时长，可以是秒数，也可以是相对速度的值，例如{' '}
                    <code>"8n"</code>。
                  </li>
                  <li>
                    第三个参数可选，表示这个音符在 AudioContext
                    时间轴上的播放时刻，可以用它来提前安排未来的事件。
                  </li>
                </ul>
                <CodeBlock
                  code={CODE_ATTACK_RELEASE_COMBINED}
                  label="trigger-attack-release.js"
                  onRun={playArp}
                  runLabel="试听"
                />
                <p className="doc-footnote">
                  点击「试听」，会依次听到 C4、E4、G4，每个音相隔半秒。
                </p>
              </section>

              <section className="doc-section" aria-labelledby="doc-time">
                <DocHeading id="doc-time" num="04" title="时间" />
                <p>
                  Web Audio 拥有先进的、采样级精准的调度能力。AudioContext 时间是 Web Audio API
                  用来安排事件的时间轴：页面加载时从 0 开始，以秒为单位向上递增。
                </p>
                <p>
                  <code>Tone.now()</code> 返回 AudioContext 的当前时间。
                </p>
                <CodeBlock code={CODE_NOW} label="now.js" />
                <p>
                  Tone.js 对 AudioContext
                  时间做了抽象。你不必把所有值都写成秒数：任何接受时间参数的方法，
                  都可以接收数字或字符串。例如 <code>"4n"</code> 是四分音符，<code>"8t"</code>{' '}
                  是八分音符三连音，<code>"1m"</code> 是一小节。
                </p>
                <div className="doc-table-wrap">
                  <table className="doc-table">
                    <caption className="visually-hidden">常见时间编码及其含义</caption>
                    <thead>
                      <tr>
                        <th scope="col">写法</th>
                        <th scope="col">含义</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr>
                        <td>
                          <code>"4n"</code>
                        </td>
                        <td>四分音符</td>
                      </tr>
                      <tr>
                        <td>
                          <code>"8n"</code>
                        </td>
                        <td>八分音符</td>
                      </tr>
                      <tr>
                        <td>
                          <code>"8t"</code>
                        </td>
                        <td>八分音符三连音</td>
                      </tr>
                      <tr>
                        <td>
                          <code>"16n"</code>
                        </td>
                        <td>十六分音符</td>
                      </tr>
                      <tr>
                        <td>
                          <code>"1m"</code>
                        </td>
                        <td>一小节</td>
                      </tr>
                      <tr>
                        <td>
                          <code>0.5</code>
                        </td>
                        <td>0.5 秒</td>
                      </tr>
                      <tr>
                        <td>
                          <code>"+0.5"</code>
                        </td>
                        <td>当前时间之后 0.5 秒</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
                <p>
                  更完整的时间编码说明可以查看{' '}
                  <a
                    href="https://github.com/Tonejs/Tone.js/wiki/Time"
                    target="_blank"
                    rel="noreferrer"
                  >
                    Time Wiki
                  </a>
                  。
                </p>
              </section>

              <section className="doc-section" aria-labelledby="doc-start">
                <DocHeading id="doc-start" num="05" title="启动音频" />
                <Callout tone="warn" title="重要：先响应用户操作">
                  <p>
                    浏览器在你点击页面之前不会播放<em>任何</em>音频。只有在由用户操作（例如{' '}
                    <code>click</code> 或 <code>keydown</code>）触发的事件监听器里调用{' '}
                    <code>Tone.start()</code> 之后，才运行你的 Tone.js 代码。
                  </p>
                </Callout>
                <p>
                  <code>Tone.start()</code> 返回一个 Promise，只有在这个 Promise
                  完成之后，音频才真正就绪。 在 AudioContext
                  进入运行状态之前调度或播放音频，结果只会是静默或者错误的调度。
                </p>
                <CodeBlock code={CODE_START} label="start-audio.js" />
              </section>

              <section className="doc-section" aria-labelledby="doc-scheduling">
                <DocHeading id="doc-scheduling" num="06" title="调度" />
                <h4>Transport</h4>
                <p>
                  <code>Tone.getTransport()</code> 返回主时间管家。与 AudioContext
                  时钟不同，它可以被启动、停止、循环，
                  并且在运行过程中随时调整——可以把它想成数字音频工作站（DAW）里的编曲视图。
                </p>
                <p>
                  多个事件和片段可以沿着 Transport 排列并保持同步。<code>Tone.Loop</code>{' '}
                  是创建循环回调最简单的方式，可以安排它何时开始、何时停止。
                </p>
                <CodeBlock
                  code={CODE_TRANSPORT}
                  label="transport-and-loops.js"
                  onRun={playTransport}
                  runLabel="试听"
                />
                <Callout tone="note" title="把 time 交给采样时钟">
                  <p>
                    JavaScript
                    回调并不是精确计时的。事件真正的时间（采样级精准）会作为参数传进回调函数——
                    请始终使用这个 <code>time</code> 值来安排发声。
                  </p>
                </Callout>
                <p>
                  页面上的「节奏引擎」正是用 Transport 和十六分音符循环搭起来的，你可以边听边改。
                </p>
              </section>

              <section className="doc-section" aria-labelledby="doc-instruments">
                <DocHeading id="doc-instruments" num="07" title="乐器" />
                <p>
                  Tone.js 提供了许多合成器，包括 <code>Tone.FMSynth</code>、
                  <code>Tone.AMSynth</code> 和 <code>Tone.NoiseSynth</code> 等。
                </p>
                <p>这些乐器全部是单音的（monophonic），一次只能演奏一个音符。</p>
                <p>
                  要创建复音合成器，可以使用 <code>Tone.PolySynth</code>
                  ：把任意单音合成器作为第一个参数传进去，
                  它会自动处理声部分配，让你一次传入多个音符。API 与单音合成器类似，只是{' '}
                  <code>triggerRelease</code> 必须传入一个音符或音符数组。
                </p>
                <CodeBlock
                  code={CODE_POLY}
                  label="poly-synth.js"
                  onRun={playPoly}
                  runLabel="试听"
                />
                <div className="doc-chips" aria-label="Tone.js 常见乐器">
                  {[
                    'Synth',
                    'FMSynth',
                    'AMSynth',
                    'MonoSynth',
                    'PolySynth',
                    'NoiseSynth',
                    'MembraneSynth',
                    'MetalSynth',
                    'PluckSynth',
                    'Sampler',
                  ].map((name) => (
                    <code key={name}>Tone.{name}</code>
                  ))}
                </div>
                <p>
                  「琴键」模块里的前三个音色，分别是 <code>PolySynth</code> 搭配 <code>Synth</code>
                  、<code>FMSynth</code> 和锯齿波包络。
                </p>
              </section>

              <section className="doc-section" aria-labelledby="doc-samples">
                <DocHeading id="doc-samples" num="08" title="采样" />
                <p>
                  声音的生成并不局限于合成音色。你也可以加载一段采样，并用多种方式回放它。
                  <code>Tone.Player</code> 就是加载和播放音频文件的一种方式。
                </p>
                <CodeBlock code={CODE_PLAYER} label="player.js" />
                <p>
                  <code>Tone.loaded()</code> 返回一个
                  Promise，等所有音频文件加载完成后才会完成。它是一个方便的快捷方式，
                  不必逐个等待每个音频缓冲区的 <code>onload</code> 事件。
                </p>
                <h4>Tone.Sampler</h4>
                <p>
                  多个采样也可以组合成一个乐器。只要音频文件按音符组织好，<code>Tone.Sampler</code>{' '}
                  就会通过变调补上采样之间的空隙。举例来说，如果你只采样了钢琴上每三个音一个的音，
                  它也能把这些采样变成一架完整的钢琴。
                </p>
                <p>
                  与其他合成器不同，<code>Tone.Sampler</code> 本身就是复音的，不需要再放进{' '}
                  <code>Tone.PolySynth</code>。
                </p>
                <CodeBlock code={CODE_SAMPLER} label="sampler.js" />
                <p>
                  「琴键」模块里的「毛毡电钢」用的就是 <code>Tone.Sampler</code>
                  ，只加载本地五个采样来铺满整个键盘。
                </p>
              </section>

              <section className="doc-section" aria-labelledby="doc-effects">
                <DocHeading id="doc-effects" num="09" title="效果" />
                <p>
                  在上面的例子里，声音源总是直接连到
                  Destination（主输出）。但合成器的输出也可以先经过一个
                  （或多个）效果器，再到扬声器。
                </p>
                <CodeBlock code={CODE_DISTORTION} label="distortion.js" />
                <p>连接方式非常灵活，既可以串联，也可以并联。</p>
                <CodeBlock code={CODE_PARALLEL} label="parallel-effects.js" />
                <p>
                  多个节点可以连接到同一个输入，从而让不同声源共享同一个效果器。
                  <code>Tone.Gain</code> 是搭建复杂路由时非常有用的工具节点。
                </p>
                <p>
                  「声音雕塑」模块里的 <code>FMSynth → Filter → FeedbackDelay → 主输出</code>
                  ，就是一条实时可调的串联效果链。
                </p>
              </section>

              <section className="doc-section" aria-labelledby="doc-signals">
                <DocHeading id="doc-signals" num="10" title="信号" />
                <p>
                  与底层的 Web Audio API 一样，Tone.js
                  几乎为所有参数都提供了音频速率的信号控制。这是一项强大的能力，
                  让参数可以实现采样级精准的同步与调度。
                </p>
                <p>
                  <code>Signal</code> 属性内置了一些创建自动化曲线的方法。
                </p>
                <p>
                  例如，<code>Oscillator</code> 上的 <code>frequency</code> 参数就是一个 Signal，
                  你可以让它在两个频率之间平滑地滑音。
                </p>
                <CodeBlock
                  code={CODE_SIGNAL}
                  label="signal-ramp.js"
                  onRun={playSignal}
                  runLabel="试听"
                />
                <p>
                  拖动「声音雕塑」的坐标垫时，<code>filter.frequency.rampTo(...)</code> 与{' '}
                  <code>delay.feedback.rampTo(...)</code> 正在后台连续改写参数。
                </p>
              </section>

              <section className="doc-section" aria-labelledby="doc-context">
                <DocHeading id="doc-context" num="11" title="AudioContext" />
                <p>
                  Tone.js 加载时会创建一个 AudioContext，并使用{' '}
                  <a
                    href="https://github.com/chrisguttandin/standardized-audio-context"
                    target="_blank"
                    rel="noreferrer"
                  >
                    standardized-audio-context
                  </a>{' '}
                  对它做兼容层，以获得最大的浏览器兼容性。
                </p>
                <p>
                  可以通过 <code>Tone.getContext()</code> 访问这个 AudioContext；也可以使用{' '}
                  <code>Tone.setContext(audioContext)</code> 换成你自己的 AudioContext。
                </p>
              </section>

              <section className="doc-section" aria-labelledby="doc-performance">
                <DocHeading id="doc-performance" num="12" title="性能" />
                <p>
                  Tone.js 在信号处理中大量使用原生 Web Audio 节点，例如 <code>GainNode</code> 和{' '}
                  <code>WaveShaperNode</code>，这让它能在桌面端和移动端浏览器上都保持良好的性能。
                </p>
                <p>
                  <a
                    href="https://github.com/Tonejs/Tone.js/wiki/Performance"
                    target="_blank"
                    rel="noreferrer"
                  >
                    这篇 Performance Wiki
                  </a>{' '}
                  提供了一些与性能和最佳实践相关的建议。
                </p>
              </section>

              <section className="doc-section" aria-labelledby="doc-testing">
                <DocHeading id="doc-testing" num="13" title="测试与贡献" />
                <h4>测试</h4>
                <p>
                  Tone.js 使用{' '}
                  <a href="https://mochajs.org/" target="_blank" rel="noreferrer">
                    mocha
                  </a>{' '}
                  和{' '}
                  <a href="https://www.chaijs.com/" target="_blank" rel="noreferrer">
                    chai
                  </a>{' '}
                  运行了一套覆盖面很广的测试，覆盖率接近 100%。在 <code>dev</code>{' '}
                  分支上通过测试的构建， 会以 <code>tone@next</code> 发布到 npm。
                </p>
                <h4>贡献</h4>
                <p>
                  参与贡献的方式有很多。如果你有兴趣，可以查看{' '}
                  <a
                    href="https://github.com/Tonejs/Tone.js/wiki/Contributing"
                    target="_blank"
                    rel="noreferrer"
                  >
                    Contributing Wiki
                  </a>
                  。
                </p>
              </section>

              <section className="doc-section" aria-labelledby="doc-references">
                <DocHeading id="doc-references" num="14" title="参考与灵感" />
                <ul className="doc-link-list">
                  <li>
                    <a href="https://github.com/cwilso" target="_blank" rel="noreferrer">
                      Chris Wilson 的众多仓库
                    </a>
                  </li>
                  <li>
                    <a href="https://github.com/mohayonao" target="_blank" rel="noreferrer">
                      Mohayonao 的众多仓库
                    </a>
                  </li>
                  <li>
                    <a
                      href="https://webaudio.github.io/web-audio-api/"
                      target="_blank"
                      rel="noreferrer"
                    >
                      Web Audio API 规范
                    </a>
                  </li>
                  <li>
                    <a
                      href="https://www.soundonsound.com/sos/may99/articles/synthsec.htm"
                      target="_blank"
                      rel="noreferrer"
                    >
                      Sound on Sound：Synth Secrets 系列
                    </a>
                  </li>
                  <li>
                    <a href="http://msp.ucsd.edu/techniques.htm" target="_blank" rel="noreferrer">
                      Miller Puckette：电子音乐理论与技巧
                    </a>
                  </li>
                  <li>
                    <a
                      href="https://github.com/chrisguttandin/standardized-audio-context"
                      target="_blank"
                      rel="noreferrer"
                    >
                      standardized-audio-context
                    </a>
                  </li>
                </ul>
              </section>
            </article>
          </div>
        </div>
      </div>
    </section>
  );
}
