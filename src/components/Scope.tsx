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
}

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

/**
 * 实时示波器：音频运行时读取主输出 Analyser 的波形，
 * 没有声音时绘制一条会缓慢呼吸的闲置波形。
 */
export function Scope({
  className,
  color = '#FFE4A0',
  grid = false,
  area = true,
  lineWidth = 2.4,
  idleMotion = 1,
}: ScopeProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let frame = 0;
    let visible = true;
    let cssWidth = 1;
    let cssHeight = 1;
    let dpr = 1;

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

    const draw = (timeMs: number) => {
      if (!visible) {
        frame = 0;
        return;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, cssWidth, cssHeight);

      const centerY = cssHeight / 2;

      if (grid) {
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
        ctx.restore();
      }

      const data = engine.getWaveform();
      let rms = 0;
      if (data && data.length > 0) {
        let sum = 0;
        for (let i = 0; i < data.length; i += 1) sum += data[i] * data[i];
        rms = Math.sqrt(sum / data.length);
      }
      const live = Boolean(data && rms > 0.0011);
      const pointCount = Math.round(clamp(cssWidth / 2.2, 110, 340));
      const time = reducedMotion ? 0 : timeMs * 0.001;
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

      frame = requestAnimationFrame(draw);
    };

    measure();
    const resizeObserver = new ResizeObserver(measure);
    resizeObserver.observe(canvas);
    window.addEventListener('resize', measure);

    // 示波器滚出视口时暂停绘制，回到视口再继续
    const observer = new IntersectionObserver(
      (entries) => {
        visible = entries[0]?.isIntersecting ?? true;
        if (visible && !frame) {
          frame = requestAnimationFrame(draw);
        }
      },
      { rootMargin: '120px' },
    );
    observer.observe(canvas);

    frame = requestAnimationFrame(draw);
    return () => {
      observer.disconnect();
      resizeObserver.disconnect();
      window.removeEventListener('resize', measure);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [area, color, grid, idleMotion, lineWidth]);

  return <canvas ref={canvasRef} className={className} aria-hidden="true" />;
}
