import { useMemo, useState } from 'react';
import { buildView, countTests, execOk } from '../lib/normalize.js';
import { changedLineIndexes } from '../lib/diff.js';
import CodeBlock from './CodeBlock.jsx';
import { CopyButton, DownloadButton } from './Buttons.jsx';
import {
  AlertIcon,
  BugIcon,
  CheckIcon,
  ClockIcon,
  CodeIcon,
  FlaskIcon,
  LightbulbIcon,
  ShieldCheckIcon,
  TerminalIcon,
  XIcon,
} from './Icons.jsx';

/* ---------- small building blocks ---------- */

function Card({ icon, title, subtitle, actions, className = '', children }) {
  return (
    <section className={`card ${className}`}>
      <header className="card-head">
        <div className="card-title">
          {icon}
          <h2>{title}</h2>
          {subtitle && <span className="card-sub">{subtitle}</span>}
        </div>
        {actions && <div className="card-actions">{actions}</div>}
      </header>
      <div className="card-body">{children}</div>
    </section>
  );
}

const Chip = ({ tone = 'neutral', children }) => <span className={`chip chip-${tone}`}>{children}</span>;

const NotProvided = ({ children = 'Not provided in the response.' }) => <p className="muted">{children}</p>;

function formatDuration(ms) {
  if (ms == null) return '';
  return ms < 1000 ? `${Math.round(ms)} ms` : `${(ms / 1000).toFixed(1)} s`;
}

/* ---------- verification banner ---------- */

const BANNER = {
  verified: { cls: 'ok', title: 'Fix verified', Icon: ShieldCheckIcon },
  failed: { cls: 'bad', title: 'Verification failed', Icon: AlertIcon },
  partial: { cls: 'warn', title: 'Partially verified', Icon: AlertIcon },
  unknown: { cls: 'neutral', title: 'Verification status', Icon: ShieldCheckIcon },
};

function VerificationBanner({ view, durationMs }) {
  const v = view.verification;
  const meta = BANNER[v.state];
  const counts = countTests(view.tests.cases);
  const origOk = execOk(view.original);
  const finalOk = execOk(view.final);

  return (
    <section className={`banner banner-${meta.cls}`}>
      <div className="banner-icon">
        <meta.Icon size={22} />
      </div>
      <div className="banner-main">
        <div className="banner-kicker">Overall verification</div>
        <div className="banner-title">{meta.title}</div>
        {v.detail && <p className="banner-text">{v.detail}</p>}
        {v.inferred && <p className="banner-text">No verification_status was returned; this is based on the response’s success flag.</p>}
      </div>
      <div className="banner-chips">
        {v.label && <Chip tone={meta.cls}>Status: {v.label}</Chip>}
        {counts.total > 0 && (
          <Chip tone={counts.fail > 0 ? 'bad' : counts.pass === counts.total ? 'ok' : 'neutral'}>
            {counts.pass}/{counts.total} tests passed
          </Chip>
        )}
        {origOk !== null && <Chip tone={origOk ? 'ok' : 'bad'}>Original code {origOk ? 'ran OK' : 'failed'}</Chip>}
        {finalOk !== null && <Chip tone={finalOk ? 'ok' : 'bad'}>Corrected code {finalOk ? 'ran OK' : 'failed'}</Chip>}
        {view.success !== null && <Chip tone={view.success ? 'ok' : 'bad'}>success: {String(view.success)}</Chip>}
        {durationMs != null && (
          <Chip>
            <ClockIcon size={12} /> {formatDuration(durationMs)}
          </Chip>
        )}
      </div>
    </section>
  );
}

/* ---------- bug summary / root cause ---------- */

function TextBlock({ children }) {
  return <p className="prose">{children}</p>;
}

function BugSummary({ report }) {
  if (!report) {
    return (
      <Card icon={<BugIcon size={18} />} title="Bug report">
        <NotProvided>The response did not include a report.</NotProvided>
      </Card>
    );
  }
  return (
    <Card icon={<BugIcon size={18} />} title="Bug report">
      <div className="split">
        <div className="callout callout-bug">
          <div className="callout-label">Bug summary</div>
          {report.summary ? <TextBlock>{report.summary}</TextBlock> : <NotProvided />}
        </div>
        <div className="callout callout-cause">
          <div className="callout-label">Root cause</div>
          {report.rootCause ? <TextBlock>{report.rootCause}</TextBlock> : <NotProvided />}
        </div>
      </div>
      {(report.fix || report.extras.length > 0) && (
        <dl className="kv">
          {report.fix && (
            <div>
              <dt>Fix applied</dt>
              <dd>{report.fix}</dd>
            </div>
          )}
          {report.extras.map((x) => (
            <div key={x.label}>
              <dt>{x.label}</dt>
              <dd>{x.text}</dd>
            </div>
          ))}
        </dl>
      )}
    </Card>
  );
}

/* ---------- tests ---------- */

function StatusPill({ status }) {
  if (status === 'pass')
    return (
      <span className="pill pill-pass">
        <CheckIcon size={12} /> PASS
      </span>
    );
  if (status === 'fail')
    return (
      <span className="pill pill-fail">
        <XIcon size={12} /> FAIL
      </span>
    );
  return <span className="pill pill-unknown">N/A</span>;
}

function TestCase({ test }) {
  const details = [
    ['Input', test.input],
    ['Expected', test.expected],
    ['Actual', test.actual],
    ['Message', test.message],
  ].filter(([, v]) => v);

  return (
    <li className={`test test-${test.status}`}>
      <div className="test-head">
        <StatusPill status={test.status} />
        <span className="test-name">{test.name}</span>
      </div>
      {details.length > 0 && (
        <dl className="test-details">
          {details.map(([k, v]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd>
                <code>{v}</code>
              </dd>
            </div>
          ))}
        </dl>
      )}
    </li>
  );
}

