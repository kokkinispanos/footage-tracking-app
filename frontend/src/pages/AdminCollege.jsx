import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, RefreshCw } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { dbService } from '../services/db';
import { knock } from '../services/college';
import { AppHeader } from '../components/ui/AppHeader';
import { GlassCard } from '../components/ui/GlassCard';
import { Button } from '../components/ui/Button';
import { StatusPill } from '../components/ui/Brand';
import { useConfirm } from '../components/ui/ConfirmDialog';
import { Oops, Small } from '../components/college/parts';
import { SelectField, TextField } from '../components/hub/Field';
import { CollegePage } from '../components/college/CollegePage';
import { COACH_TURN } from '../utils/college';

const line = (p, on) => (p.stop ? `STOPPED: ${p.stop}` : p.turn === 'machine' ? (on ? 'Running' : 'Ready, but the email machine is off') : COACH_TURN[p.what] || p.what);

/** The coach's list. `ask` and `players` can be handed in, so the demo shows the same screen with made-up people. */
export function CollegeDesk({ ask, players }) {
  const [rows, setRows] = useState(null);
  const [on, setOn] = useState(false);
  const [look, setLook] = useState(null);
  const [error, setError] = useState('');
  const [said, setSaid] = useState('');
  const [busy, setBusy] = useState('');
  const [pick, setPick] = useState('');
  const [typed, setTyped] = useState('');
  const { confirm, dialog } = useConfirm();

  const send = useCallback(async (act, body = {}, note = '') => {
    setBusy(act + (body.player_id || '')); setError(''); setSaid('');
    const r = await ask(act, body);
    setBusy('');
    if (r.players) { setRows(r.players); setOn(r.machine === true); }
    if (!r.ok) setError(r.error || 'This did not work. Try again.'); else setSaid(note);
    if (r.ok && act === 'look') setLook({ id: body.player_id, view: r.view });
    return r;
  }, [ask]);
  useEffect(() => { Promise.resolve().then(() => send('overview')); }, [send]);

  const hubOf = (p) => players.find((x) => x.id === p.hub_uid);
  const born = (p) => (typeof p?.identity?.dateOfBirth === 'string' ? p.identity.dateOfBirth : '');
  const copyLink = async (p) => { try { await navigator.clipboard.writeText(`${window.location.origin}/parent#${p.parent_link}`); setSaid('The link for his parent is copied.'); } catch { setError('Your browser did not let us copy.'); } };
  const started = new Set((rows || []).map((r) => r.hub_uid));
  const free = players.filter((p) => p.authUid && p.authEmail && !started.has(p.id));
  const chosen = free.find((p) => p.id === pick);
  const start = async () => {
    const name = chosen.profile?.fullName || chosen.authEmail;
    if (!await confirm({ title: `Start the college road for ${name}?`, body: `His birthday in the hub: ${born(chosen) || 'empty'}. Is that right? Under 18, a parent has to say yes too. He sees the tab My college in his hub. No email goes out before he and his parent said yes, his forms are sent and his Gmail is connected.`, confirmText: 'Yes, start' })) return;
    const r = await send('start', { hub_uid: chosen.id, player_id: typed.trim() }, `${name} is started. Tell him: open your hub, tab My college.`);
    if (r.ok) { setPick(''); setTyped(''); }
  };
  const order = (p) => (p.stop ? 3 : p.turn === 'coach' ? 0 : p.turn === 'machine' ? 2 : 1);

  return (
    <div className="space-y-5">
      {dialog}
      {error && <Oops>{error}</Oops>}
      {said && <p role="status" className="text-sm text-success bg-success/10 border border-success/25 rounded-xl px-4 py-3">{said}</p>}

      <GlassCard className="space-y-4">
        <h2 className="font-semibold">Start a player</h2>
        <Small>Only a player who confirmed his email in the hub is in this list. His row in the Players sheet and his player card must have the same email.</Small>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <SelectField label="Player" value={pick} onChange={setPick} options={free.map((p) => ({ value: p.id, label: `${p.profile?.fullName || 'No name'} (${p.authEmail})` }))} />
          <TextField label="His player id, only if his emails are not the same" value={typed} onChange={setTyped} placeholder="leave this empty" />
        </div>
        <Button className="min-h-[46px]" disabled={!chosen || !!busy || !rows} loading={busy.startsWith('start')} onClick={start}>Start his college emails</Button>
      </GlassCard>

      <GlassCard className="space-y-3">
        <Small>{on ? 'The email machine is ON.' : 'The email machine is OFF. Nobody gets an email.'}</Small>
        <h2 className="font-semibold">College players {rows ? `(${rows.length})` : ''}</h2>
        {rows && !rows.length && <Small>Nobody is started yet.</Small>}
        {[...(rows || [])].sort((a, b) => order(a) - order(b)).map((p) => (
          <div key={p.player_id} className="rounded-xl bg-black/25 border border-white/10 p-4 space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-medium">{p.name}</span>
              <StatusPill tone={p.stop ? 'error' : p.turn === 'coach' ? 'warning' : p.turn === 'machine' ? 'success' : 'neutral'}>{line(p, on)}</StatusPill>
              {p.hold && <StatusPill tone="error">Inbox on hold: {p.hold}</StatusPill>}
            </div>
            {p.parent_said && <div className="rounded-xl border border-warning/25 bg-warning/[0.06] p-3 space-y-2"><Small className="text-ink">On the parent page: {p.parent_said.by}</Small>{p.parent_said.same && <Small className="text-error">Careful: this is the same email as the player.</Small>}<Small>{p.parent_said.file ? `Parent email we have on file: ${p.parent_said.file}` : 'We have no parent email on file.'} Call or write to the parent first. Then press one of these.</Small></div>}
            {born(hubOf(p)) && p.dob && born(hubOf(p)) !== p.dob && <Small className="text-warning">His birthday in the hub is {born(hubOf(p))}, but we started with {p.dob}. Check his passport.</Small>}
            {p.history && <Small>His words: {p.history.replace(/^ask: ?/, '')}</Small>}
            <Small>{p.steps_done} of {p.steps} steps. {p.schools} colleges, {p.forms_left} forms left. {p.sent} emails to {p.coaches} coaches, {p.answers} answers. Gmail {p.mailbox || 'not given'}: {p.gmail ? 'connected' : 'not connected'}.</Small>
            <div className="flex flex-wrap gap-2">
              <Button variant="secondary" className="min-h-[42px]" disabled={!!busy} loading={busy === `look${p.player_id}`} onClick={() => (look?.id === p.player_id ? setLook(null) : send('look', { player_id: p.player_id }))}>{look?.id === p.player_id ? 'Close his page' : 'See his page'}</Button>
              {p.what === 'video' && p.hub_uid && <Link to={`/admin/player/${p.hub_uid}`} className="inline-flex items-center rounded-xl px-4 min-h-[42px] text-sm border border-white/10 bg-white/[0.06] hover:bg-white/10">Open his hub</Link>}
              {p.parent_said && <Button className="min-h-[42px]" disabled={!!busy} onClick={async () => { if (await confirm({ title: 'Is this really his parent?', body: `You talked to this person: ${p.parent_said.by}.`, confirmText: 'Yes, this is the parent' })) send('parent', { player_id: p.player_id, said_at: p.parent_said.at }, 'Saved. He can go on.'); }}>This is the parent</Button>}
              {p.parent_said && <Button variant="ghost" className="min-h-[42px]" disabled={!!busy} onClick={() => send('parent_no', { player_id: p.player_id }, 'Cleared. The parent has to say yes again.')}>Not the parent</Button>}
              {p.minor && p.parent_link && !p.parent_said && <Button variant="ghost" className="min-h-[42px]" onClick={() => copyLink(p)}>Copy the parent link</Button>}
              {born(hubOf(p)) && p.dob && born(hubOf(p)) !== p.dob && <Button className="min-h-[42px]" disabled={!!busy} onClick={async () => { if (await confirm({ title: `Born on ${born(hubOf(p))}?`, body: 'You checked it, for example in his passport.', confirmText: 'Yes, this is right' })) send('dob', { player_id: p.player_id, dob: born(hubOf(p)) }, 'Saved.'); }}>His birthday is right</Button>}
              {!p.gmail && p.mailbox && <Button variant="ghost" className="min-h-[42px]" disabled={!!busy} onClick={async () => { if (await confirm({ title: 'Ask for his yes again?', body: 'For a wrong Gmail. His yes and the yes of his parent are taken away, and they say it once more.', confirmText: 'Yes, ask again' })) send('redo', { player_id: p.player_id }, 'Done. He changes his Gmail in About me and says yes again.'); }}>Wrong Gmail</Button>}
              {p.history && <Button className="min-h-[42px]" disabled={!!busy} onClick={async () => { if (await confirm({ title: 'Is he clear?', body: 'You looked at it, and he may be emailed to college coaches.', confirmText: 'Yes, he is clear' })) send('clear', { player_id: p.player_id }, 'Saved.'); }}>He is clear</Button>}
              {!p.stop ? <Button variant="danger" className="min-h-[42px]" disabled={!!busy} onClick={async () => { if (await confirm({ title: `Stop ${p.name}?`, body: 'No more emails go out for him.', confirmText: 'Yes, stop' })) send('stop', { player_id: p.player_id }, 'Stopped.'); }}>Stop</Button>
                : <Button variant="secondary" className="min-h-[42px]" disabled={!!busy} onClick={async () => { if (await confirm({ title: `Start ${p.name} again?`, body: `He was stopped like this: ${p.stop}. ${/parent:/.test(p.stop) ? 'A PARENT stopped it. Did you talk to that parent, and does the parent want to go on?' : 'Did you talk to him first?'}`, confirmText: 'Yes, start again' })) send('go', { player_id: p.player_id, seen: p.stop, parent_ok: /parent:/.test(p.stop) }, 'Started again.'); }}>Start again</Button>}
            </div>
            {look?.id === p.player_id && look.view && <div className="border-t border-white/10 pt-4"><CollegePage view={look.view} record={{}} send={async () => null} readOnly /></div>}
          </div>
        ))}
      </GlassCard>
    </div>
  );
}

export function AdminCollege() {
  const { user, logout } = useAuth();
  const [players, setPlayers] = useState([]);
  const [turn, setTurn] = useState(0);
  const ask = useCallback((act, body) => knock(act, body, { as: 'coach' }), []);
  useEffect(() => { dbService.getAllPlayers().then(setPlayers).catch(() => {}); }, [turn]);
  return (
    <div className="min-h-dvh pb-20">
      <AppHeader subtitle="Admin" userName={user?.displayName || user?.email} onLogout={logout} right={<Button variant="ghost" size="sm" onClick={() => setTurn(turn + 1)} aria-label="Refresh"><RefreshCw className="w-4 h-4" /></Button>} />
      <main className="max-w-5xl mx-auto px-4 sm:px-6 pt-7 space-y-5">
        <Link to="/admin" className="inline-flex items-center gap-1.5 text-sm text-ink-muted hover:text-ink min-h-[40px]"><ArrowLeft className="w-4 h-4" /> All players</Link>
        <h1 className="text-2xl sm:text-3xl font-semibold">College emails</h1>
        <CollegeDesk key={turn} ask={ask} players={players} />
      </main>
    </div>
  );
}
