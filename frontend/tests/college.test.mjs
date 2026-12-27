import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';

const vite = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' });
const C = await vite.ssrLoadModule('/src/utils/college.js');
const { makeDemo, DEMO_RECORD } = await vite.ssrLoadModule('/src/components/college/demoDoor.js');
test.after(() => vite.close());

test('height: cm from the hub become feet, 12 inches never show up', () => {
  assert.equal(C.toFeet('185'), '6\'1"'); assert.equal(C.toFeet('183'), '6\'0"'); assert.equal(C.toFeet(''), ''); assert.equal(C.toFeet('50'), '');
  for (let cm = 150; cm < 215; cm += 1) assert.match(C.toFeet(cm), /^[4-7]'(\d|1[01])"$/);
  assert.ok(C.HEIGHTS.some((h) => h.value === C.toFeet('185')));
});
test('facts: filled in from the hub, his saved answers win, nothing is guessed', () => {
  const f = C.prefillFacts(DEMO_RECORD, null);
  assert.deepEqual([f.first, f.last, f.pos1, f.year, f.gpa, f.from, f.height], ['Leo', 'Martin', 'CB', '2028', '3.4', 'Leeds, England', '6\'1"']);
  assert.equal(C.prefillFacts({ profile: { position: 'Winger' } }, null).pos1, '');
  assert.equal(C.prefillFacts({ playerCard: { school: { gpa: '17', gpaMax: '20' } } }, null).gpa, '');
  assert.equal(C.prefillFacts(DEMO_RECORD, { first: 'Max', gpa: '' }).first, 'Max'); assert.equal(C.prefillFacts(DEMO_RECORD, { first: 'Max', gpa: '' }).gpa, '');
  assert.equal(C.prefillFacts(undefined, null).first, '');
});
test('videos from the hub: only YouTube, each one once, strange records do not break it', () => {
  const r = { topThreeClips: [{ link: 'https://youtu.be/abcdefghijk' }, { link: 'https://drive.google.com/x' }], skillClips: { a: [{ link: 'https://www.youtube.com/watch?v=abcdefghijk' }, { link: 'https://youtube.com/shorts/ABCDEFGHIJK' }], b: null, c: 'x' } };
  assert.equal(C.hubClips(r).length, 2); assert.deepEqual(C.hubClips(null), []);
});
test('money: every hub answer has a line in the list', () => {
  for (const b of ['0', 'to5', 'to15', 'to30', 'over30']) assert.ok(C.BUDGETS.some((x) => x.value === C.prefillWishes({ playerCard: { school: { budget: b } } }, null, '').budget), b);
});
test('the whole road in the demo: one clear next step at every point, and no step without an end', async () => {
  const d = makeDemo(0); let v = await d.player('load'); const seen = [v.what];
  const go = async (...a) => { v = await d.player(...a); assert.ok(v.ok, v.error); seen.push(v.what); assert.ok(C.turnText(v).title && C.turnText(v).body); };
  await go('facts', C.prefillFacts(DEMO_RECORD, null)); await go('wishes', { levels: ['d1'], history: 'no', budget: 0 }); await go('clips', { clips: C.hubClips(DEMO_RECORD) }); await go('list', { removed: [] }); await go('yes', {});
  assert.equal(v.turn, 'parent'); const p = await d.parent('yes', { name: 'Anna Martin', email: 'a@b.co' }); assert.ok(p.done && !p.checked);
  await go('load'); assert.equal(v.what, 'parent_check'); await d.desk('parent', {}); await go('load'); assert.equal(v.what, 'gmail'); assert.equal(C.turnText(v).step, 'forms');
  for (const s of v.schools) await go('form', { school_id: s.id, how: 'sent' });
  assert.equal(C.turnText(v).mine, false); assert.ok(v.steps.every((s) => s.done)); assert.deepEqual([...new Set(seen)], ['facts', 'wishes', 'clips', 'list', 'yes', 'parent', 'parent_check', 'gmail']);
});
test('every state of the page has words, for him and for the coach', () => {
  const base = { schools: [], min_clips: 3, stop: null, parent: {} };
  for (const w of ['facts', 'wishes', 'clips', 'list', 'yes', 'forms']) assert.ok(C.turnText({ ...base, turn: 'player', what: w }).body, w);
  for (const w of ['history', 'video', 'gmail', 'parent_check', 'hold']) assert.ok(C.turnText({ ...base, turn: 'coach', what: w }).body && C.COACH_TURN[w], w);
  assert.notEqual(C.turnText({ ...base, turn: 'machine', machine: false }).title, C.turnText({ ...base, turn: 'machine', machine: true }).title);
  for (const by of ['player', 'parent', 'coach']) assert.ok(C.turnText({ ...base, stop: { by } }).title);
  for (const w of ['facts', 'wishes', 'clips', 'list', 'yes', 'parent', 'forms']) assert.ok(C.STEP_TITLES[w] && C.COACH_TURN[w]);
});
test('the words he reads: no long dashes, no words we never use', async () => {
  const fs = await import('node:fs');
  for (const f of ['src/utils/college.js', 'src/components/college/steps.jsx', 'src/components/college/CollegePage.jsx', 'src/pages/ParentPage.jsx', 'src/pages/AdminCollege.jsx', 'src/components/college/demoDoor.js']) {
    const t = fs.readFileSync(new URL(`../${f}`, import.meta.url), 'utf8'); assert.ok(!/[\u2013\u2014]/.test(t), `${f}: long dash`); assert.ok(!/scholarship|guarantee|\bagent\b|eligib/i.test(t), `${f}: word we never use`);
  }
});
