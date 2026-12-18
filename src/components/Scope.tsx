import { useEffect, useRef } from 'react';
import { engine } from '../audio/engine';

interface ScopeProps {
  className?: string;
  color?: string;
  grid?: boolean;
  /** 在基线上叠加一层柔和的面积填充 */
  area?: boolean;
  lineWidth?: number;
  /** 没有音频时，闲置波浪的活跃程度，0 为静止直线 */
  idleMotion?: number;
  /** 示波器显示模式：时域波形或 FFT 频谱 */
  mode?: 'waveform' | 'fft';
}

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

const FFT_BAR_COUNT = 28;
const FFT_MIN_DB = -92;
const FFT_MAX_DB = -16;

/**
 * 实时示波器：音频运行时读取主输出 Analyser 的波形或 FFT 频谱，
 * 没有声音时绘制一条缓慢呼吸的闲置图形；标签页隐藏或减少动态效果时自动休眠。
 */
export function Scope({
  className,
  color = '#FFE4A0',
  grid = false,
  area = true,
  lineWidth = 2.4,
  idleMotion = 1,
  mode = 'waveform',
}: ScopeProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    let reducedMotion = motionQuery.matches;
    let engineRunning = engine.getSnapshot().status === 'running';
    let frame = 0;
    let visible = true;
    let pageVisible = !document.hidden;
    let lastFrameMs = 0;
    let cssWidth = 1;
    let cssHeight = 1;
    let dpr = 1;
    const peaks = new Float32Array(FFT_BAR_COUNT);

    // 只在尺寸变化时读取布局并调整画布分辨率，绘制循环中不再触发布局读取
    const measure = () => {
      const rect = canvas.getBoundingClientRect();
      cssWidth = Math.max(1, rect.width);
      cssHeight = Math.max(1, rect.height);
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      const pixelWidth = Math.round(cssWidth * dpr);
      const pixelHeight = Math.round(cssHeight * dpr);
      if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
        canvas.width = pixelWidth;
        canvas.height = pixelHeight;
      }
    };

    const drawGrid = (centerY: number) => {
      ctx.save();
      ctx.lineWidth = 1;
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
      for (let i = 1; i < 10; i += 1) {
        const x = Math.round((cssWidth / 10) * i) + 0.5;
        ctx.beginPath();
        ctx.moveTo(x, 8);
        ctx.lineTo(x, cssHeight - 8);
        ctx.stroke();
      }
      if (mode === 'waveform') {
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
        ctx.setLineDash([3, 6]);
        ctx.beginPath();
        ctx.moveTo(0, centerY + 0.5);
        ctx.lineTo(cssWidth, centerY + 0.5);
        ctx.stroke();
        // 示波器中心刻度线，增加仪器校准感
        ctx.setLineDash([]);
        ctx.strokeStyle = 'rgba(255, 232, 168, 0.22)';
        const midX = Math.round(cssWidth / 2) + 0.5;
        for (let i = 1; i < 20; i += 1) {
          if (i === 10) continue;
          const tx = Math.round((cssWidth / 20) * i) + 0.5;
          ctx.beginPath();
          ctx.moveTo(tx, centerY - 2.5);
          ctx.lineTo(tx, centerY + 2.5);
          ctx.stroke();
        }
        ctx.beginPath();
        ctx.moveTo(midX - 4, Math.round(cssHeight * 0.25) + 0.5);
        ctx.lineTo(midX + 4, Math.round(cssHeight * 0.25) + 0.5);
        ctx.moveTo(midX - 4, Math.round(cssHeight * 0.75) + 0.5);
        ctx.lineTo(midX + 4, Math.round(cssHeight * 0.75) + 0.5);
        ctx.stroke();
      } else {
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
        ctx.setLineDash([3, 6]);
        for (const ratio of [0.35, 0.62, 0.86]) {
          const y = Math.round(cssHeight * ratio) + 0.5;
          ctx.beginPath();
          ctx.moveTo(8, y);
          ctx.lineTo(cssWidth - 8, y);
          ctx.stroke();
        }
      }
      ctx.restore();
    };

    const tracePath = (points: Array<{ x: number; y: number }>, closeToBaseline: number) => {
      ctx.beginPath();
      ctx.moveTo(points[0].x, points[0].y);
      for (let i = 1; i < points.length - 1; i += 1) {
        const midX = (points[i].x + points[i + 1].x) / 2;
        const midY = (points[i].y + points[i + 1].y) / 2;
        ctx.quadraticCurveTo(points[i].x, points[i].y, midX, midY);
      }
      const last = points[points.length - 1];
      ctx.lineTo(last.x, last.y);
      if (Number.isFinite(closeToBaseline)) {
        ctx.lineTo(points[points.length - 1].x, closeToBaseline);
        ctx.lineTo(points[0].x, closeToBaseline);
        ctx.closePath();
      }
    };

    const drawRoundedBar = (x: number, y: number, width: number, height: number, r: number) => {
      const radius = Math.min(r, width / 2, height / 2);
      ctx.beginPath();
      ctx.roundRect(x, y, width, height, [radius, radius, 2, 2]);
    };

    const drawSpectrum = (time: number): boolean => {
      const data = engine.getSpectrum();
      let live = false;
      if (data && data.length > 0) {
        for (let i = 0; i < Math.min(data.length, 32); i += 1) {
          if (Number.isFinite(data[i]) && data[i] > -86) {
            live = true;
            break;
          }
        }
      }

      const padX = 18;
      const topY = 48;
      const bottomY = cssHeight - 16;
      const plotHeight = Math.max(24, bottomY - topY);
      const barGap = 3;
      const usableWidth = Math.max(28, cssWidth - padX * 2);
      const barWidth = Math.max(3, (usableWidth - barGap * (FFT_BAR_COUNT - 1)) / FFT_BAR_COUNT);

      const grad = ctx.createLinearGradient(0, topY, 0, bottomY);
      grad.addColorStop(0, '#FFF4D2');
      grad.addColorStop(0.45, color);
      grad.addColorStop(1, 'rgba(255, 228, 160, 0.25)');

      ctx.save();
      for (let i = 0; i < FFT_BAR_COUNT; i += 1) {
        const ratio = i / (FFT_BAR_COUNT - 1);
        let norm: number;

        if (live && data) {
          const binPos = Math.pow(ratio, 1.35) * Math.min(31, data.length - 1);
          const lower = Math.floor(binPos);
          const upper = Math.min(data.length - 1, lower + 1);
          const frac = binPos - lower;
          const dbA = Number.isFinite(data[lower]) ? data[lower] : FFT_MIN_DB;
          const dbB = Number.isFinite(data[upper]) ? data[upper] : FFT_MIN_DB;
          const db = dbA * (1 - frac) + dbB * frac;
          norm = clamp((db - FFT_MIN_DB) / (FFT_MAX_DB - FFT_MIN_DB), 0.06, 0.86);
        } else {
          const arch = Math.pow(Math.sin(Math.PI * ratio), 0.85);
          const wave =
            0.22 +
            0.16 * Math.sin(ratio * Math.PI * 3.2 - time * 2.2) +
            0.09 * Math.sin(ratio * Math.PI * 6.5 + time * 1.6);
          norm = clamp(idleMotion * (0.08 + arch * wave), 0.06, 0.62);
        }

        if (norm >= peaks[i]) {
          peaks[i] = norm;
        } else {
          peaks[i] = Math.max(norm, peaks[i] - 0.012);
        }

        const x = padX + i * (barWidth + barGap);
        const h = Math.max(4, norm * plotHeight);
        const y = bottomY - h;

        ctx.fillStyle = grad;
        ctx.shadowColor = color;
        ctx.shadowBlur = live ? 10 : 4;
        drawRoundedBar(x, y, barWidth, h, 4);
        ctx.fill();

        if (live) {
          const peakY = bottomY - peaks[i] * plotHeight - 3;
          ctx.shadowBlur = 6;
          ctx.fillStyle = '#FFF7DC';
          ctx.fillRect(x, peakY, barWidth, 2);
        }
      }
      ctx.restore();

      return live;
    };

    const drawWaveform = (centerY: number, time: number): boolean => {
      const data = engine.getWaveform();
      let rms = 0;
      if (data && data.length > 0) {
        let sum = 0;
        for (let i = 0; i < data.length; i += 1) sum += data[i] * data[i];
        rms = Math.sqrt(sum / data.length);
      }
      const live = Boolean(data && rms > 0.0011);
      const pointCount = Math.round(clamp(cssWidth / 2.2, 110, 340));
      const points: Array<{ x: number; y: number }> = [];

      for (let i = 0; i < pointCount; i += 1) {
        const ratio = i / (pointCount - 1);
        const x = ratio * cssWidth;
        let value: number;

        if (live && data) {
          const position = ratio * (data.length - 1);
          const lower = Math.floor(position);
          const upper = Math.min(data.length - 1, lower + 1);
          const fraction = position - lower;
          const sample = data[lower] * (1 - fraction) + data[upper] * fraction;
          value = clamp(sample * 2.35, -1, 1);
        } else {
          const envelope = Math.pow(Math.sin(Math.PI * ratio), 1.15) * 0.7 + 0.08;
          value =
            idleMotion *
            envelope *
            (0.58 * Math.sin(ratio * Math.PI * 2 * 2.4 - time * 2.8) +
              0.27 * Math.sin(ratio * Math.PI * 2 * 5.3 + time * 2.1) +
              0.12 * Math.sin(ratio * Math.PI * 2 * 9.2 - time * 3.9));
        }

        points.push({ x, y: centerY + clamp(value, -1, 1) * cssHeight * 0.34 });
      }

      ctx.save();
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';

      if (area && live) {
        tracePath(points, centerY);
        ctx.globalAlpha = 0.16;
        ctx.fillStyle = color;
        ctx.fill();
        ctx.globalAlpha = 1;
      }

      tracePath(points, Number.NaN);
      ctx.strokeStyle = color;
      ctx.lineWidth = lineWidth;
      ctx.shadowColor = color;
      ctx.shadowBlur = live ? 14 : 8;
      ctx.stroke();

      if (live) {
        const last = points[points.length - 1];
        ctx.beginPath();
        ctx.arc(last.x - 2, last.y, lineWidth + 1.4, 0, Math.PI * 2);
        ctx.fillStyle = '#FFF7DC';
        ctx.shadowBlur = 18;
        ctx.fill();
      }
      ctx.restore();

      return live;
    };

    const shouldLoop = () => visible && pageVisible && (!reducedMotion || engineRunning);

    const draw = (timeMs: number) => {
      if (!visible || !pageVisible) {
        frame = 0;
        return;
      }

      // 闲置呼吸态降频至 ~30fps 降低耗电，音频活跃时保持 60fps
      if (!engineRunning && !reducedMotion && lastFrameMs > 0 && timeMs - lastFrameMs < 32) {
        frame = requestAnimationFrame(draw);
        return;
      }
      lastFrameMs = timeMs;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, cssWidth, cssHeight);

      const centerY = cssHeight / 2;
      if (grid) drawGrid(centerY);

      const time = reducedMotion ? 0 : timeMs * 0.001;
      if (mode === 'fft') {
        drawSpectrum(time);
      } else {
        drawWaveform(centerY, time);
      }

      if (shouldLoop()) {
        frame = requestAnimationFrame(draw);
      } else {
        frame = 0;
      }
    };

    const scheduleFrame = () => {
      if (!visible || !pageVisible) return;
      if (!frame) {
        frame = requestAnimationFrame(draw);
      }
    };

    const handleResize = () => {
      measure();
      scheduleFrame();
    };

    const handleVisibility = () => {
      pageVisible = !document.hidden;
      if (pageVisible) {
        scheduleFrame();
      } else if (frame) {
        cancelAnimationFrame(frame);
        frame = 0;
      }
    };

    const handleMotionChange = () => {
      reducedMotion = motionQuery.matches;
      scheduleFrame();
    };

    const unsubscribeEngine = engine.subscribe(() => {
      const nextRunning = engine.getSnapshot().status === 'running';
      if (nextRunning !== engineRunning) {
        engineRunning = nextRunning;
        scheduleFrame();
      }
    });

    measure();
    const resizeObserver = new ResizeObserver(handleResize);
    resizeObserver.observe(canvas);
    window.addEventListener('resize', handleResize);
    document.addEventListener('visibilitychange', handleVisibility);
    motionQuery.addEventListener('change', handleMotionChange);

    // 示波器滚出视口时暂停绘制，回到视口再继续
    const observer = new IntersectionObserver(
      (entries) => {
        visible = entries[0]?.isIntersecting ?? true;
        if (visible) {
          scheduleFrame();
        } else if (frame) {
          cancelAnimationFrame(frame);
          frame = 0;
        }
      },
      { rootMargin: '120px' },
    );
    observer.observe(canvas);

    scheduleFrame();
    return () => {
      observer.disconnect();
      resizeObserver.disconnect();
      unsubscribeEngine();
      window.removeEventListener('resize', handleResize);
      document.removeEventListener('visibilitychange', handleVisibility);
      motionQuery.removeEventListener('change', handleMotionChange);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [area, color, grid, idleMotion, lineWidth, mode]);

  return <canvas ref={canvasRef} className={className} aria-hidden="true" />;
}
