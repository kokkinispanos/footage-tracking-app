/**
 * Saving that never loses an answer.
 *
 *  1. Every save first reads the newest record from the server and puts only HIS changes on
 *     top (services/db.js does that in a transaction, `planWrite` below decides what to write).
 *     So a phone and a laptop can both add a game and both games stay.
 *  2. A change counts as sent only when the server said yes. Until then it stays in the queue,
 *     and the next save carries it again.
 *  3. The queue is also written on the phone. He closes the page on a bad connection, comes
 *     back tomorrow, and it is sent then.
 *  4. Health answers are never written on the phone. They wait in this page only, and they are
 *     sent only if his yes still stands on the server at that moment.
 *
 * No React and no Firebase in here, so tests/saver.test.mjs can break it on purpose.
 */
import { same, merge, sectionChanges } from './sectionDiff';

const isMap = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const without = (map, key) => { const next = { ...map }; delete next[key]; return next; };
const bodyOf = (section) => (isMap(section) && isMap(section.body) ? section.body : undefined);
const open = (body) => body?.consent?.agreed === true;
/** Which yes it was. A no and then a new yes is another one, so older answers do not fit it. */
const whichYes = (body) => `${body?.consent?.at || ''}`;

/** He said no, or took his yes back, in this edit. */
const saysNo = (base, local) => bodyOf(local)?.declined === true && !same(bodyOf(base), bodyOf(local));

/** What to write in one section, seen from the newest copy: { changes, value } */
export function planWrite(key, base, local, fresh) {
  let mine = local;
  let was = base;
  const no = key === 'playerCard' && saysNo(base, local);
  if (key === 'playerCard' && !same(bodyOf(base), bodyOf(local))) {
    const now = bodyOf(fresh);
    // His yes was taken back on another device after this edit began: the health part stays out.
    const takenBack = (open(bodyOf(base)) && (!open(now) || whichYes(bodyOf(base)) !== whichYes(now))) || (now?.declined === true && bodyOf(base)?.declined !== true);
    if (no || takenBack) { was = without(base || {}, 'body'); mine = without(local || {}, 'body'); }
  }
  const rest = no && isMap(fresh) ? without(fresh, 'body') : fresh;
  const changes = sectionChanges(was, mine, rest);
  let value = merge(was, mine, rest);
  if (no) {
    // One write for the whole block, so nothing another device added can stay behind.
    const body = bodyOf(local);
    changes.push({ path: ['body'], value: body });
    value = { ...(isMap(value) ? value : {}), body };
  }
  // It is all there already (an earlier try did arrive): the rules refuse a write that changes nothing.
  if (same(value, fresh)) return { changes: [], value };
  return { changes, value };
}

/** What may be kept on the phone. Health answers may not; that he said no may. */
export function forDevice(key, { base, local }) {
  if (key !== 'playerCard' || !isMap(local)) return { base, local };
  const kept = without(local, 'body');
  if (saysNo(base, local)) kept.body = { declined: true };
  return { base: isMap(base) ? without(base, 'body') : base, local: kept };
}

const healthWaits = (key, p) => key === 'playerCard' && !saysNo(p.base, p.local) && !same(bodyOf(p.base), bodyOf(p.local));

const live = new Set();

/** Before signing out: send everything that waits. Gives back true when nothing is left. */
export async function flushAll(ms = 6000) {
  const savers = [...live];
  await Promise.race([
    Promise.all(savers.map((s) => s.flush())),
    new Promise((resolve) => { setTimeout(resolve, ms); }),
  ]);
  return savers.every((s) => s.size() === 0);
}
/** He chose to sign out anyway: nothing of his stays on this phone. */
export const forgetAll = () => { [...live].forEach((s) => s.forget()); };

/**
 * commit(key, base, local, isCancelled) -> the section as the server has it now. Throws = not saved.
 * box: { put(entries), take() -> list of entries, taken(), clear() }, the queue on the phone (utils/outbox.js).
 */
