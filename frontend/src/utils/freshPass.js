/**
 * A new login pass right after he confirmed his email.
 *
 * The database rules read "is his email confirmed?" from the pass (the ID token), and a pass lives for an hour. Firebase's own
 * `reload()` learns that he confirmed but keeps the old pass, so for up to an hour the rules refused his `authEmail`: the coach
 * and the robot did not see him, and the college tab stayed shut. When the pass and the user disagree, we ask for a new one.
 *
 * Returns true when a new pass was fetched. Never throws and never waits long: a dead connection must not lock him out.
 */
export async function freshPass(user, maxWait = 5000) {
  if (!user?.emailVerified) return false;
  const low = (v) => String(v || '').trim().toLowerCase();
  let timer;
  const work = (async () => {
    const { claims } = await user.getIdTokenResult();
    if (claims.email_verified === true && low(claims.email) === low(user.email)) return false;
    await user.getIdToken(true);
    return true;
  })().catch(() => false);
  const enough = new Promise((resolve) => { timer = setTimeout(() => resolve(false), maxWait); });
  try { return await Promise.race([work, enough]); } finally { clearTimeout(timer); }
}
