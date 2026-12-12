import { useEffect, useRef, useState } from 'react';
import { CheckIcon, CopyIcon, DownloadIcon } from './Icons.jsx';

async function copyToClipboard(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const el = document.createElement('textarea');
    el.value = text;
    el.setAttribute('readonly', '');
    el.style.position = 'fixed';
    el.style.opacity = '0';
    document.body.appendChild(el);
    el.select();
    let ok = false;
    try {
      ok = document.execCommand('copy');
    } catch {
      ok = false;
    }
    document.body.removeChild(el);
    return ok;
  }
}

export function CopyButton({ text, label = 'Copy' }) {
  const [done, setDone] = useState(false);
  const timer = useRef(null);
  useEffect(() => () => clearTimeout(timer.current), []);

  const onClick = async () => {
    if (await copyToClipboard(text)) {
      setDone(true);
      clearTimeout(timer.current);
      timer.current = setTimeout(() => setDone(false), 1500);
    }
  };

  return (
    <button type="button" className="btn btn-ghost btn-sm" onClick={onClick} disabled={!text}>
      {done ? <CheckIcon size={14} /> : <CopyIcon size={14} />}
      {done ? 'Copied' : label}
    </button>
  );
}

export function DownloadButton({ text, filename, label = 'Download' }) {
  const onClick = () => {
    const url = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };
  return (
    <button type="button" className="btn btn-ghost btn-sm" onClick={onClick} disabled={!text}>
      <DownloadIcon size={14} />
      {label}
    </button>
  );
}
