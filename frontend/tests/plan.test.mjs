/**
 * Checks for My game plan, the games and the exports. No browser, no Firebase: npm test
 * Every check here is a fault that would hurt a real player, so it stays.
 */
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const root = fileURLToPath(new URL('..', import.meta.url));
const stub = {
  name: 'no-firebase', enforce: 'pre',
  resolveId: (id) => (/services\/(db|files)$/.test(id) ? `\0${id.endsWith('db') ? 'db' : 'files'}` : null),
  load: (id) => (id === '\0db'
    ? "export const PLAYER_OWNED_KEYS = ['profile','fullGames','topThreeClips','skillClips','photos','driveFolder','identity','playerCard','contact','deliverables','platforms'];"
    : id === '\0files' ? 'export const fileService = { open: async () => null };' : null),
};
const server = await createServer({ root, configFile: false, plugins: [stub], server: { middlewareMode: true, ws: false }, optimizeDeps: { noDiscovery: true }, logLevel: 'error' });
after(() => server.close());
const load = (p) => server.ssrLoadModule(`/src/utils/${p}.js`);
const [cat, plan, facts, hub, exp, nested, diff] = await Promise.all(['planCatalog', 'planCompletion', 'gameFacts', 'hubCompletion', 'export', 'nested', 'sectionDiff'].map(load));

const born = (years) => { const d = new Date(); d.setFullYear(d.getFullYear() - years); d.setDate(d.getDate() - 3); return d.toISOString().slice(0, 10); };
const adult = { identity: { dateOfBirth: born(20) } };
const minor = { identity: { dateOfBirth: born(16) } };
const moment = (o = {}) => ({ id: Math.random().toString(), time: '23:41', action: 'goal', stars: 4, endedWell: 'yes', ...o });
const readyGame = (o = {}) => ({
  id: 'g', link: 'https://youtu.be/abcdefghijk', opponent: 'FC Test', level: 'u19', date: '2026-10', shirtNumber: '7',
  kitShirt: 'Red', kitShorts: 'White', kitSocks: 'Red', positionPlayed: 'Left winger', linkOpen: 'yes', filmedBy: 'Dad', filmUse: 'yes',
  moments: [moment(), moment(), moment(), moment({ action: 'tackle' }), moment({ action: 'press' })], ...o,
});

/** Answers every question that shows, the way the screens store it. */
function fillAll(record) {
  let r = structuredClone(record);
  const value = (f) => {
    if (f.type === 'consent') return { agreed: true, at: '2026-12-24' };
    if (f.type === 'parentConsent') return { agreed: true, at: '2026-12-24', by: 'Mary Test' };
    if (f.type === 'ticks' || f.type === 'countries') return [f.options[0]?.value ?? f.options[0]];
    if (f.type === 'rows') return [{ id: 'x', [f.columns[0].key]: 'Something' }];
    if (f.options) return f.options[0].value ?? f.options[0];
    if (f.type === 'date') return '2026-01-02';
    return f.type === 'month' ? '2027-06' : '7';
  };
  r = nested.setIn(r, ['playerCard', 'body', 'consent'], { agreed: true });
  r = nested.setIn(r, ['playerCard', 'body', 'parentConsent'], { agreed: true, by: 'Mary Test' });
  for (let pass = 0; pass < 3; pass += 1) {
    plan.visibleScreens(r).forEach((s) => s.questions.filter((q) => plan.questionShows(q, r)).forEach((q) => q.fields
      .filter((f) => plan.fieldShows(f, r) && !plan.fieldFilled(f, plan.readField(q, f, r)))
      .forEach((f) => { r = nested.setIn(r, [q.section, ...f.path], value(f)); })));
  }
  return r;
}

