// Turns the backend's /debug JSON into a predictable "view" for the UI.
//
// Expected response fields:
//   success, report, corrected_code, explanation, test_results,
//   verification_status, original_execution, final_execution
//
// The backend may encode some of these as plain strings, arrays or objects, so
// each field is normalised defensively. Nothing here invents data: if a field is
// missing or empty, the UI shows an explicit "not provided" state.

export const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

export function humanize(key) {
  const s = String(key)
    .replace(/[_-]+/g, ' ')
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .trim();
  return s.charAt(0).toUpperCase() + s.slice(1).toLowerCase();
}

export function toDisplay(v) {
  if (v === null || v === undefined) return '';
  if (typeof v === 'string') return v;
  if (typeof v === 'number' || typeof v === 'boolean') return String(v);
  if (Array.isArray(v) && v.every((x) => ['string', 'number', 'boolean'].includes(typeof x))) {
    return v.map(String).join('\n');
  }
  try {
    return JSON.stringify(v, null, 2);
  } catch {
    return String(v);
  }
}

const isPresent = (v) => v !== undefined && v !== null && v !== '';

function pick(obj, keys) {
  if (!isObj(obj)) return undefined;
  for (const k of keys) if (isPresent(obj[k])) return obj[k];
  return undefined;
}

// Like pick(), but returns display text and ignores booleans.
function pickText(obj, keys) {
  if (!isObj(obj)) return '';
  for (const k of keys) {
    const v = obj[k];
    if (isPresent(v) && typeof v !== 'boolean') return toDisplay(v);
  }
  return '';
}

/* ------------------------------------------------------------------ */
/* corrected_code                                                      */
/* ------------------------------------------------------------------ */

export function cleanCode(raw) {
  let text = toDisplay(raw);
  const fenced = text.match(/^\s*```[a-zA-Z0-9_+-]*\r?\n([\s\S]*?)\r?\n?```\s*$/);
  if (fenced) text = fenced[1];
  return text.replace(/\s+$/, '');
}

/* ------------------------------------------------------------------ */
/* report                                                              */
/* ------------------------------------------------------------------ */

const SUMMARY_KEYS = ['bug_summary', 'bugSummary', 'summary', 'bug', 'issue', 'error_summary', 'problem', 'description', 'title'];
const CAUSE_KEYS = ['root_cause', 'rootCause', 'cause', 'reason'];
const FIX_KEYS = ['fix', 'fix_applied', 'fix_summary', 'solution', 'resolution', 'how_fixed'];

const REPORT_LABEL =
  /^(bug summary|summary|bug|bug type|issue|error|error summary|problem|root cause|cause|cause of (?:the )?bug|fix|fix applied|the fix|solution|resolution|how (?:it was )?fixed|impact|severity|location|affected (?:code|lines?))$/i;

