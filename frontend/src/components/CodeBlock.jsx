import { useMemo } from 'react';
import { highlightLines } from '../lib/highlight.js';

// Read-only, syntax-highlighted code with line numbers.
// `changedLines` (Set of 0-based line indexes) tints lines the agent changed.
export default function CodeBlock({ code, changedLines, maxHeight }) {
  const lines = useMemo(() => highlightLines(code), [code]);

  return (
    <div className="codeblock" style={maxHeight ? { maxHeight } : undefined}>
      <div className="cb-inner">
        {lines.map((tokens, i) => (
          <div key={i} className={`cb-row${changedLines?.has(i) ? ' is-changed' : ''}`}>
            <span className="cb-ln">{i + 1}</span>
            <span className="cb-code">
              {tokens.length === 0
                ? '​'
                : tokens.map((t, j) => (t.cls ? <span key={j} className={t.cls}>{t.text}</span> : t.text))}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