test('every question has a unique id, a place to be stored and at least one field', () => {
  const ids = cat.PLAN_QUESTIONS.map((q) => q.id);
  assert.equal(new Set(ids).size, ids.length);
  const paths = cat.PLAN_QUESTIONS.flatMap((q) => q.fields.map((f) => [q.section, ...f.path].join('.')));
  assert.equal(new Set(paths).size, paths.length, 'two questions write to the same place');
  cat.PLAN_QUESTIONS.forEach((q) => assert.ok(q.label && q.fields.length && ['playerCard', 'contact', 'identity'].includes(q.section), q.id));
});

test('all approved C to H questions are in', () => {
  const want = [['C', 5], ['D', 10], ['E', 5], ['F', 8], ['G', 8], ['H', 9]].flatMap(([l, n]) => Array.from({ length: n }, (_, i) => `${l}${i + 1}`));
  const ids = cat.PLAN_QUESTIONS.map((q) => q.id);
  assert.deepEqual(want.filter((id) => !ids.includes(id)), []);
});

test('no screen asks more than six questions and no player text has a long dash', () => {
  cat.PLAN_SCREENS.forEach((s) => assert.ok(s.questions.length <= 6, s.key));
  assert.ok(!JSON.stringify(cat.PLAN_SCREENS).match(/[–—]/));
});

test('every player can finish: adult, minor, no birthday, wants college, does not', () => {
  [adult, minor, {}].forEach((base) => ['yes', 'no', 'maybe'].forEach((want) => {
    let r = base;
    const f0 = cat.PLAN_QUESTIONS.find((q) => q.id === 'F0');
    const opt = f0.fields[0].options.map((o) => o.value ?? o).find((v) => String(v).startsWith(want));
    if (opt) r = nested.setIn(r, [f0.section, ...f0.fields[0].path], opt);
    const full = fillAll(r);
    const c = plan.countPlan(full);
    assert.equal(c.done, c.total, `${JSON.stringify(base)} ${want}: ${plan.visibleScreens(full).flatMap((s) => plan.screenState(s, full).missing.map((q) => q.id))}`);
    assert.equal(plan.firstOpenScreen(full), null);
  }));
});

test('"I do not know" finishes a question, but never stands in for a yes', () => {
  cat.PLAN_QUESTIONS.forEach((q) => {
    const consent = q.fields.some((f) => ['consent', 'parentConsent'].includes(f.type));
    const r = nested.setIn(adult, cat.quickPath(q), 'unknown');
    if (consent) assert.equal(plan.isAnswered(q, r), false, `${q.id} counts a yes nobody gave`);
    else if (!q.noUnknown) assert.equal(plan.isAnswered(q, r), true, q.id);
  });
});

test('no permission can be answered with a quick button', () => {
  const quick = cat.PLAN_QUESTIONS.filter((q) => q.none && q.fields.some((f) => ['consent', 'parentConsent'].includes(f.type)));
  assert.deepEqual(quick.map((q) => q.id), ['H7'], 'only the social media check has a way round');
});

test('a minor cannot open the health questions alone, and no birthday counts as a minor', () => {
  const own = (r) => nested.setIn(r, ['playerCard', 'body', 'consent'], { agreed: true });
  assert.equal(plan.healthOpen(own(adult)), true);
  assert.equal(plan.healthOpen(own(minor)), false);
  assert.equal(plan.healthOpen(own({})), false);
  const both = nested.setIn(own(minor), ['playerCard', 'body', 'parentConsent'], { agreed: true, by: '' });
  assert.equal(plan.healthOpen(both), false, 'a parent yes without a name');
  assert.equal(plan.healthOpen(nested.setIn(both, ['playerCard', 'body', 'parentConsent', 'by'], 'Mary Test')), true);
});

test('saying no to the health questions still lets him finish', () => {
  let r = fillAll(minor);
  r = nested.setIn(r, ['playerCard', 'body'], { declined: true });
  const c = plan.countPlan(r);
  assert.equal(c.done, c.total);
  assert.equal(plan.firstOpenScreen(r), null);
});

