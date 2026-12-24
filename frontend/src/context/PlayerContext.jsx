import React, { createContext, useContext, useState, useEffect, useRef, useCallback } from 'react';
import { doc, onSnapshot } from 'firebase/firestore';
import { db } from '../services/firebase';
import { dbService, PLAYER_OWNED_KEYS } from '../services/db';
import { useAuth } from './AuthContext';
import { createSaver } from '../utils/sectionSaver';
import { openOutbox } from '../utils/outbox';

const PlayerContext = createContext();

/**
 * The player's own record, kept live.
 *
 * Two things the old version got wrong, both fixed here:
 *  1. It read the record ONCE. Two devices open at the same time meant the last save won
 *     and the other device's work vanished. Now we listen (`onSnapshot`), so a clip added
 *     on the phone appears on the laptop by itself.
 *  2. It wrote the WHOLE document on every change, password and role included. Now only
 *     the places that actually changed are written, on top of the newest copy.
 *
 * Saving itself lives in utils/sectionSaver.js. While a section has an edit that is not saved
 * yet, incoming data is applied to every OTHER section, never on top of what he is typing.
 */
export function PlayerProvider({ children }) {
  const { user } = useAuth();

  // Which document is his. Identity only — set from an async callback, never mid-render.
  const [target, setTarget] = useState(null);   // { uid, docId, missing }
  const [data, setData] = useState(null);       // the document contents
  const [saveStatus, setSaveStatus] = useState('idle');

  const saverRef = useRef(null);
  // What is on his screen, and whose record it is. Always changed together, through `show`.
  const latestRef = useRef(null);
  const show = useCallback((record) => { latestRef.current = record; setData(record); }, []);

  // 1. Find his document: id = auth uid for new records, an older uuid for legacy ones.
  useEffect(() => {
    if (!user) return undefined;
    let cancelled = false;

    dbService.getMyPlayerRecord(user.uid)
      .then((record) => {
        if (cancelled) return;
        setTarget({ uid: user.uid, docId: record?.id ?? null, missing: !record });
      })
      .catch(() => {
        if (!cancelled) setTarget({ uid: user.uid, docId: null, missing: true });
      });

    return () => { cancelled = true; };
  }, [user]);

  const resolved = !!user && target?.uid === user.uid;
  const docId = resolved ? target.docId : null;

  // 2. Stay subscribed to it, with one saver for this record.
  useEffect(() => {
    if (!docId) return undefined;
    let gone = false;
    let unsubscribe = () => {};
    let saver = null;

    openOutbox(docId).then((box) => {
      if (gone) return;
      saver = createSaver({
        box,
        commit: (key, base, local, isCancelled) => dbService.savePlayerSection(docId, key, base, local, isCancelled),
        onStatus: setSaveStatus,
        // His edit is in, together with what another device did in the same section. Show both.
        onSaved: (key, value) => { if (latestRef.current?.id === docId) show({ ...latestRef.current, [key]: value }); },
      });
      saver.start();
      saverRef.current = { docId, saver };

      let restored = false;
      unsubscribe = onSnapshot(
        doc(db, 'players', docId),
        (snap) => {
          if (gone || !snap.exists()) return;
          const next = { id: snap.id, ...snap.data() };
          if (latestRef.current) {
            for (const key of PLAYER_OWNED_KEYS) if (saver.has(key)) next[key] = latestRef.current[key];
          }
          if (!restored) { restored = true; Object.assign(next, saver.restore(next)); }
          show(next);
        },
        () => setSaveStatus('error'),
      );
    });

    // Send at once when he leaves the page, and when the connection comes back. `pagehide`
    // alone is not enough on a phone: switching apps often fires only `visibilitychange`.
    const flush = () => { saver?.flush(); };
    window.addEventListener('pagehide', flush);
    window.addEventListener('online', flush);
    document.addEventListener('visibilitychange', flush);

    return () => {
      gone = true;
      window.removeEventListener('pagehide', flush);
      window.removeEventListener('online', flush);
      document.removeEventListener('visibilitychange', flush);
      unsubscribe();
      saver?.stop();
      saverRef.current = null;
      show(null);
    };
  }, [docId, show]);

  // "Saved" is only news for two seconds.
  useEffect(() => {
    if (saveStatus !== 'saved') return undefined;
    const timer = setTimeout(() => setSaveStatus((s) => (s === 'saved' ? 'idle' : s)), 2000);
    return () => clearTimeout(timer);
  }, [saveStatus]);

  // 4. Stamp that he opened it, at most once an hour.
  //    This is what makes "who has gone quiet?" answerable on the admin side. It is thrown
  //    away silently on failure: a player must never see an error for a bookkeeping write.
  useEffect(() => {
    if (!docId) return;
    const key = `pph:lastSeen:${docId}`;
    let previous = 0;
    try { previous = Number(localStorage.getItem(key)) || 0; } catch { previous = 0; }
    if (Date.now() - previous < 3600000) return;
    dbService.touchLastSeen(docId)
      .then(() => { try { localStorage.setItem(key, String(Date.now())); } catch { /* private window */ } })
      .catch(() => {});
  }, [docId]);

  // 4b. Once Firebase says he has proved he owns his address, write it where the coach can
  //     match on it. Until then the record has no `authEmail` and no old record can be
  //     carried across to him — which is the point. See dbService.claimVerifiedEmail.
  const claimedRef = useRef(null);
  useEffect(() => {
    if (!docId || !user?.emailVerified || !user.email || !data) return;
    const real = user.email.trim().toLowerCase();
    if ((data.authEmail || '') === real) return;

    const attempt = `${docId}:${real}`;
    if (claimedRef.current === attempt) return;
    claimedRef.current = attempt;

    dbService.claimVerifiedEmail(docId, real)
      .catch(() => { claimedRef.current = null; });
  }, [docId, user?.emailVerified, user?.email, data]);

  // 5. If he changed his sign-in email, the record catches up here.
  //    The change itself happens in Firebase when he clicks the link in the new inbox, so
  //    this is the first moment the app can know about it.
  //
  //    `data.profile` is a fresh object on every snapshot, so this effect runs on every
  //    snapshot; the ref makes sure one mismatch produces one write attempt rather than one
  //    per snapshot. `touch: false` because copying his email across is not him adding
  //    something, and `updatedAt` is what the admin list reads as progress.
  const emailSyncedRef = useRef(null);
  useEffect(() => {
    if (!docId || !user?.email || !data?.profile) return;
    const stored = (data.profile.email || '').trim().toLowerCase();
    const real = user.email.trim().toLowerCase();
    if (!real || stored === real) return;

    const attempt = `${docId}:${real}`;
    if (emailSyncedRef.current === attempt) return;
    emailSyncedRef.current = attempt;

    dbService.updateProfileFields(docId, { email: real }, { touch: false })
      .catch(() => { emailSyncedRef.current = null; });   // let a failed write try again
  }, [docId, user?.email, data?.profile]);

  /** Name, position or email. Returns nothing; the snapshot brings the new value back. */
  const saveProfile = useCallback(async (fields) => {
    if (!docId) return;
    await dbService.updateProfileFields(docId, fields);
  }, [docId]);

  /**
   * Change one section of the record.
   * `sectionKey` is a top-level field the player owns; `updaterFn` receives that section only.
   */
  const updateSection = useCallback((sectionKey, updaterFn) => {
    if (!PLAYER_OWNED_KEYS.includes(sectionKey)) {
      console.warn(`Refusing to write "${sectionKey}" — not a player-owned section.`);
      return;
    }
    const current = latestRef.current;
    if (!docId || current?.id !== docId || saverRef.current?.docId !== docId) return;
    const before = current[sectionKey];
    const after = updaterFn(before);
    show({ ...current, [sectionKey]: after });
    saverRef.current.saver.edit(sectionKey, before, after);
  }, [docId, show]);

  const loading = !!user && (!resolved || (!!docId && !data));
  const notFound = resolved && target.missing;

  return (
    <PlayerContext.Provider value={{
      playerData: user ? data : null,
      docId,
      loading,
      notFound,
      saveStatus,
      updateSection,
      saveProfile,
    }}>
      {children}
    </PlayerContext.Provider>
  );
}

export const usePlayer = () => useContext(PlayerContext);
