// Line-level diff: returns the set of line indexes in `corrected` that do not
// appear (in order) in `original`. Used to highlight what the agent changed.
// Returns null if the inputs are too large to diff cheaply.

export function changedLineIndexes(original, corrected) {
  const a = String(original ?? '').replace(/\r\n/g, '\n').split('\n').map((s) => s.trimEnd());
  const b = String(corrected ?? '').replace(/\r\n/g, '\n').split('\n').map((s) => s.trimEnd());
  const n = a.length;
  const m = b.length;
  if (n * m > 400000) return null;

  const dp = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }

  const kept = new Set();
  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    if (a[i] === b[j]) {
      kept.add(j);
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      i++;
    } else {
      j++;
    }
  }

  const changed = new Set();
  for (let k = 0; k < m; k++) {
    if (!kept.has(k) && b[k].trim() !== '') changed.add(k);
  }
  return changed;
}
