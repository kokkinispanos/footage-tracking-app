import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * One view of the page, and one way to change it.
 *
 * `ask(act, body)` -> the answer of the door. The screen only ever shows what the door says is saved, so "saved"
 * is never a guess. A refused change keeps the page as it was and shows why.
 */
export function useCollege(ask, { start = true } = {}) {
  const [view, setView] = useState(null);
  const [error, setError] = useState('');
  const [bad, setBad] = useState({});
  const [busy, setBusy] = useState('');
  const [off, setOff] = useState(false);
  const [asked, setAsked] = useState(false);
  const running = useRef(false);

  const send = useCallback(async (act, body = {}) => {
    if (running.current) return null;
    running.current = true;
    setBusy(act + (body.school_id || ''));
    setError(''); setBad({});
    const r = await ask(act, body);
    running.current = false;
    setBusy('');
    if (r.on) { setView(r); setOff(false); } else if (!r.down && !r.busy) setOff(true);
    setAsked(r.asked === true);
    if (!r.ok) { setError(r.error || 'This did not work. Try again.'); setBad(r.bad || {}); }
    return r;
  }, [ask]);

  useEffect(() => { if (start) Promise.resolve().then(() => send('load')); }, [start, send]);
  const clear = useCallback(() => { setError(''); setBad({}); }, []);
  return { view, error, bad, busy, off, asked, send, clear };
}
