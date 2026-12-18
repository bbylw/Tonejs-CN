export type CodeLanguage = 'js' | 'bash' | 'text';

function escapeHtml(source: string): string {
  return source
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/** 轻量语法着色，避免为了几段示例引入完整高亮库 */
export function highlightCode(code: string, language: CodeLanguage): string {
  if (language === 'text') return escapeHtml(code);
  if (language === 'bash') {
    return code
      .split('\n')
      .map((line) => {
        const trimmed = line.trimStart();
        if (trimmed.startsWith('#')) {
          return `<span class="tok-comment">${escapeHtml(line)}</span>`;
        }
        const match = /^(\s*)(\S+)([\s\S]*)$/.exec(line);
        if (!match) return escapeHtml(line);
        const [, indent, command, rest] = match;
        return `${indent}<span class="tok-keyword">${escapeHtml(command)}</span><span class="tok-plain">${escapeHtml(rest)}</span>`;
      })
      .join('\n');
  }

  const tokenPattern =
    /(\/\/[^\n]*|\/\*[\s\S]*?\*\/)|("(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'|`(?:[^`\\]|\\.)*`)|\b(const|let|var|new|import|export|from|await|async|function|return|if|else|for|of|true|false|null|undefined|class|extends)\b|\b(\d+(?:\.\d+)?)\b/g;

  let result = '';
  let lastIndex = 0;
  let match: RegExpExecArray | null = tokenPattern.exec(code);

  while (match) {
    result += escapeHtml(code.slice(lastIndex, match.index));
    const [raw, comment, string, keyword, number] = match;
    if (comment) {
      result += `<span class="tok-comment">${escapeHtml(comment)}</span>`;
    } else if (string) {
      result += `<span class="tok-string">${escapeHtml(string)}</span>`;
    } else if (keyword) {
      result += `<span class="tok-keyword">${escapeHtml(keyword)}</span>`;
    } else if (number) {
      result += `<span class="tok-number">${escapeHtml(number)}</span>`;
    } else {
      result += escapeHtml(raw);
    }
    lastIndex = match.index + raw.length;
    match = tokenPattern.exec(code);
  }
  result += escapeHtml(code.slice(lastIndex));
  return result;
}