function parseReportText(text) {
  const sections = [];
  let current = null;
  const preamble = [];

  for (const rawLine of text.split(/\r?\n/)) {
    const trimmed = rawLine.trim();
    const stripped = trimmed
      .replace(/^#{1,6}\s*/, '')
      .replace(/^(?:[-*•]\s+|\d+[.)]\s+)/, '')
      .replace(/\*\*|__/g, '')
      .trim();

    const labelled = stripped.match(/^([A-Za-z][A-Za-z /_-]{1,40}?)\s*:\s*(.*)$/);
    if (labelled && REPORT_LABEL.test(labelled[1].trim())) {
      current = { label: labelled[1].trim(), lines: labelled[2] ? [labelled[2]] : [] };
      sections.push(current);
    } else if (/^(#|\*\*)/.test(trimmed) && REPORT_LABEL.test(stripped.replace(/:$/, ''))) {
      current = { label: stripped.replace(/:$/, ''), lines: [] };
      sections.push(current);
    } else if (current) {
      current.lines.push(rawLine);
    } else {
      preamble.push(rawLine);
    }
  }

  const result = { summary: '', rootCause: '', fix: '', extras: [] };
  const join = (a, b) => [a, b].filter(Boolean).join('\n\n');

  for (const s of sections) {
    const body = s.lines.join('\n').trim();
    if (!body) continue;
    if (/cause/i.test(s.label)) result.rootCause = join(result.rootCause, body);
    else if (/summary|^bug$|^issue$|^error$|^problem$/i.test(s.label)) result.summary = join(result.summary, body);
    else if (/fix|solution|resolution/i.test(s.label)) result.fix = join(result.fix, body);
    else result.extras.push({ label: humanize(s.label), text: body });
  }

  const pre = preamble.join('\n').trim();
  if (!sections.length) result.summary = text.trim();
  else if (pre && !result.summary) result.summary = pre;
  else if (pre) result.extras.unshift({ label: 'Notes', text: pre });
  return result;
}

export function normalizeReport(report) {
  if (!isPresent(report)) return null;
  if (typeof report === 'string') return parseReportText(report);

  if (isObj(report)) {
    const used = new Set();
    const take = (keys) => {
      for (const k of keys) {
        if (isPresent(report[k])) {
          used.add(k);
          return toDisplay(report[k]);
        }
      }
      return '';
    };
    const summary = take(SUMMARY_KEYS);
    const rootCause = take(CAUSE_KEYS);
    const fix = take(FIX_KEYS);
    // These are rendered in their own UI sections; do not duplicate large
    // code/test payloads inside the bug-report card.
    const separatelyRendered = new Set([
      'corrected_code', 'correctedCode', 'explanation',
      'test_cases', 'testCases', 'test_results', 'testResults',
      'verification_status', 'verificationStatus',
      'execution_output', 'execution_error',
    ]);
    const extras = Object.entries(report)
      .filter(([k, v]) => !used.has(k) && !separatelyRendered.has(k) && isPresent(v))
      .map(([k, v]) => ({ label: humanize(k), text: toDisplay(v) }));
    return { summary, rootCause, fix, extras };
  }
  return { summary: toDisplay(report), rootCause: '', fix: '', extras: [] };
}

/* ------------------------------------------------------------------ */
/* explanation -> bullet points                                        */
/* ------------------------------------------------------------------ */

export function toBullets(value) {
  if (!isPresent(value)) return [];
  if (Array.isArray(value)) return value.flatMap(toBullets);
  if (isObj(value)) {
    return Object.entries(value)
      .filter(([, v]) => isPresent(v))
      .map(([k, v]) => `${humanize(k)}: ${toDisplay(v).replace(/\s*\n\s*/g, ' ')}`);
  }
  const text = String(value).trim();
  if (!text) return [];

  const lines = text
    .split(/\r?\n/)
    .map((l) => l.replace(/^\s*(?:[-*•·]|\d+[.)])\s+/, '').trim())
    .filter((l) => l && !/^(explanation|changes|what changed|summary)\s*:?$/i.test(l));

  if (lines.length > 1) return lines;
  return (lines[0] || '')
    .split(/(?<=[.!?])\s+(?=[A-Z0-9`"'(])/)
    .map((s) => s.trim())
    .filter(Boolean);
}

/* ------------------------------------------------------------------ */
/* test_results                                                        */
/* ------------------------------------------------------------------ */

export function classifyStatus(v) {
  if (typeof v === 'boolean') return v ? 'pass' : 'fail';
  if (typeof v === 'number') return v === 1 ? 'pass' : v === 0 ? 'fail' : 'unknown';
  if (typeof v !== 'string') return 'unknown';
  const s = v.trim().replace(/[_-]+/g, ' ');
  if (!s) return 'unknown';
  if (/\b(fail(?:ed|s|ure|ures)?|error(?:ed)?|false|incorrect|wrong|not\s+(?:ok|pass(?:ed)?|verified))\b|✗|❌/i.test(s)) return 'fail';
  if (/\b(pass(?:ed|es)?|ok|success(?:ful)?|true|correct|verified)\b|✓|✅/i.test(s)) return 'pass';
  return 'unknown';
}

function normalizeCase(item, index, fallbackName) {
  const base = { name: fallbackName || `Test ${index + 1}`, status: 'unknown', input: '', expected: '', actual: '', message: '' };

  if (typeof item === 'string') {
    const name =
      item
        .replace(/^\s*[[(]?\s*(?:pass(?:ed)?|fail(?:ed)?|ok|error)\s*[\])]?\s*[:\-–]?\s*/i, '')
        .replace(/\s*[-–:]\s*(?:pass(?:ed)?|fail(?:ed)?)\s*$/i, '')
        .trim() || item;
    return { ...base, name: fallbackName || name, status: classifyStatus(item) };
  }
  if (typeof item === 'boolean') return { ...base, status: item ? 'pass' : 'fail' };
  if (!isObj(item)) return { ...base, name: toDisplay(item) || base.name };

  const name = toDisplay(
    pick(item, ['name', 'test_name', 'testName', 'test', 'title', 'description', 'case', 'label', 'id']) ?? base.name,
  );

  let statusRaw = pick(item, ['status', 'outcome', 'verdict', 'passed', 'pass', 'success', 'ok', 'is_pass']);
  let actualRaw = pick(item, ['actual', 'actual_output', 'actual_result', 'got', 'returned', 'output', 'result_value']);
  if (statusRaw === undefined && item.result !== undefined) {
    if (classifyStatus(item.result) !== 'unknown') statusRaw = item.result;
    else actualRaw = actualRaw ?? item.result;
  }

  return {
    name,
    status: classifyStatus(statusRaw),
    input: toDisplay(pick(item, ['input', 'inputs', 'args', 'arguments', 'given', 'params']) ?? ''),
    expected: toDisplay(pick(item, ['expected', 'expected_output', 'expected_result', 'expect']) ?? ''),
    actual: toDisplay(actualRaw ?? ''),
    message: toDisplay(pick(item, ['error', 'message', 'reason', 'details', 'traceback', 'stderr', 'failure']) ?? ''),
  };
}

function parseTestText(text) {
  const out = { cases: [], summary: '', rawText: '' };
  const summaryLines = [];

  for (const line of text.split(/\r?\n/)) {
    const t = line.trim();
    if (!t) continue;
    if (/^=+.*=+$/.test(t) || /^\d+\s+(?:passed|failed|errors?)/i.test(t) || /^(?:ran|total|summary)\b/i.test(t)) {
      summaryLines.push(t.replace(/^=+\s*|\s*=+$/g, ''));
      continue;
    }
    const status = classifyStatus(t);
    if (status === 'unknown') continue;
    out.cases.push(normalizeCase(t, out.cases.length));
  }

  out.summary = summaryLines.join(' · ');
  if (!out.cases.length) out.rawText = text.trim();
  return out;
}

function summaryFromObject(obj, skipKey) {
  const parts = [];
  for (const [k, v] of Object.entries(obj)) {
    if (k === skipKey) continue;
    if (['string', 'number', 'boolean'].includes(typeof v) && isPresent(v)) parts.push(`${humanize(k)}: ${v}`);
  }
  return parts.join(' · ');
}

export function normalizeTests(tr) {
  const out = { cases: [], summary: '', rawText: '' };
  if (!isPresent(tr)) return out;

  if (typeof tr === 'string') return parseTestText(tr);

  if (Array.isArray(tr)) {
    out.cases = tr.map((t, i) => normalizeCase(t, i));
    return out;
  }

  if (isObj(tr)) {
    const listKey = ['tests', 'test_cases', 'testCases', 'cases', 'results', 'details', 'test_results', 'items'].find((k) =>
      Array.isArray(tr[k]),
    );
    if (listKey) {
      out.cases = tr[listKey].map((t, i) => normalizeCase(t, i));
      out.summary = summaryFromObject(tr, listKey);
      return out;
    }

    const entries = Object.entries(tr);
    const looksLikeCases =
      entries.length > 0 &&
      entries.every(
        ([, v]) =>
          typeof v === 'boolean' ||
          (typeof v === 'string' && classifyStatus(v) !== 'unknown') ||
          (isObj(v) && ['status', 'passed', 'result', 'outcome', 'success', 'ok'].some((k) => k in v)),
      );
    if (looksLikeCases) {
      out.cases = entries.map(([k, v], i) => normalizeCase(v, i, k));
      return out;
    }

    const textKey = ['output', 'stdout', 'log', 'text', 'raw'].find((k) => typeof tr[k] === 'string' && tr[k].trim());
    if (textKey) {
      const parsed = parseTestText(tr[textKey]);
      parsed.summary = [summaryFromObject(tr, textKey), parsed.summary].filter(Boolean).join(' · ');
      return parsed;
    }

    out.summary = summaryFromObject(tr, null);
    if (!out.summary) out.rawText = toDisplay(tr);
    return out;
  }

  out.rawText = toDisplay(tr);
  return out;
}

/* ------------------------------------------------------------------ */
/* original_execution / final_execution                                */
/* ------------------------------------------------------------------ */

const STDOUT_KEYS = ['stdout', 'output', 'out', 'std_out', 'result'];
const STDERR_KEYS = ['stderr', 'traceback', 'error', 'exception', 'error_message', 'std_err', 'err'];
const EXIT_KEYS = ['returncode', 'return_code', 'exit_code', 'exitcode', 'exit_status', 'code'];

export function normalizeExecution(ex) {
  if (!isPresent(ex)) return null;

  if (typeof ex === 'string') {
    const looksLikeError = /Traceback \(most recent call last\)|^\s*\w*Error\b|Exception\b/m.test(ex);
    return { stdout: looksLikeError ? '' : ex, stderr: looksLikeError ? ex : '', exitCode: null, success: null, timedOut: false };
  }

  if (!isObj(ex)) return { stdout: toDisplay(ex), stderr: '', exitCode: null, success: null, timedOut: false };

  let stdout = pickText(ex, STDOUT_KEYS);
  const stderr = pickText(ex, STDERR_KEYS);

  const exitRaw = pick(ex, EXIT_KEYS);
  const exitNum = isPresent(exitRaw) && Number.isFinite(Number(exitRaw)) ? Number(exitRaw) : null;

  let success = null;
  for (const k of ['success', 'ok', 'passed']) {
    if (typeof ex[k] === 'boolean') {
      success = ex[k];
      break;
    }
  }
  const timedOut = Boolean(ex.timed_out ?? ex.timeout ?? ex.timedOut);

  // Unknown shape: fall back to showing the raw object rather than nothing.
  if (!stdout && !stderr && exitNum === null && success === null) stdout = toDisplay(ex);

  return { stdout, stderr, exitCode: exitNum, success, timedOut };
}

export function execOk(ex) {
  if (!ex) return null;
  if (typeof ex.success === 'boolean') return ex.success;
  if (typeof ex.exitCode === 'number') return ex.exitCode === 0;
  if (ex.timedOut) return false;
  if (ex.stderr) return false;
  return ex.stdout ? true : null;
}

/* ------------------------------------------------------------------ */
/* verification_status                                                 */
/* ------------------------------------------------------------------ */

function classifyVerification(s) {
  if (!s) return 'unknown';
  const t = String(s).replace(/[_-]+/g, ' ');
  if (/\b(un\s?verified|not\s+(?:fully\s+)?(?:verified|fixed|passed|successful)|fail(?:ed|ure|s)?|error|unsuccessful|incorrect|invalid|rejected|unfixed)\b/i.test(t)) return 'failed';
  if (/\b(partial(?:ly)?|some|mixed|incomplete)\b/i.test(t)) return 'partial';
  if (/\b(verified|pass(?:ed|es)?|success(?:ful(?:ly)?)?|fixed|correct|valid|ok|resolved|confirmed)\b/i.test(t)) return 'verified';
  return 'unknown';
}

export function normalizeVerification(vs, data) {
  let label = '';
  let detail = '';
  let flag = null;

  if (isObj(vs)) {
    label = pickText(vs, ['status', 'state', 'verdict', 'result', 'label']);
    detail = pickText(vs, ['message', 'details', 'reason', 'summary', 'explanation']);
    for (const k of ['verified', 'passed', 'success', 'ok']) {
      if (typeof vs[k] === 'boolean') {
        flag = vs[k];
        break;
      }
    }
  } else if (typeof vs === 'boolean') {
    flag = vs;
  } else if (isPresent(vs)) {
    label = toDisplay(vs);
  }

  let state = 'unknown';
  if (flag !== null) state = flag ? 'verified' : 'failed';
  const fromText = classifyVerification(label);
  if (fromText !== 'unknown') state = fromText;

  let inferred = false;
  if (state === 'unknown' && !isPresent(vs) && typeof data?.success === 'boolean') {
    state = data.success ? 'verified' : 'failed';
    inferred = true;
  }
  return { state, label, detail, inferred };
}

/* ------------------------------------------------------------------ */
/* Everything together                                                 */
/* ------------------------------------------------------------------ */

export function countTests(cases) {
  const pass = cases.filter((c) => c.status === 'pass').length;
  const fail = cases.filter((c) => c.status === 'fail').length;
  return { total: cases.length, pass, fail, unknown: cases.length - pass - fail };
}

export function buildView(data) {
  const d = isObj(data) ? data : {};
  return {
    success: typeof d.success === 'boolean' ? d.success : null,
    report: normalizeReport(d.report),
    // The current FastAPI response nests these fields under `report`.
    // Keep top-level fallbacks for compatibility with earlier API versions.
    correctedCode: cleanCode(d.corrected_code ?? d.correctedCode ?? d.report?.corrected_code ?? d.report?.correctedCode),
    bullets: toBullets(d.explanation ?? d.report?.explanation),
    tests: normalizeTests(d.test_results ?? d.testResults ?? d.report?.test_results ?? d.report?.testResults ?? d.report?.test_cases ?? d.report?.testCases),
    verification: normalizeVerification(d.verification_status ?? d.verificationStatus ?? d.report?.verification_status ?? d.report?.verificationStatus, d),
    original: normalizeExecution(d.original_execution ?? d.originalExecution),
    final: normalizeExecution(d.final_execution ?? d.finalExecution),
  };
}
