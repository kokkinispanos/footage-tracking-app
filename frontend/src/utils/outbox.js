/**
 * The queue of unsent answers on the phone. See sectionSaver.js for what may be in it.
 *
 * One entry for each open tab, because two tabs would write over each other. A tab holds a lock
 * for as long as it lives, so a new tab takes over only what a CLOSED tab left behind.
 */
const PREFIX = 'pph:outbox:';
const tabId = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
const locks = typeof navigator === 'undefined' ? null : navigator.locks;
const lockName = (tab) => `pph:tab:${tab}`;
if (locks) locks.request(lockName(tabId), () => new Promise(() => {})).catch(() => {});

async function openTabs() {
  try { return new Set((await locks.query()).held.map((l) => l.name)); } catch { return null; }
}

/** Call once before the record is shown: finds what closed tabs left for this record. */
export async function openOutbox(docId, given) {
  // Only looking at localStorage already throws when he blocked it. Then the queue lives in the
  // open page alone, `put` says false, and the header tells him to keep the page open.
  let storage = given;
  try { storage = given || globalThis.localStorage; } catch { storage = null; }
  const mine = `${PREFIX}${docId}:${tabId}`;
  const read = (k) => { try { return JSON.parse(storage.getItem(k)); } catch { return null; } };
  const found = [];
  try {
    const held = await openTabs();
    for (let i = 0; i < storage.length; i += 1) {
      const k = storage.key(i);
      if (k?.startsWith(`${PREFIX}${docId}:`)) {
        const tab = k.slice(`${PREFIX}${docId}:`.length);
        const box = read(k);
        // Without locks (an old phone) a queue that is two minutes quiet counts as left behind.
        const free = tab === tabId || (held ? !held.has(lockName(tab)) : Date.now() - (box?.at || 0) > 120000);
        if (free) found.push([k, box]);
      }
    }
  } catch { /* storage is switched off */ }
  found.sort((a, b) => (a[1]?.at || 0) - (b[1]?.at || 0));

  return {
    put(entries) {
      try {
        if (Object.keys(entries).length === 0) storage?.removeItem(mine);
        else storage.setItem(mine, JSON.stringify({ at: Date.now(), entries }));
        return true;
      } catch { return false; }
    },
    take: () => found.map(([, box]) => box?.entries).filter(Boolean),
    /** The old queues go only after their answers are in this tab's own queue. */
    taken() { found.splice(0).forEach(([k]) => { if (k !== mine) try { storage.removeItem(k); } catch { /* fine */ } }); },
    clear() { try { storage.removeItem(mine); } catch { /* fine */ } },
  };
}
