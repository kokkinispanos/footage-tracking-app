import { authService } from './auth';

// The one address the college pages talk to. It is public, like the Firebase config: the door behind it
// checks who is asking every single time (his Firebase login, or the secret link of the parent).
const DOOR = 'https://n8n.proplacement.cloud/webhook/college-door';
const NO_ANSWER = 'No answer from our side. Check your internet and try again.';

const wait = (ms) => new Promise((r) => { setTimeout(r, ms); });

/** "One moment" from the door means: the last change is still being saved. We wait and knock again by ourselves. */
export async function knock(act, body = {}, who = {}) {
  for (let i = 0; ; i += 1) {
    const r = await once(act, body, who);
    if (!r.busy || i >= 4) return r;
    await wait(1500 + i * 1500);
  }
}

async function once(act, body, { as, parent }) {
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), 45000);
  try {
    const who = parent ? { parent } : { token: await authService.currentUser?.getIdToken(), as };
    if (!parent && !who.token) return { ok: false, on: false, error: 'Sign in again.' };
    const res = await fetch(DOOR, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...who, act, body }), signal: stop.signal,
    });
    const data = await res.json();
    if (!data || typeof data.ok !== 'boolean') return { ok: false, down: true, error: NO_ANSWER };
    return data;
  } catch {
    return { ok: false, down: true, error: NO_ANSWER };
  } finally {
    clearTimeout(timer);
  }
}
