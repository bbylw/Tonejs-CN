# Tone.js

[![codecov](https://codecov.io/gh/Tonejs/Tone.js/branch/dev/graph/badge.svg)](https://codecov.io/gh/Tonejs/Tone.js)

Tone.js 是一个用于在浏览器中创建交互式音乐的 Web Audio 框架。Tone.js 的架构同时面向音乐人和开发基于 Web 的音频应用的音频程序员，力求让两者都能轻松上手。在高层，Tone 提供了常见的 DAW（数字音频工作站）功能，例如用于同步和调度事件的全局 transport，以及预置的合成器和效果器。在底层，Tone 提供了高性能的构建模块，让你可以创建自己的合成器、效果器和复杂的控制信号。

- [API 文档](https://tonejs.github.io/docs/)
- [示例](https://tonejs.github.io/examples/)

# 安装

有两种方式可以将 Tone.js 引入项目。第一种是使用 `npm` 将其安装到本地项目中：

```bash
npm install tone      # 安装最新稳定版
npm install tone@next # 或者使用 next 版本
```

使用 JavaScript 的 `import` 语法将 Tone.js 加入项目：

```js
import * as Tone from "tone";
```

# Hello Tone

```javascript
// 创建一个合成器，并将它连接到主输出（扬声器）
const synth = new Tone.Synth().toDestination();

// 弹奏中央 C，持续一个八分音符的时值
synth.triggerAttackRelease("C4", "8n");
```

## Tone.Synth

`Tone.Synth` 是一个基础合成器，包含一个振荡器和一个 ADSR 包络。

### triggerAttack / triggerRelease

`triggerAttack` 开始一个音符（音量逐渐上升）；`triggerRelease` 则是让音量回到 0 的时刻（也就是 **note off**，松开音符）。

```javascript
const synth = new Tone.Synth().toDestination();
const now = Tone.now();
// 立即触发起音
synth.triggerAttack("C4", now);
// 等待一秒后触发释音
synth.triggerRelease(now + 1);
```

### triggerAttackRelease

`triggerAttackRelease` 是 `triggerAttack` 与 `triggerRelease` 的组合。

第一个参数是音符，可以是赫兹为单位的频率（如 `440`），也可以是“音高-八度”记法（如 `"D#2"`）。

第二个参数是音符保持的时长。这个值既可以是秒数，也可以是[相对速度的值](https://github.com/Tonejs/Tone.js/wiki/Time)。

`triggerAttackRelease` 的第三个参数（可选）表示音符应在 AudioContext 时间轴上的哪个时刻播放，可用来调度未来的事件。

```javascript
const synth = new Tone.Synth().toDestination();
const now = Tone.now();
synth.triggerAttackRelease("C4", "8n", now);
synth.triggerAttackRelease("E4", "8n", now + 0.5);
synth.triggerAttackRelease("G4", "8n", now + 1);
```

## 时间

Web Audio 拥有先进的、采样级精准的调度能力。AudioContext 时间是 Web Audio API 用来调度事件的时间基准：页面加载时从 0 开始，以**秒**为单位递增。

`Tone.now()` 获取 AudioContext 的当前时间。

```javascript
setInterval(() => console.log(Tone.now()), 100);
```

Tone.js 对 AudioContext 时间做了抽象。你不必把所有值都定义成秒数：任何接受时间参数的方法，都可以接收数字或字符串。例如 `"4n"` 是四分音符，`"8t"` 是八分音符三连音，`"1m"` 是一小节。

[了解时间编码](https://github.com/Tonejs/Tone.js/wiki/Time)。

# 启动音频

**重要**：在用户点击页面上的某个东西（例如播放按钮）之前，浏览器不会播放*任何*音频。只有在由用户操作（如 "click" 或 "keydown"）触发的事件监听器中调用 `Tone.start()` 之后，才运行你的 Tone.js 代码。

`Tone.start()` 返回一个 Promise，只有在这个 Promise 完成后，音频才会就绪。在 AudioContext 处于运行状态之前调度或播放音频，只会导致静默或错误的调度。

```javascript
// 为播放按钮绑定点击监听器
document.querySelector("button")?.addEventListener("click", async () => {
  await Tone.start();
  console.log("音频已就绪");
});
```

# 调度

## Transport

`Tone.getTransport()` 返回主时间管家。与 AudioContext 时钟不同，它可以被启动、停止、循环，并在运行过程中随时调整。可以把它想成数字音频工作站（DAW）中的编曲视图。

多个事件和片段（Part）可以沿着 Transport 排列并同步。`Tone.Loop` 是一种简单的方式，用于创建可安排开始和停止的循环回调。

```javascript
// 创建两个单音合成器
const synthA = new Tone.FMSynth().toDestination();
const synthB = new Tone.AMSynth().toDestination();
// 每个四分音符播放一个音符
const loopA = new Tone.Loop((time) => {
  synthA.triggerAttackRelease("C2", "8n", time);
}, "4n").start(0);
// 从 "8n" 处开始，在每拍的后半拍播放另一个音符
const loopB = new Tone.Loop((time) => {
  synthB.triggerAttackRelease("C4", "8n", time);
}, "4n").start("8n");
// 当 Transport 启动时，所有循环都会开始
Tone.getTransport().start();
// 在 10 秒内逐渐加速到 800 bpm
Tone.getTransport().bpm.rampTo(800, 10);
```

由于 JavaScript 回调**并不是精确计时的**，事件采样级精准的时间会作为参数传入回调函数。**请使用这个 time 值来调度事件**。

# 乐器

有许多合成器可供选择，包括 `Tone.FMSynth`、`Tone.AMSynth` 和 `Tone.NoiseSynth`。

所有这些乐器都是**单音的**（monophonic，单个声部），也就是说一次只能演奏一个音符。

要创建**复音**合成器，请使用 `Tone.PolySynth`：它接收一个单音合成器作为第一个参数，并自动处理音符分配，因此你可以一次传入多个音符。其 API 与单音合成器类似，区别在于 `triggerRelease` 必须传入一个音符或音符数组。

```javascript
const synth = new Tone.PolySynth(Tone.Synth).toDestination();
const now = Tone.now();
synth.triggerAttack("D4", now);
synth.triggerAttack("F4", now + 0.5);
synth.triggerAttack("A4", now + 1);
synth.triggerAttack("C5", now + 1.5);
synth.triggerAttack("E5", now + 2);
synth.triggerRelease(["D4", "F4", "A4", "C5", "E5"], now + 4);
```

# 采样

声音生成并不局限于合成音色。你也可以加载一段采样，并以多种方式回放。`Tone.Player` 就是加载和播放音频文件的一种方式。

```javascript
const player = new Tone.Player(
  "https://tonejs.github.io/audio/berklee/gong_1.mp3"
).toDestination();
await Tone.loaded();
player.start();
```

`Tone.loaded()` 返回一个 Promise，当*所有*音频文件都加载完成时才会 resolve。它是一个方便的快捷方式，可以替代逐一等待每个音频缓冲区的 `onload` 事件。

## Tone.Sampler

多个采样也可以组合成一个乐器。如果你的音频文件按音符组织，`Tone.Sampler` 会对采样进行变调，填补音符之间的空隙。例如，即使你只采样了钢琴上每三个音一个的音，也可以把它变成一整架钢琴的采样。

与其他合成器不同，`Tone.Sampler` 是复音的，因此不需要传入 `Tone.PolySynth`。

```javascript
const sampler = new Tone.Sampler({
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
sampler.triggerAttackRelease(["Eb4", "G4", "Bb4"], 4);
```

# 效果

在上面的示例中，声源总是直接连接到 `Destination`，但合成器的输出也可以先经过一个（或多个）效果器，然后再送往扬声器。

```javascript
const player = new Tone.Player({
  url: "https://tonejs.github.io/audio/berklee/gurgling_theremin_1.mp3",
  loop: true,
  autostart: true,
});
// 创建一个失真效果器
const distortion = new Tone.Distortion(0.4).toDestination();
// 将播放器连接到失真效果器
player.connect(distortion);
```

连接路由非常灵活，既可以串行，也可以并行。

```javascript
const player = new Tone.Player({
  url: "https://tonejs.github.io/audio/drum-samples/loops/ominous.mp3",
  autostart: true,
});
const filter = new Tone.Filter(400, "lowpass").toDestination();
const feedbackDelay = new Tone.FeedbackDelay(0.125, 0.5).toDestination();

// 将播放器并行连接到反馈延迟和滤波器
player.connect(filter);
player.connect(feedbackDelay);
```

多个节点可以连接到同一个输入，让不同声源共享效果器。`Tone.Gain` 是用于创建复杂路由的实用工具节点。

# 信号

与底层的 Web Audio API 一样，Tone.js 在几乎所有部分都采用了音频速率（audio-rate）的信号控制。这是一项强大的特性，可以实现采样级精准的参数同步与调度。

`Signal` 属性内置了一些用于创建自动化曲线的方法。

例如，`Oscillator` 上的 `frequency` 参数就是一个 Signal，因此你可以创建从一个频率到另一个频率的平滑渐变。

```javascript
const osc = new Tone.Oscillator().toDestination();
// 从 "C4" 开始
osc.frequency.value = "C4";
// 在 2 秒内渐变到 "C2"
osc.frequency.rampTo("C2", 2);
// 启动振荡器，持续 2 秒
osc.start().stop("+3");
```

# AudioContext

Tone.js 在加载时会创建一个 AudioContext，并使用 [standardized-audio-context](https://github.com/chrisguttandin/standardized-audio-context) 对它进行兼容处理，以获得最大的浏览器兼容性。可以通过 `Tone.getContext` 访问这个 AudioContext，也可以使用 `Tone.setContext(audioContext)` 设置你自己的 AudioContext。

# 性能

Tone.js 在所有信号处理中都大量使用原生 Web Audio 节点，例如 GainNode 和 WaveShaperNode，这使 Tone.js 能够在桌面端和移动端浏览器上良好运行。

[这篇 wiki](https://github.com/Tonejs/Tone.js/wiki/Performance) 提供了一些关于性能和最佳实践的建议。

# 测试

Tone.js 使用 [mocha](https://mochajs.org/) 和 [chai](http://chaijs.com/) 运行一套覆盖广泛的测试，覆盖率接近 100%。'dev' 分支上通过的构建会以 `tone@next` 的形式发布到 npm。

# 参与贡献

参与贡献 Tone.js 的方式有很多。如果你感兴趣，可以查看[这篇 wiki](https://github.com/Tonejs/Tone.js/wiki/Contributing)。

# 参考与灵感

- [Chris Wilson 的众多仓库](https://github.com/cwilso)
- [Mohayonao 的众多仓库](https://github.com/mohayonao)
- [Web Audio API 规范](http://webaudio.github.io/web-audio-api/)
- [Sound on Sound - Synth Secrets](http://www.soundonsound.com/sos/may99/articles/synthsec.htm)
- [Miller Puckette - Theory and Techniques of Electronic Music](http://msp.ucsd.edu/techniques.htm)
- [standardized-audio-context](https://github.com/chrisguttandin/standardized-audio-context)
