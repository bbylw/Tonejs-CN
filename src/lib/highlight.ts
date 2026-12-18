export type CodeLanguage = 'js' | 'bash' | 'text';
export type HighlightTokenType = 'plain' | 'comment' | 'string' | 'keyword' | 'number';

export interface HighlightToken {
  type: HighlightTokenType;
  value: string;
}

function tokenizeBash(code: string): HighlightToken[] {
  const tokens: HighlightToken[] = [];
  code.split('\n').forEach((line, index) => {
    if (index > 0) tokens.push({ type: 'plain', value: '\n' });
    if (line.trimStart().startsWith('#')) {
      tokens.push({ type: 'comment', value: line });
      return;
    }
    const match = /^(\s*)(\S+)([\s\S]*)$/.exec(line);
    if (!match) {
      tokens.push({ type: 'plain', value: line });
      return;
    }
    const [, indent, command, rest] = match;
    if (indent) tokens.push({ type: 'plain', value: indent });
    tokens.push({ type: 'keyword', value: command });
    if (rest) tokens.push({ type: 'plain', value: rest });
  });
  return tokens;
}

/**
 * 把代码切分为带类型的 token，交给 React 直接渲染为文本节点，
 * 避免把任何 HTML 字符串注入 DOM。
 */
export function tokenizeCode(code: string, language: CodeLanguage): HighlightToken[] {
  if (language === 'text') return [{ type: 'plain', value: code }];
  if (language === 'bash') return tokenizeBash(code);

  const tokenPattern =
    /(\/\/[^\n]*|\/\*[\s\S]*?\*\/)|("(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'|`(?:[^`\\]|\\.)*`)|\b(const|let|var|new|import|export|from|await|async|function|return|if|else|for|of|true|false|null|undefined|class|extends)\b|\b(\d+(?:\.\d+)?)\b/g;

  const tokens: HighlightToken[] = [];
  let lastIndex = 0;
  let match = tokenPattern.exec(code);

  while (match) {
    if (match.index > lastIndex) {
      tokens.push({ type: 'plain', value: code.slice(lastIndex, match.index) });
    }
    const [raw, comment, string, keyword, number] = match;
    if (comment) tokens.push({ type: 'comment', value: raw });
    else if (string) tokens.push({ type: 'string', value: raw });
    else if (keyword) tokens.push({ type: 'keyword', value: raw });
    else if (number) tokens.push({ type: 'number', value: raw });

    lastIndex = match.index + raw.length;
    match = tokenPattern.exec(code);
  }

  if (lastIndex < code.length) {
    tokens.push({ type: 'plain', value: code.slice(lastIndex) });
  }
  return tokens;
}