function Tests({ tests }) {
  const counts = countTests(tests.cases);
  const has = tests.cases.length > 0;
  const pct = (n) => (counts.total ? (n / counts.total) * 100 : 0);

  return (
    <Card
      icon={<FlaskIcon size={18} />}
      title="Test cases"
      subtitle={has ? `${counts.pass}/${counts.total} passed` : undefined}
      className="card-tests"
    >
      {has && (
        <div className="meter" role="img" aria-label={`${counts.pass} passed, ${counts.fail} failed`}>
          <span className="meter-pass" style={{ width: `${pct(counts.pass)}%` }} />
          <span className="meter-fail" style={{ width: `${pct(counts.fail)}%` }} />
        </div>
      )}
      {tests.summary && <p className="muted small">{tests.summary}</p>}
      {has && (
        <ul className="tests">
          {tests.cases.map((t, i) => (
            <TestCase key={i} test={t} />
          ))}
        </ul>
      )}
      {!has && tests.rawText && <pre className="term">{tests.rawText}</pre>}
      {!has && !tests.rawText && !tests.summary && <NotProvided>The response did not include test results.</NotProvided>}
    </Card>
  );
}

/* ---------- explanation ---------- */

function Explanation({ bullets }) {
  return (
    <Card icon={<LightbulbIcon size={18} />} title="AI explanation" className="card-explain">
      {bullets.length ? (
        <ul className="bullets">
          {bullets.map((b, i) => (
            <li key={i}>{b}</li>
          ))}
        </ul>
      ) : (
        <NotProvided>The response did not include an explanation.</NotProvided>
      )}
    </Card>
  );
}

/* ---------- executions ---------- */

function ExecutionCard({ title, kind, exec }) {
  const ok = execOk(exec);
  const tone = ok === null ? 'neutral' : ok ? 'ok' : 'bad';
  const blocks = [];
  if (exec) {
    const err = exec.stderr && { label: 'stderr', text: exec.stderr, tone: 'err' };
    const out = exec.stdout && { label: 'stdout', text: exec.stdout, tone: 'out' };
    (kind === 'original' ? [err, out] : [out, err]).filter(Boolean).forEach((b) => blocks.push(b));
  }

  return (
    <Card
      icon={<TerminalIcon size={18} />}
      title={title}
      className={`card-exec card-exec-${kind}`}
      actions={
        exec && (
          <>
            {exec.timedOut && <Chip tone="bad">timed out</Chip>}
            {typeof exec.exitCode === 'number' && <Chip>exit {exec.exitCode}</Chip>}
            {ok !== null && <Chip tone={tone}>{ok ? 'Succeeded' : 'Failed'}</Chip>}
          </>
        )
      }
    >
      {!exec && <NotProvided>The response did not include this execution result.</NotProvided>}
      {exec && blocks.length === 0 && <p className="muted">The program produced no output.</p>}
      {blocks.map((b) => (
        <div key={b.label} className="term-wrap">
          <div className="term-label">{b.label}</div>
          <pre className={`term term-${b.tone}`}>{b.text}</pre>
        </div>
      ))}
    </Card>
  );
}

/* ---------- raw JSON ---------- */

function RawResponse({ data }) {
  const text = useMemo(() => JSON.stringify(data, null, 2), [data]);
  return (
    <details className="raw">
      <summary>Raw API response</summary>
      <div className="raw-actions">
        <CopyButton text={text} label="Copy JSON" />
      </div>
      <pre className="term">{text}</pre>
    </details>
  );
}

/* ---------- main ---------- */

export default function Results({ data, submittedCode, durationMs }) {
  const view = useMemo(() => buildView(data), [data]);
  const [showChanges, setShowChanges] = useState(true);

  const changed = useMemo(
    () => (view.correctedCode ? changedLineIndexes(submittedCode, view.correctedCode) : null),
    [submittedCode, view.correctedCode],
  );

  return (
    <div className="results">
      <VerificationBanner view={view} durationMs={durationMs} />
      <BugSummary report={view.report} />

      <Card
        icon={<CodeIcon size={18} />}
        title="Corrected code"
        subtitle={changed && changed.size > 0 && showChanges ? `${changed.size} changed ${changed.size === 1 ? 'line' : 'lines'}` : undefined}
        actions={
          view.correctedCode && (
            <>
              {changed && (
                <label className="toggle">
                  <input type="checkbox" checked={showChanges} onChange={(e) => setShowChanges(e.target.checked)} />
                  Highlight changes
                </label>
              )}
              <CopyButton text={view.correctedCode} />
              <DownloadButton text={view.correctedCode + '\n'} filename="corrected_code.py" label=".py" />
            </>
          )
        }
      >
        {view.correctedCode ? (
          <CodeBlock code={view.correctedCode} changedLines={showChanges ? changed : null} maxHeight="520px" />
        ) : (
          <NotProvided>The response did not include corrected code.</NotProvided>
        )}
      </Card>

      <div className="grid-2">
        <Explanation bullets={view.bullets} />
        <Tests tests={view.tests} />
      </div>

      <div className="grid-2">
        <ExecutionCard title="Original execution" kind="original" exec={view.original} />
        <ExecutionCard title="Corrected execution" kind="final" exec={view.final} />
      </div>

      <RawResponse data={data} />
    </div>
  );
}
