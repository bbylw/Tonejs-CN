export type ToneModule = typeof import('tone');

let tonePromise: Promise<ToneModule> | null = null;
let loadedTone: ToneModule | null = null;
let prefetchScheduled = false;

/**
 * 按需加载 Tone.js，避免首屏阻塞解析并推迟创建 AudioContext。
 */
export function loadTone(): Promise<ToneModule> {
  if (loadedTone) return Promise.resolve(loadedTone);
  if (!tonePromise) {
    tonePromise = import('tone')
      .then((mod) => {
        loadedTone = mod;
        return mod;
      })
      .catch((error) => {
        tonePromise = null;
        throw error;
      });
  }
  return tonePromise;
}

export function getLoadedTone(): ToneModule | null {
  return loadedTone;
}

/**
 * 在首屏绘制完成后利用浏览器空闲时间静默预取 Tone.js chunk。
 */
export function prefetchTone(): void {
  if (prefetchScheduled || loadedTone || typeof window === 'undefined') return;
  prefetchScheduled = true;

  const startPrefetch = () => {
    void loadTone().catch(() => {
      // 忽略静默预取失败，用户真实点击时会再次尝试并展示错误
      prefetchScheduled = false;
    });
  };

  if (typeof window.requestIdleCallback === 'function') {
    window.requestIdleCallback(startPrefetch, { timeout: 2500 });
  } else {
    globalThis.setTimeout(startPrefetch, 1500);
  }
}