test('health answers are in no export', () => {
  let r = fillAll(minor);
  r = nested.setIn(r, ['playerCard', 'body', 'injuries'], 'SECRETKNEE');
  r = nested.setIn(r, ['playerCard', 'body', 'quick', 'E1'], 'SECRETQUICK');
  r.password = 'SECRETPASSWORD';
  const all = exp.buildRawJson(r) + exp.buildLinkSheet(r) + plan.buildAnswerSheet(r);
  assert.ok(!all.includes('SECRET'));
  assert.equal(JSON.parse(exp.buildRawJson(r)).player.playerCard.body, undefined);
  assert.equal(r.playerCard.body.injuries, 'SECRETKNEE', 'the export changed the live record');
});

test('time on the video: only real times', () => {
  assert.equal(facts.parseTime('23:41'), 1421);
  assert.equal(facts.parseTime('1:12:05'), 4325);
  assert.equal(facts.parseTime('95:10'), 5710);
  ['', '23', '23:61', '1:75:00', 'abc', '-1:20', null, {}, '23.41'].forEach((t) => assert.equal(facts.parseTime(t), null, String(t)));
});

test('a game is ready only with every fact, five good moments and two in defence', () => {
  assert.equal(facts.gameState(readyGame()).ready, true);
  assert.equal(facts.gameState(readyGame({ filmUse: 'no' })).ready, false);
  assert.equal(facts.gameState(readyGame({ linkOpen: 'no' })).ready, false);
  assert.equal(facts.gameState(readyGame({ kitSocks: '' })).ready, false);
  assert.equal(facts.gameState(readyGame({ filmUse: 'notsure' })).ready, false, 'nobody said we may use it');
  assert.equal(facts.gameState(readyGame({ linkOpen: 'notsure' })).ready, false);
  assert.equal(facts.gameState(readyGame({ date: '2026-' })).ready, false, 'half a date');
  assert.equal(facts.gameState(readyGame({ date: '12 March' })).ready, true, 'older games hold a date in words');
  assert.equal(facts.gameState(readyGame({ moments: Array.from({ length: 6 }, () => moment()) })).ready, false);
  assert.equal(facts.gameState(readyGame({ moments: Array.from({ length: 6 }, () => moment({ action: 'tackle', endedWell: 'no' })) })).ready, false);
});

test('the check link starts three seconds early, only on YouTube', () => {
  assert.match(facts.linkAt('https://www.youtube.com/watch?v=abcdefghijk&t=10s', 1421), /t=1418s/);
  assert.equal(facts.linkAt('https://drive.google.com/file/d/x/view', 10), null);
  assert.equal(facts.linkAt('javascript:alert(1)//youtube.com', 10), null);
  assert.equal(facts.linkAt('https://youtube.com.evil.test/x', 10), null);
});

test('broken records never take a page down', () => {
  const junk = [null, undefined, 'x', 7, [], {}, [null, 'x', 3, { moments: 'x' }, { moments: { a: 1 } }, { moments: [null, 1, { time: 5, stars: 'x' }] }]];
  junk.forEach((bad) => {
    const r = { fullGames: bad, playerCard: bad, contact: bad, identity: bad };
    hub.calculateEverything(r); hub.nextThing(r); plan.buildAnswerSheet(r); exp.buildLinkSheet(r); exp.buildRawJson(r);
  });
  cat.PLAN_QUESTIONS.forEach((q) => q.fields.forEach((f) => junk.forEach((bad) => {
    const r = nested.setIn({}, [q.section, ...f.path], bad);
    plan.countPlan(r); plan.buildAnswerSheet(r); plan.valueInWords(f, bad);
  })));
});

test('About me stays 29 and the next step always leads somewhere', () => {
  assert.equal(hub.HUB_TOTAL, 29);
  const s = hub.calculateEverything(fillAll(adult));
  assert.equal(s.hub.total, 29);
  assert.ok(s.done <= s.total && s.percent <= 100);
  assert.equal(hub.nextThing({}).anchor, 'full-games');
  assert.match(hub.nextThing({ fullGames: [readyGame({ moments: [] })] }).title, /FC Test/);
});

