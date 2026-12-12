import { useCallback, useEffect, useRef, useState } from 'react';
import CodeEditor from './components/CodeEditor.jsx';
import Results from './components/Results.jsx';
import { AlertIcon, BugIcon, CodeIcon, SearchIcon, ShieldCheckIcon, SpinnerIcon } from './components/Icons.jsx';
import { API_LABEL, ApiError, debugCode } from './api.js';
import { SAMPLES } from './lib/samples.js';

const ERROR_TITLES = {
  network: 'Can’t reach the backend',
  timeout: 'The request timed out',
  http: 'The backend returned an error',
  parse: 'Unexpected response from the backend',
  validation: 'Nothing to debug yet',
  unknown: 'Something went wrong',
};

function EmptyState() {
  const steps = [
    { Icon: CodeIcon, title: 'Run the original code', text: 'Your script is executed so the real error can be captured.' },
    { Icon: SearchIcon, title: 'Diagnose the root cause', text: 'The agent reads the failure and explains what went wrong.' },
    { Icon: ShieldCheckIcon, title: 'Fix and verify', text: 'The corrected code is run and checked against test cases.' },
  ];
  return (
    <section className="card empty">
      <div className="empty-icon">
        <BugIcon size={28} />
      </div>
      <h2>Ready to debug</h2>
      <p className="muted">
        Paste Python code on the left (or load a sample) and press <strong>Debug Code</strong>. Results from the agent will appear here.
      </p>
      <ol className="steps">
        {steps.map(({ Icon, title, text }, i) => (
          <li key={title}>
            <span className="step-num">{i + 1}</span>
            <div>
              <div className="step-title">
                <Icon size={14} /> {title}
              </div>
              <div className="muted small">{text}</div>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}

function LoadingPanel({ elapsedMs }) {
  return (
    <section className="card loading" aria-live="polite">
      <div className="loading-head">
        <SpinnerIcon size={20} />
        <div>
          <h2>Debugging your code…</h2>
          <p className="muted small">
            The agent is running, diagnosing, fixing and verifying your code. This can take a while. · {(elapsedMs / 1000).toFixed(0)}s elapsed
          </p>
        </div>
      </div>
      <div className="progress" aria-hidden="true">
        <span />
      </div>
      <div className="skeletons" aria-hidden="true">
        <div className="skeleton" style={{ width: '38%' }} />
        <div className="skeleton" style={{ width: '92%' }} />
        <div className="skeleton" style={{ width: '81%' }} />
        <div className="skeleton" style={{ width: '64%' }} />
      </div>
    </section>
  );
}

function ErrorPanel({ error, onRetry }) {
  return (
    <section className="card error-card" role="alert">
      <div className="error-head">
        <AlertIcon size={22} />
        <div>
          <h2>{ERROR_TITLES[error.kind] || ERROR_TITLES.unknown}</h2>
          <p className="error-msg">{error.message}</p>
        </div>
      </div>
      {error.hint && <p className="error-hint">{error.hint}</p>}
      {error.detail && (
        <details className="raw">
          <summary>Technical details</summary>
          <pre className="term term-err">{error.detail}</pre>
        </details>
      )}
      {error.kind !== 'validation' && (
        <div className="error-actions">
          <button type="button" className="btn btn-secondary" onClick={onRetry}>
            Try again
          </button>
        </div>
      )}
    </section>
  );
}

export default function App() {
  const [code, setCode] = useState(SAMPLES[0].code);
  const [status, setStatus] = useState('idle'); // idle | loading | success | error
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [submitted, setSubmitted] = useState('');
  const [duration, setDuration] = useState(null);
  const [elapsed, setElapsed] = useState(0);

  const controllerRef = useRef(null);
  const resultsRef = useRef(null);
  const loading = status === 'loading';

  useEffect(() => {
    if (!loading) return undefined;
    const start = Date.now();
    setElapsed(0);
    const id = setInterval(() => setElapsed(Date.now() - start), 250);
    return () => clearInterval(id);
  }, [loading]);

  const run = useCallback(async () => {
    if (controllerRef.current) return;

    if (!code.trim()) {
      setData(null);
      setError(new ApiError('The editor is empty. Paste some Python code or load a sample, then try again.', { kind: 'validation' }));
      setStatus('error');
      return;
    }

    const controller = new AbortController();
    controllerRef.current = controller;
    setStatus('loading');
    setError(null);
    setData(null);

    if (window.matchMedia('(max-width: 1099px)').matches) {
      resultsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }

    const started = performance.now();
    try {
      const result = await debugCode(code, { signal: controller.signal });
      setSubmitted(code);
      setData(result);
      setDuration(performance.now() - started);
      setStatus('success');
    } catch (err) {
      if (err instanceof ApiError && err.kind === 'cancelled') {
        setStatus('idle');
      } else {
        setError(err instanceof ApiError ? err : new ApiError(err?.message || 'Unexpected error.', { kind: 'unknown' }));
        setStatus('error');
      }
    } finally {
      controllerRef.current = null;
    }
  }, [code]);

  const cancel = useCallback(() => controllerRef.current?.abort(), []);

  return (
    <div className="app">
      <header className="topbar">
        <div className="topbar-inner">
          <div className="brand">
            <span className="brand-logo">
              <BugIcon size={20} />
            </span>
            <div>
              <div className="brand-name">Bug Detective</div>
              <div className="brand-sub">Autonomous Python Debugging Agent</div>
            </div>
          </div>
          <div className="endpoint" title="Backend endpoint">
            <span className="method">POST</span>
            <span className="url">{API_LABEL}</span>
          </div>
        </div>
      </header>

      <main className="shell">
        <div className="layout">
          <div className="editor-col">
            <CodeEditor code={code} onChange={setCode} onRun={run} onCancel={cancel} loading={loading} />
          </div>

          <div className="results-col" ref={resultsRef}>
            {status === 'idle' && <EmptyState />}
            {status === 'loading' && <LoadingPanel elapsedMs={elapsed} />}
            {status === 'error' && error && <ErrorPanel error={error} onRetry={run} />}
            {status === 'success' && data && <Results data={data} submittedCode={submitted} durationMs={duration} />}
          </div>
        </div>
      </main>
    </div>
  );
}
