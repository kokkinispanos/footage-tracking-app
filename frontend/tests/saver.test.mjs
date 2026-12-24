/** Can an answer get lost, or a deleted one come back? No browser, no Firebase: npm test */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';
import { fileURLToPath } from 'node:url';

const vite = await createServer({ root: fileURLToPath(new URL('..', import.meta.url)), configFile: false, server: { middlewareMode: true, ws: false }, optimizeDeps: { noDiscovery: true }, logLevel: 'error' });
const { createSaver, planWrite, forDevice, flushAll, forgetAll } = await vite.ssrLoadModule('/src/utils/sectionSaver.js');
const { REMOVED } = await vite.ssrLoadModule('/src/utils/sectionDiff.js');
const { openOutbox } = await vite.ssrLoadModule('/src/utils/outbox.js');
test.after(() => vite.close());

const wait = (ms = 12) => new Promise((r) => { setTimeout(r, ms); });
/** Applies changes the way Firestore does. */
function write(section, changes) {
  let out = structuredClone(section);
  changes.forEach(({ path, value }) => {
    if (!path.length) { out = structuredClone(value); return; }
    out = out && typeof out === 'object' && !Array.isArray(out) ? out : {};
    let at = out;
    path.slice(0, -1).forEach((k) => { if (!at[k] || typeof at[k] !== 'object' || Array.isArray(at[k])) at[k] = {}; at = at[k]; });
    if (value === REMOVED) delete at[path.at(-1)]; else at[path.at(-1)] = structuredClone(value);
  });
  return out;
}
const makeServer = (record) => ({
  record: structuredClone(record), up: true, writes: 0, refuse: () => false, slow: 0,
  async commit(key, base, local, isCancelled) {
    if (this.slow) await wait(this.slow);
    if (!this.up) throw new Error('unavailable');
    if (isCancelled()) throw new Error('too late');
    const { changes, value } = planWrite(key, base, local, structuredClone(this.record[key]));
    if (this.refuse(local)) throw new Error('refused');
    if (changes.length) { this.record[key] = write(this.record[key], changes); this.writes += 1; }
    assert.deepEqual(this.record[key], value, 'the screen is told what the server really has');
    return value;
  },
});
const makeStorage = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k), key: (i) => [...m.keys()][i] ?? null, get length() { return m.size; }, all: () => [...m.values()].join('') }; };
/** One phone or laptop with the hub open. */
async function device(server, { storage = makeStorage(), retry = [15] } = {}) {
  const d = { storage, screen: structuredClone(server.record), status: [] };
  const box = await openOutbox('p1', storage);
  d.saver = createSaver({ box, commit: (...a) => server.commit(...a), delay: 2, timeout: 60, retry, onStatus: (s) => d.status.push(s), onSaved: (k, v) => { d.screen = { ...d.screen, [k]: v }; } });
  d.saver.start();
  Object.assign(d.screen, d.saver.restore(server.record));
  d.edit = (key, fn) => { const was = d.screen[key]; const now = fn(structuredClone(was)); d.screen = { ...d.screen, [key]: now }; d.saver.edit(key, was, now); };
  return d;
}
const game = (id, o = {}) => ({ id, opponent: id, ...o });
const yes = { consent: { agreed: true }, declined: false };

test('two devices each add a game, one was offline: both games stay', async () => {
  const s = makeServer({ fullGames: [game('A')] });
  const phone = await device(s); const laptop = await device(s);
  s.up = false; phone.edit('fullGames', (l) => [...l, game('B')]); await wait();
  s.up = true; laptop.saver.edit('fullGames', laptop.screen.fullGames, [...laptop.screen.fullGames, game('C')]);
  await wait(60);
  assert.deepEqual(s.record.fullGames.map((g) => g.id).sort(), ['A', 'B', 'C']);
  assert.equal(phone.status.at(-1), 'saved'); assert.equal(phone.saver.size(), 0);
});

test('a failed save is carried by the next one', async () => {
  const s = makeServer({ playerCard: { school: {} } });
  const d = await device(s, { retry: [100000] });
  s.refuse = (local) => (local.notes || '').length > 10;
  d.edit('playerCard', (c) => ({ ...c, school: { grade: '11' }, notes: 'x'.repeat(50) })); await wait();
  assert.equal(d.status.at(-1), 'error');
  d.edit('playerCard', (c) => ({ ...c, notes: 'short' })); await wait();
  assert.deepEqual(s.record.playerCard, { school: { grade: '11' }, notes: 'short' });
});

