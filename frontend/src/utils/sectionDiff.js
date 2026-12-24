/**
 * What did he really change in one section?
 *
 * The app used to send the WHOLE section after every edit. With the hub open on a phone and a
 * laptop, one of them could write its old copy over what the other had just done: an answer
 * gone, or health answers back that he had deleted. Now only the changed places are sent.
 *
 *   base    the section as it was when he started typing
 *   local   the section on his screen now
 *   remote  the newest one we know from the server, with the other device's work in it
 *
 * Pure on purpose, so tests/plan.test.mjs can check it without a browser.
 */

export const REMOVED = Symbol('removed');

const isMap = (v) => !!v && typeof v === 'object' && [Object.prototype, null].includes(Object.getPrototypeOf(v));
const hasIds = (list) => Array.isArray(list) && list.every((x) => isMap(x) && typeof x.id === 'string' && x.id)
  && new Set(list.map((x) => x.id)).size === list.length;

export function same(a, b) {
  if (Object.is(a, b)) return true;
  if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every((x, i) => same(x, b[i]));
  if (!isMap(a) || !isMap(b)) return false;
  const keys = Object.keys(a);
  return keys.length === Object.keys(b).length && keys.every((k) => k in b && same(a[k], b[k]));
}

function mergeRows(base, local, remote) {
  const find = (list, id) => list.find((x) => x.id === id);
  const kept = [];
  remote.forEach((r) => {
    const was = find(base, r.id);
    const mine = find(local, r.id);
    if (!mine && was) return;                       // he deleted it here
    kept.push(mine ? merge(was, mine, r) : r);
  });
  local.forEach((mine) => {
    if (find(remote, mine.id)) return;
    const was = find(base, mine.id);
    // Deleted on the other device. It stays gone, unless he changed it here in the meantime.
    if (!was || !same(was, mine)) kept.push(mine);
  });
  const order = (list) => list.map((x) => x.id).filter((id) => find(base, id) && find(local, id));
  if (same(order(base), order(local))) return kept;
  const mine = local.map((x) => x.id);
  const place = (x) => (mine.includes(x.id) ? mine.indexOf(x.id) : mine.length);
  return kept.map((x, i) => [x, i]).sort((a, b) => place(a[0]) - place(b[0]) || a[1] - b[1]).map(([x]) => x);
}

/** His changes on top of the newest version. Where both changed the same thing, his screen wins. */
export function merge(base, local, remote) {
  if (same(local, base) || same(local, remote)) return remote;
  if (same(remote, base) || remote === undefined) return local;
  if (isMap(local) && isMap(remote)) {
    const was = isMap(base) ? base : {};
    const out = {};
    new Set([...Object.keys(remote), ...Object.keys(local)]).forEach((k) => {
      const v = merge(was[k], local[k], remote[k]);
      if (v !== undefined) out[k] = v;
    });
    return out;
  }
  if (hasIds(local) && hasIds(remote)) return mergeRows(hasIds(base) ? base : [], local, remote);
  return local;
}

/** The list of places to write: [{ path, value }], where value REMOVED means take it out. */
export function sectionChanges(base, local, remote, path = []) {
  if (same(base, local)) return [];
  if (local === undefined) return [{ path, value: REMOVED }];
  if (isMap(local) && Object.keys(local).length > 0 && (isMap(base) || base === undefined)) {
    const was = base || {};
    const now = isMap(remote) ? remote : {};
    return [...new Set([...Object.keys(was), ...Object.keys(local)])]
      .flatMap((k) => sectionChanges(was[k], local[k], now[k], [...path, k]));
  }
  if (isMap(local) && Object.keys(local).length === 0 && isMap(base)) {
    return Object.keys(base).map((k) => ({ path: [...path, k], value: REMOVED }));
  }
  return [{ path, value: Array.isArray(local) ? merge(base, local, remote) : local }];
}
