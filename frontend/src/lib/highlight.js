// Tiny Python tokenizer for read-only syntax highlighting.
// Returns an array of lines; each line is an array of { text, cls } tokens.

const KEYWORDS = new Set([
  'and', 'as', 'assert', 'async', 'await', 'break', 'class', 'continue', 'def', 'del', 'elif', 'else',
  'except', 'finally', 'for', 'from', 'global', 'if', 'import', 'in', 'is', 'lambda', 'nonlocal', 'not',
  'or', 'pass', 'raise', 'return', 'try', 'while', 'with', 'yield', 'match', 'case',
  'True', 'False', 'None', 'self', 'cls',
]);

const BUILTINS = new Set([
  'print', 'len', 'range', 'int', 'float', 'str', 'list', 'dict', 'set', 'tuple', 'bool', 'sum', 'min',
  'max', 'abs', 'sorted', 'enumerate', 'zip', 'map', 'filter', 'open', 'isinstance', 'type', 'input',
  'round', 'any', 'all', 'reversed', 'super', 'Exception', 'ValueError', 'TypeError', 'KeyError',
  'IndexError', 'ZeroDivisionError', 'AttributeError', 'RuntimeError',
]);

const TOKEN_RE =
  /(#[^\n]*)|("""[\s\S]*?(?:"""|$)|'''[\s\S]*?(?:'''|$)|[rRbBfFuU]{0,2}"(?:\\.|[^"\\\n])*"?|[rRbBfFuU]{0,2}'(?:\\.|[^'\\\n])*'?)|(\b\d[\d_]*(?:\.\d+)?(?:[eE][+-]?\d+)?\b)|([A-Za-z_]\w*)/g;

export function highlightLines(code) {
  const source = String(code ?? '');
  const lines = [[]];

  const push = (text, cls) => {
    text.split('\n').forEach((part, i) => {
      if (i > 0) lines.push([]);
      if (part) lines[lines.length - 1].push({ text: part, cls });
    });
  };

  let last = 0;
  let prevIdent = '';
  let m;
  TOKEN_RE.lastIndex = 0;
  while ((m = TOKEN_RE.exec(source)) !== null) {
    const [text, comment, str, num, ident] = m;
    if (text.length === 0) {
      TOKEN_RE.lastIndex++;
      continue;
    }
    if (m.index > last) push(source.slice(last, m.index), '');

    let cls = '';
    if (comment) cls = 'tok-comment';
    else if (str) cls = 'tok-str';
    else if (num) cls = 'tok-num';
    else if (ident) {
      if (KEYWORDS.has(ident)) cls = 'tok-kw';
      else if (prevIdent === 'def' || prevIdent === 'class') cls = 'tok-fn';
      else if (BUILTINS.has(ident)) cls = 'tok-bi';
      prevIdent = ident;
    }
    push(text, cls);
    last = m.index + text.length;
  }
  if (last < source.length) push(source.slice(last), '');

  // A trailing newline should not render as an extra empty row.
  if (lines.length > 1 && lines[lines.length - 1].length === 0) lines.pop();
  return lines;
}