test('an edit during a slow save is not lost, and saves never cross', async () => {
  const s = makeServer({ contact: {} }); s.slow = 15;
  const d = await device(s);
  d.edit('contact', () => ({ phone: '1' })); await wait(8);
  d.edit('contact', (c) => ({ ...c, phone: '12', city: 'Bath' })); await wait(80);
  assert.deepEqual(s.record.contact, { phone: '12', city: 'Bath' }); assert.equal(s.writes, 2);
});

test('a save that hangs is stopped and tried again', async () => {
  const s = makeServer({ contact: {} }); s.slow = 90;
  const d = await device(s);
  d.edit('contact', () => ({ phone: '1' })); await wait(75); s.slow = 0; await wait(80);
  assert.deepEqual(s.record.contact, { phone: '1' }); assert.equal(s.writes, 1); assert.equal(d.status.at(-1), 'saved');
});

test('he closes the page without a connection: sent the next time he opens it', async () => {
  const s = makeServer({ fullGames: [game('A')], contact: {} });
  const storage = makeStorage(); s.up = false;
  const d = await device(s, { storage, retry: [100000] });
  d.edit('fullGames', (l) => [...l, game('B')]); d.edit('contact', () => ({ phone: '7' }));
  // The page is gone. Another device worked meanwhile.
  s.record.fullGames.push(game('C')); s.up = true;
  // A closed tab has another name. Same thing here: rename its queue.
  const [k] = [storage.key(0)]; storage.setItem(k.replace(/[^:]+$/, 'closedtab'), storage.getItem(k)); storage.removeItem(k);
  const back = await device(s, { storage });
  assert.deepEqual(back.screen.fullGames.map((g) => g.id), ['A', 'C', 'B'], 'he sees it at once');
  await wait(30);
  assert.deepEqual(s.record.fullGames.map((g) => g.id), ['A', 'C', 'B']); assert.deepEqual(s.record.contact, { phone: '7' });
  assert.equal(storage.length, 0, 'nothing stays on the phone');
  d.saver.forget();
});

test('the queue of a tab that is still open is left alone', async () => {
  const storage = makeStorage(); const box = JSON.stringify({ at: Date.now(), entries: { contact: { base: {}, local: { phone: '1' } } } });
  storage.setItem('pph:outbox:p1:othertab', box); storage.setItem('pph:outbox:p2:closed', box);
  const locks = Object.getOwnPropertyDescriptor(globalThis.navigator, 'locks');
  const found = (await openOutbox('p1', storage)).take();
  // Node with locks: that tab holds none, so it is closed. Without: two minutes must pass.
  assert.equal(found.length, globalThis.navigator?.locks || locks ? 1 : 0);
  assert.ok(!found.some((e) => e.p2)); assert.equal(storage.length, 2, 'looking takes nothing away');
});

test('no to the health questions wipes all of it, also what another device added', async () => {
  const s = makeServer({ playerCard: { heightCm: '180', body: { ...yes, injuries: 'knee' } } });
  const phone = await device(s); const laptop = await device(s);
  laptop.edit('playerCard', (c) => ({ ...c, body: { ...c.body, medicalDate: '2026-10' }, heightCm: '181' })); await wait();
  phone.edit('playerCard', (c) => ({ ...c, body: { declined: true } })); await wait();
  assert.deepEqual(s.record.playerCard, { heightCm: '181', body: { declined: true } });
  assert.deepEqual(phone.screen.playerCard, s.record.playerCard);
});

test('a health answer that waited offline does not come in after he said no', async () => {
  const s = makeServer({ playerCard: { body: yes } });
  const laptop = await device(s); const phone = await device(s);
  s.up = false; laptop.edit('playerCard', (c) => ({ ...c, body: { ...c.body, injuries: 'SECRETKNEE' }, school: { grade: '11' } })); await wait();
  assert.equal(laptop.status.at(-1), 'held', 'he is told to keep the page open');
  assert.ok(!laptop.storage.all().includes('SECRET'), 'no health answer is written on the phone');
  assert.ok(laptop.storage.all().includes('"grade":"11"'), 'the rest is');
  s.up = true; phone.saver.edit('playerCard', phone.screen.playerCard, { body: { declined: true } }); await wait(60);
  assert.deepEqual(s.record.playerCard, { body: { declined: true }, school: { grade: '11' } });
  assert.deepEqual(laptop.screen.playerCard, s.record.playerCard, 'and it is gone from that screen too');
});

