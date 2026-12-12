import { useRef } from 'react';
import { PlayIcon, ResetIcon, SpinnerIcon, XIcon } from './Icons.jsx';
import { SAMPLES } from '../lib/samples.js';

export default function CodeEditor({ code, onChange, onRun, onCancel, loading }) {
  const gutterRef = useRef(null);
  const lineCount = Math.max(1, code.split('\n').length);

  const syncScroll = (e) => {
    if (gutterRef.current) gutterRef.current.scrollTop = e.currentTarget.scrollTop;
  };

  const onKeyDown = (e) => {
    const el = e.currentTarget;

    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      onRun();
      return;
    }

    if (e.key === 'Tab' && !e.shiftKey) {
      e.preventDefault();
      const { selectionStart: s, selectionEnd: en, value: v } = el;
      onChange(v.slice(0, s) + '    ' + v.slice(en));
      requestAnimationFrame(() => {
        el.selectionStart = el.selectionEnd = s + 4;
      });
      return;
    }

    // Keep indentation on Enter; add one level after a line ending in ":".
    if (e.key === 'Enter' && !e.shiftKey && !e.ctrlKey && !e.metaKey && !e.altKey) {
      const { selectionStart: s, selectionEnd: en, value: v } = el;
      const lineStart = s === 0 ? 0 : v.lastIndexOf('\n', s - 1) + 1;
      const line = v.slice(lineStart, s);
      const indent = line.match(/^[ \t]*/)[0];
      const extra = /:\s*$/.test(line) ? '    ' : '';
      e.preventDefault();
      const insert = '\n' + indent + extra;
      onChange(v.slice(0, s) + insert + v.slice(en));
      requestAnimationFrame(() => {
        el.selectionStart = el.selectionEnd = s + insert.length;
      });
    }
  };

  return (
    <section className="card editor-card">
      <header className="card-head">
        <div className="card-title">
          <h2>Python code</h2>
          <span className="file-chip">main.py</span>
        </div>
        <div className="card-actions">
          <select
            className="select"
            value=""
            disabled={loading}
            onChange={(e) => {
              const sample = SAMPLES.find((s) => s.id === e.target.value);
              if (sample) onChange(sample.code);
            }}
            aria-label="Load a sample"
          >
            <option value="" disabled>
              Load sample…
            </option>
            {SAMPLES.map((s) => (
              <option key={s.id} value={s.id}>
                {s.label}
              </option>
            ))}
          </select>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => onChange(SAMPLES[0].code)} disabled={loading} title="Reset to the default sample">
            <ResetIcon size={14} />
            Reset
          </button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => onChange('')} disabled={loading || !code}>
            Clear
          </button>
        </div>
      </header>

      <div className="editor">
        <div className="gutter" ref={gutterRef} aria-hidden="true">
          {Array.from({ length: lineCount }, (_, i) => (
            <div key={i}>{i + 1}</div>
          ))}
        </div>
        <textarea
          className="editor-input"
          value={code}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={onKeyDown}
          onScroll={syncScroll}
          spellCheck={false}
          autoCapitalize="off"
          autoComplete="off"
          autoCorrect="off"
          wrap="off"
          placeholder="# Paste Python code with a bug here…"
          aria-label="Python code editor"
          disabled={loading}
        />
      </div>

      <footer className="editor-foot">
        <span className="muted small">
          {lineCount} {lineCount === 1 ? 'line' : 'lines'} · <kbd>Ctrl</kbd>/<kbd>⌘</kbd> + <kbd>Enter</kbd> to run
        </span>
        <div className="foot-actions">
          {loading && (
            <button type="button" className="btn btn-secondary" onClick={onCancel}>
              <XIcon size={14} />
              Cancel
            </button>
          )}
          <button type="button" className="btn btn-primary" onClick={onRun} disabled={loading}>
            {loading ? <SpinnerIcon size={16} /> : <PlayIcon size={14} />}
            {loading ? 'Debugging…' : 'Debug Code'}
          </button>
        </div>
      </footer>
    </section>
  );
}
