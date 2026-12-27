import { useCallback, useEffect } from 'react';
import { knock } from '../../services/college';
import { useCollege } from './useCollege';

const KEY = 'pph-college';
const remember = (on) => { try { if (on) localStorage.setItem(KEY, '1'); else localStorage.removeItem(KEY); } catch { /* private window */ } };
const known = () => { try { return localStorage.getItem(KEY) === '1'; } catch { return false; } };

/** His college road, for the hub. `show` = the tab is there: the door said so, or it was there last time and the door is silent now. */
export function useMyCollege(user, birthday) {
  const ask = useCallback((act, body) => knock(act, body), []);
  const college = useCollege(ask, { start: !!user?.emailVerified });
  const { view, off, send } = college;

  useEffect(() => { if (view) remember(true); else if (off) remember(false); }, [view, off]);
  // About me shows another birthday than his college road: tell the door. It decides what that means.
  const changed = view?.dob_changed === true;
  useEffect(() => { if (changed) Promise.resolve().then(() => send('dob')); }, [changed, send]);

  // He changed his birthday on this very page. The answer is saved within a second or two, then we ask the door again.
  const other = !!view && /^\d{4}-\d\d-\d\d$/.test(birthday || '') && birthday !== view.dob;
  useEffect(() => { if (!other) return undefined; const t = setTimeout(() => send('load'), 4000); return () => clearTimeout(t); }, [other, birthday, send]);

  return { ...college, show: !!view || (!off && known()) };
}