test('no said offline, page closed: it still wipes later, and yes again still works', async () => {
  const base = { body: { ...yes, injuries: 'SECRETKNEE' }, a: 1 };
  const kept = forDevice('playerCard', { base, local: { a: 1, body: { declined: true } } });
  assert.deepEqual(kept, { base: { a: 1 }, local: { a: 1, body: { declined: true } } });
  const { changes } = planWrite('playerCard', kept.base, kept.local, base);
  assert.deepEqual(write(base, changes), { a: 1, body: { declined: true } });
  const no = { body: { declined: true } };
  assert.deepEqual(write(no, planWrite('playerCard', no, { body: yes }, no).changes), { body: yes });
});

test('no, then yes again on the phone: an old health answer from the laptop stays out', async () => {
  const s = makeServer({ playerCard: { body: { consent: { agreed: true, at: '1' } } } });
  const laptop = await device(s); s.up = false;
  laptop.edit('playerCard', (c) => ({ ...c, body: { ...c.body, injuries: 'OLD' } })); await wait();
  s.record.playerCard = { body: { consent: { agreed: true, at: '2' } } }; s.up = true; await wait(60);
  assert.deepEqual(s.record.playerCard, { body: { consent: { agreed: true, at: '2' } } });
});

test('a save that did arrive is not written twice', async () => {
  const now = { grade: '11', list: [{ id: 'a' }] };
  assert.deepEqual(planWrite('contact', {}, now, structuredClone(now)), { changes: [], value: now });
  assert.deepEqual(planWrite('contact', now, { list: [] }, { list: [] }).changes, []);
});

test('storage is blocked: the hub still opens and saves, and he is told to keep the page open', async () => {
  const s = makeServer({ contact: {} });
  const blocked = new Proxy({}, { get() { throw new Error('blocked'); } });
  const d = await device(s, { storage: blocked, retry: [15] });
  s.up = false; d.edit('contact', () => ({ phone: '1' })); await wait(); assert.equal(d.status.at(-1), 'held');
  s.up = true; await wait(50); assert.deepEqual(s.record.contact, { phone: '1' });
  const was = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, get() { throw new Error('SecurityError'); } });
  const box = await openOutbox('p1'); assert.equal(box.put({ contact: { base: {}, local: { a: 1 } } }), false); assert.deepEqual(box.take(), []); box.clear(); box.taken();
  if (was) Object.defineProperty(globalThis, 'localStorage', was); else delete globalThis.localStorage;
});

test('signing out waits for the last answers, and says so when they cannot go', async () => {
  const s = makeServer({ contact: {} }); const d = await device(s, { retry: [100000] });
  d.edit('contact', () => ({ phone: '1' }));
  assert.equal(await flushAll(500), true); assert.deepEqual(s.record.contact, { phone: '1' });
  s.up = false; d.edit('contact', () => ({ phone: '2' }));
  assert.equal(await flushAll(500), false);
  forgetAll(); assert.equal(d.storage.length, 0); assert.equal(await flushAll(500), true);
});

test('another record is loaded within the 0.7 seconds: the edit still goes to the right one', async () => {
  const s = makeServer({ contact: {} }); const d = await device(s); const seen = d.status.length;
  d.edit('contact', () => ({ phone: '1' })); d.saver.stop(); const screen = d.screen; await wait(30);
  assert.deepEqual(s.record.contact, { phone: '1' }); assert.equal(d.screen, screen, 'the old one no longer touches the screen');
  assert.ok(d.status.length <= seen + 1);
});

test('three devices, 400 random edits, a bad connection: all end the same and nothing is lost', async () => {
  const s = makeServer({ fullGames: [] }); const D = await Promise.all([1, 2, 3].map(() => device(s, { retry: [3] })));
  let seed = 7; const rnd = (n) => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed % n; };
  const added = new Set();
  for (let i = 0; i < 400; i += 1) {
    const d = D[rnd(3)]; s.up = rnd(4) !== 0; const id = `g${i}`; added.add(id);
    d.edit('fullGames', (l) => [...l, game(id)]);
    if (rnd(5) === 0) await wait(3);
  }
  s.up = true; await wait(120);
  assert.deepEqual(new Set(s.record.fullGames.map((g) => g.id)), added); assert.equal(s.record.fullGames.length, 400);
});
