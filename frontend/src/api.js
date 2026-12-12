// Backend integration for the FastAPI service.
//
// Default: call "/api/debug" and let the Vite dev server proxy it to
// http://127.0.0.1:8000/debug (see vite.config.js) so no CORS setup is needed.
// Set VITE_API_URL=http://127.0.0.1:8000 to call the backend directly.

const ENV_BASE = import.meta.env.VITE_API_URL;
const BASE = (ENV_BASE ? ENV_BASE : '/api').replace(/\/+$/, '');

export const API_LABEL = ENV_BASE ? `${BASE}/debug` : 'http://127.0.0.1:8000/debug';

const DEFAULT_TIMEOUT_MS = 5 * 60 * 1000;

export class ApiError extends Error {
  constructor(message, { kind = 'unknown', status = null, detail = '', hint = '' } = {}) {
    super(message);
    this.name = 'ApiError';
    this.kind = kind; // network | timeout | http | parse | cancelled | validation | unknown
    this.status = status;
    this.detail = detail;
    this.hint = hint;
  }
}

// FastAPI errors look like {"detail": "msg"} or {"detail": [{loc, msg, type}, ...]}.
function extractDetail(data, rawText) {
  if (data && typeof data === 'object') {
    const d = data.detail ?? data.error ?? data.message;
    if (typeof d === 'string') return d;
    if (Array.isArray(d)) {
      return d
        .map((item) => {
          if (typeof item === 'string') return item;
          const where = Array.isArray(item?.loc) ? item.loc.join('.') : '';
          return [where, item?.msg].filter(Boolean).join(': ') || JSON.stringify(item);
        })
        .join('\n');
    }
    if (d && typeof d === 'object') return JSON.stringify(d, null, 2);
  }
  return (rawText || '').trim().slice(0, 2000);
}

export async function debugCode(code, { signal, timeoutMs = DEFAULT_TIMEOUT_MS } = {}) {
  const controller = new AbortController();
  let timedOut = false;
  let cancelled = false;

  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);

  const onExternalAbort = () => {
    cancelled = true;
    controller.abort();
  };
  if (signal) {
    if (signal.aborted) onExternalAbort();
    else signal.addEventListener('abort', onExternalAbort, { once: true });
  }

  let response;
  try {
    response = await fetch(`${BASE}/debug`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ code }),
      signal: controller.signal,
    });
  } catch (err) {
    clearTimeout(timer);
    signal?.removeEventListener('abort', onExternalAbort);
    if (cancelled) throw new ApiError('Request cancelled.', { kind: 'cancelled' });
    if (timedOut) {
      throw new ApiError(`The backend did not respond within ${Math.round(timeoutMs / 1000)} seconds.`, {
        kind: 'timeout',
        hint: 'The agent may still be working on a hard bug. Try again, or check the backend logs.',
      });
    }
    throw new ApiError('Could not connect to the Bug Detective backend.', {
      kind: 'network',
      detail: err?.message || '',
      hint:
        'Make sure the FastAPI server is running at http://127.0.0.1:8000 (for example: uvicorn main:app --reload). ' +
        'If you set VITE_API_URL to call the backend directly, CORS must be enabled for this origin.',
    });
  }

  try {
    const text = await response.text();
    let data = null;
    try {
      data = text ? JSON.parse(text) : null;
    } catch {
      data = null;
    }

    if (!response.ok) {
      const detail = extractDetail(data, text);
      // Vite's proxy answers with an empty 500/502/504 when the backend is not reachable.
      const proxyDown = [500, 502, 503, 504].includes(response.status) && !detail;
      throw new ApiError(
        proxyDown
          ? 'The backend is not responding.'
          : `The backend returned an error (HTTP ${response.status}${response.statusText ? ` ${response.statusText}` : ''}).`,
        {
          kind: proxyDown ? 'network' : 'http',
          status: response.status,
          detail,
          hint: proxyDown
            ? 'Make sure the FastAPI server is running at http://127.0.0.1:8000.'
            : response.status === 422
              ? 'The backend rejected the request body. It expects JSON like {"code": "..."}.'
              : '',
        },
      );
    }

    if (data === null || typeof data !== 'object' || Array.isArray(data)) {
      throw new ApiError('The backend returned a response that is not a JSON object.', {
        kind: 'parse',
        detail: text.slice(0, 2000),
      });
    }
    return data;
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', onExternalAbort);
  }
}
