import { useEffect, useRef, useState } from 'react';
import { copyText } from '../lib/clipboard';
import { tokenizeCode, type CodeLanguage } from '../lib/highlight';
import { CheckIcon, CopyIcon, PlayIcon } from './icons';

interface CodeBlockProps {
  code: string;
  language?: CodeLanguage;
  label?: string;
  onRun?: () => void | Promise<void>;
  runLabel?: string;
  className?: string;
  compact?: boolean;
}

type CopyState = 'idle' | 'copied' | 'failed';

export function CodeBlock({
  code,
  language = 'js',
  label,
  onRun,
  runLabel = '试听',
  className,
  compact = false,
}: CodeBlockProps) {
  const [copyState, setCopyState] = useState<CopyState>('idle');
  const [running, setRunning] = useState(false);
  const copyTimer = useRef<number | null>(null);
  const runTimer = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimer.current) window.clearTimeout(copyTimer.current);
      if (runTimer.current) window.clearTimeout(runTimer.current);
    };
  }, []);

  const handleCopy = async () => {
    const okay = await copyText(code);
    setCopyState(okay ? 'copied' : 'failed');
    if (copyTimer.current) window.clearTimeout(copyTimer.current);
    copyTimer.current = window.setTimeout(() => setCopyState('idle'), 1800);
  };

  const handleRun = async () => {
    if (!onRun || running) return;
    setRunning(true);
    try {
      await onRun();
    } finally {
      if (runTimer.current) window.clearTimeout(runTimer.current);
      runTimer.current = window.setTimeout(() => setRunning(false), 700);
    }
  };

  const copyLabel =
    copyState === 'copied' ? '已复制' : copyState === 'failed' ? '复制失败' : '复制代码';
  const tokens = tokenizeCode(code, language);
  const codeLabel = label ?? (language === 'bash' ? '终端' : 'JavaScript');

  return (
    <div
      className={`code-card${compact ? ' code-card--compact' : ''}${className ? ` ${className}` : ''}`}
    >
      <div className="code-head">
        <span className="code-label">
          <span
            className={`code-lang-dot${language === 'bash' ? ' code-lang-dot--bash' : ''}`}
            aria-hidden="true"
          />
          {codeLabel}
        </span>
        <div className="code-actions">
          {onRun ? (
            <button
              type="button"
              className="code-action code-action--run"
              onClick={handleRun}
              disabled={running}
              aria-label={running ? '播放中' : `${runLabel}这段示例`}
            >
              <PlayIcon />
              <span>{running ? '播放中' : runLabel}</span>
            </button>
          ) : null}
          <button
            type="button"
            className={`code-action${copyState === 'copied' ? ' is-copied' : copyState === 'failed' ? ' is-failed' : ''}`}
            onClick={handleCopy}
          >
            {copyState === 'copied' ? <CheckIcon /> : <CopyIcon />}
            <span aria-live="polite">{copyLabel}</span>
          </button>
        </div>
      </div>
      <pre className="code-pre" tabIndex={0} role="region" aria-label={`${codeLabel}代码`}>
        <code>
          {tokens.map((token, index) =>
            token.type === 'plain' ? (
              token.value
            ) : (
              <span key={index} className={`tok-${token.type}`}>
                {token.value}
              </span>
            ),
          )}
        </code>
      </pre>
    </div>
  );
}
