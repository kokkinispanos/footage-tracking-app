// 29 Dec 2026, live test: he clicked the link in his email, the hub said "confirmed", but his login pass still said "not confirmed" for up to an
// hour, so the rules refused `authEmail` and nobody could see that he had confirmed.
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
import { freshPass } from '../src/utils/freshPass.js';
const user = (o) => { const u = { email: 'a@b.example', emailVerified: true, claims: { email: 'a@b.example', email_verified: false }, forced: 0,
  async getIdTokenResult() { return { claims: u.claims }; }, async getIdToken(force) { if (force) { u.forced++; if (u.fail) throw new Error('offline'); if (u.hang) return new Promise(() => {}); u.claims = { email: u.email, email_verified: u.emailVerified }; } return 't'; }, ...o }; return u; };
test('just confirmed: he gets a new pass, once', async () => { const u = user(); assert.equal(await freshPass(u), true); assert.equal(u.claims.email_verified, true); assert.equal(await freshPass(u), false); assert.equal(u.forced, 1); });
test('not confirmed yet: nothing is asked', async () => { const u = user({ emailVerified: false }); assert.equal(await freshPass(u), false); assert.equal(u.forced, 0); });
test('email changed: new pass', async () => { const u = user({ claims: { email: 'old@b.example', email_verified: true } }); assert.equal(await freshPass(u), true); });
test('capital letters are no change', async () => { const u = user({ email: 'A@b.example', claims: { email: 'a@b.example', email_verified: true } }); assert.equal(await freshPass(u), false); });
test('offline, hanging or nobody: never an error, never a locked door', async () => { assert.equal(await freshPass(user({ fail: true })), false); assert.equal(await freshPass(user({ hang: true }), 50), false); assert.equal(await freshPass(null), false); });
test('both doors use it before the page is told', () => { const s = fs.readFileSync(new URL('../src/context/AuthContext.jsx', import.meta.url), 'utf8');
  const sub = s.slice(s.indexOf('authService.subscribe('), s.indexOf('return unsubscribe')), ref = s.slice(s.indexOf('const refreshUser'), s.indexOf('Ask Firebase again when he comes back'));
  for (const x of [sub, ref]) { const a = x.indexOf('await freshPass('), b = x.lastIndexOf('setUser('); assert.ok(a > 0 && a < b); } });