export function createSaver({ commit, box, onStatus = () => {}, onSaved = () => {}, delay = 700, timeout = 20000, retry = [3000, 10000, 30000, 60000] }) {
  const pending = new Map();      // key -> { base, local, seq }
  const running = new Map();      // key -> promise
  const timers = new Map();
  let again = null;
  let tries = 0;
  let stopped = false;
  let stored = true;

  const keep = () => {
    if (pending.size === 0) { box.clear(); stored = true; return; }
    const entries = {};
    pending.forEach((p, key) => {
      const e = forDevice(key, p);
      if (!same(e.base, e.local)) entries[key] = e;
    });
    stored = box.put(entries) !== false;
  };
  const status = (failed) => {
    if (stopped) return;
    if (pending.size === 0) { onStatus('saved'); return; }
    // 'held' = it is not saved and it is not on the phone either: he must keep the page open.
    const held = !stored || [...pending].some(([key, p]) => healthWaits(key, p));
    onStatus(failed ? (held ? 'held' : 'error') : (held ? 'saving-held' : 'saving'));
  };

  const once = async (key, p) => {
    let cancelled = false;
    let timer;
    try {
      return await Promise.race([
        commit(key, p.base, p.local, () => cancelled),
        new Promise((_, reject) => { timer = setTimeout(() => { cancelled = true; reject(new Error('timeout')); }, timeout); }),
      ]);
    } finally { clearTimeout(timer); }
  };

  const later = () => {
    clearTimeout(again);
    again = setTimeout(() => { flush(); }, retry[Math.min(tries, retry.length - 1)]);
    tries += 1;
  };

  /** One save at a time for each section. What he typed meanwhile goes in the next round. */
  const run = (key) => {
    clearTimeout(timers.get(key));
    timers.delete(key);
    if (running.has(key)) return running.get(key);
    const job = (async () => {
      while (pending.has(key)) {
        const p = pending.get(key);
        const { local, seq } = p;
        let value;
        try {
          value = await once(key, { base: p.base, local });
        } catch {
          status(true);
          later();
          return;
        }
        tries = 0;
        p.base = local;                               // the server has this now
        if (p.seq === seq) {
          pending.delete(key);
          keep();
          if (!stopped) onSaved(key, value);
        } else keep();
        status(false);
      }
    })().finally(() => running.delete(key));
    running.set(key, job);
    return job;
  };

  async function flush() {
    clearTimeout(again);
    await Promise.all([...pending.keys()].map(run));
  }

  const add = (key, base, local) => {
    const p = pending.get(key) || { base, seq: 0 };
    p.local = local;
    p.seq += 1;
    pending.set(key, p);
    keep();
    status(false);
  };

  const saver = {
    has: (key) => pending.has(key),
    size: () => pending.size,
    /** He changed something. `base` = the section as it was on his screen before. */
    edit(key, base, local) {
      add(key, base, local);
      clearTimeout(timers.get(key));
      timers.set(key, setTimeout(() => { run(key); }, delay));
    },
    /** What an earlier visit could not send. Gives back the sections to show, with it in. */
    restore(remote) {
      const shown = {};
      box.take().forEach((entries) => Object.entries(entries).forEach(([key, e]) => {
        if (!e || same(e.base, e.local)) return;
        const now = pending.has(key) ? pending.get(key).local : remote?.[key];
        const { value } = planWrite(key, e.base, e.local, now);
        if (same(value, now)) return;                 // it did arrive after all
        add(key, now, value);
        shown[key] = value;
      }));
      keep();
      if (stored) box.taken();
      if (pending.size) flush();
      return shown;
    },
    flush,
    forget() {
      timers.forEach(clearTimeout); timers.clear(); clearTimeout(again);
      pending.clear(); box.clear();
    },
    /** Another record is loaded now. Try once more; what fails waits on the phone. */
    stop() {
      stopped = true;
      flush().finally(() => { clearTimeout(again); live.delete(saver); });
    },
    start() { stopped = false; live.add(saver); },
  };
  return saver;
}