/** What Firestore does with the list of changes. */
function apply(section, changes) {
  let out = structuredClone(section);
  changes.forEach(({ path, value }) => {
    if (path.length === 0) { out = value; return; }
    if (value !== diff.REMOVED) { out = nested.setIn(out, path, value); return; }
    const parent = nested.getIn(out, path.slice(0, -1), null);
    if (parent) { const next = { ...parent }; delete next[path.at(-1)]; out = nested.setIn(out, path.slice(0, -1), next); }
  });
  return out;
}

test('an old copy on another device never brings deleted health answers back', () => {
  const start = { heightCm: '180', body: { consent: { agreed: true }, injuries: 'Knee', quick: { E1: 'unknown' } } };
  const server = apply(start, diff.sectionChanges(start, { ...start, body: { declined: true } }, start));
  assert.deepEqual(server, { heightCm: '180', body: { declined: true } });
  const laptop = nested.setIn(start, ['school', 'grade'], '11');
  const changes = diff.sectionChanges(start, laptop, start);
  assert.deepEqual(changes, [{ path: ['school', 'grade'], value: '11' }]);
  assert.deepEqual(apply(server, changes), { heightCm: '180', body: { declined: true }, school: { grade: '11' } });
});

test('two devices in the same games list keep each other\'s work', () => {
  const base = [{ id: 'a', opponent: 'A', moments: [{ id: 'm1', stars: 3 }] }, { id: 'b', opponent: 'B' }];
  const phone = [{ id: 'a', opponent: 'A', moments: [{ id: 'm1', stars: 5 }, { id: 'm3', stars: 1 }] }, { id: 'b', opponent: 'B' }];
  const laptop = [{ id: 'a', opponent: 'A FC', moments: [{ id: 'm1', stars: 3 }, { id: 'm2', stars: 2 }] }, { id: 'c', opponent: 'C' }];
  const [{ value }] = diff.sectionChanges(base, phone, laptop);
  assert.deepEqual(value, [
    { id: 'a', opponent: 'A FC', moments: [{ id: 'm1', stars: 5 }, { id: 'm2', stars: 2 }, { id: 'm3', stars: 1 }] },
    { id: 'c', opponent: 'C' },
  ]);
  assert.deepEqual(diff.merge(base, [base[1], base[0]], base), [base[1], base[0]], 'a new order is kept');
  assert.deepEqual(diff.merge(base, [base[1]], base), [base[1]], 'a deleted game stays deleted');
});

test('nothing changed means nothing is sent, and no undefined ever is', () => {
  const full = fillAll(minor).playerCard;
  assert.deepEqual(diff.sectionChanges(full, structuredClone(full), full), []);
  assert.deepEqual(diff.sectionChanges({ a: 1 }, { a: undefined }, { a: 1 }), [{ path: ['a'], value: diff.REMOVED }]);
  assert.deepEqual(diff.sectionChanges(undefined, { film: { camera: 'x' } }, undefined), [{ path: ['film', 'camera'], value: 'x' }]);
  assert.deepEqual(diff.sectionChanges('junk', { a: '1' }, 'junk'), [{ path: [], value: { a: '1' } }]);
  // A thousand random edits: sending the changes always gives exactly his screen.
  let r = structuredClone(full);
  const spots = cat.PLAN_QUESTIONS.filter((q) => q.section === 'playerCard').flatMap((q) => q.fields.map((f) => f.path));
  for (let i = 0; i < 1000; i += 1) {
    const path = spots[(i * 7) % spots.length].slice(0, 1 + (i % 3));
    const next = nested.setIn(r, path, [undefined, 'x', {}, ['y'], { z: String(i) }][i % 5]);
    const got = apply(r, diff.sectionChanges(r, next, r));
    assert.equal(JSON.stringify(got, Object.keys(got).sort()), JSON.stringify(next, Object.keys(next).filter((k) => next[k] !== undefined).sort()));
    r = got;
  }
});
