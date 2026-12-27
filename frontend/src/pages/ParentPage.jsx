import { useCallback, useState } from 'react';
import { CheckCircle2, ShieldCheck } from 'lucide-react';
import { knock } from '../services/college';
import { useCollege } from '../components/college/useCollege';
import { Oops, Small, Tick, Words } from '../components/college/parts';
import { TextField } from '../components/hub/Field';
import { Button } from '../components/ui/Button';
import { GlassCard } from '../components/ui/GlassCard';
import { Splash } from '../components/ui/Splash';
import { Wordmark } from '../components/ui/Brand';
import { useConfirm } from '../components/ui/ConfirmDialog';

const Shell = ({ children }) => (
  <div className="min-h-dvh px-4 py-6 sm:py-10">
    <main className="max-w-xl mx-auto space-y-5">
      <Wordmark sub="For parents" />
      {children}
    </main>
  </div>
);

/** What the parent sees. `college` is the same small machine the player's page uses, so the demo can hand in its own. */
export function ParentView({ college }) {
  const { view, error, bad, busy, off, asked, send } = college;
  const [f, setF] = useState({ name: '', email: '', agree: false });
  const [all, setAll] = useState(false);
  const { confirm, dialog } = useConfirm();

  if (!view && off) return <Shell><GlassCard><h1 className="text-xl font-semibold">This link does not work</h1><Small className="mt-2">Ask your son for the link again. It is on his page, in the step for his parent.</Small></GlassCard></Shell>;
  if (!view && error) return <Shell><Oops>{error}</Oops><Button onClick={() => send('load')}>Try again</Button></Shell>;
  if (!view) return <Splash label="One moment" />;

  const name = view.first || 'Your son';
  const stop = async () => { if (await confirm({ title: 'Stop all emails?', body: `No more emails go out for ${name}. One email can be on its way already. To start again, you talk to us first.`, confirmText: 'Yes, stop' })) send('stop'); };
  const running = (
    <GlassCard className="space-y-3">
      <h2 className="font-semibold">{view.done ? 'You can stop at any time' : 'You do not want this?'}</h2>
      <Small>{view.stop ? (view.stop.mine ? 'You stopped the emails. Nothing goes out.' : 'The emails are paused right now. Nothing goes out.') : view.done ? 'One button, and no more emails go out. Keep this link for that.' : 'Press this button. Then no emails go out, and we know about it.'}</Small>
      <Small>{view.run.sent} emails sent to {view.run.coaches} coaches. {view.run.answers} answers.</Small>
      {asked && <Small className="text-success">We got it. We call you or write to you, and then it starts again.</Small>}
      {!view.stop?.mine ? <Button variant="danger" className="min-h-[46px]" disabled={!!busy} loading={busy === 'stop'} onClick={stop}>Stop the emails</Button>
        : !asked && <Button className="min-h-[46px]" disabled={!!busy} loading={busy === 'go'} onClick={() => send('go')}>I want to start again</Button>}
    </GlassCard>
  );

  if (view.done) {
    return (
      <Shell>
        {dialog}
        <GlassCard className="space-y-2">
          <CheckCircle2 className="w-9 h-9 text-success" />
          <h1 className="text-xl font-semibold">Thank you, {view.by}</h1>
          <Small>{view.checked ? `Your yes is saved. ${name} can go on now.` : `Your yes is saved. We write to you or call you once, so we know it is really you. Then ${name} can go on.`}</Small>
        </GlassCard>
        {error && <Oops>{error}</Oops>}
        {running}
      </Shell>
    );
  }
  if (!view.need) return <Shell>{dialog}<GlassCard><h1 className="text-xl font-semibold">Nothing to do here</h1><Small className="mt-2">{name} is 18, so he says yes himself.</Small></GlassCard></Shell>;
  if (!view.ready) return <Shell>{dialog}<GlassCard><h1 className="text-xl font-semibold">{name} is not finished yet</h1><Small className="mt-2">He looks at his college list first. Open this link again when he is done.</Small></GlassCard>{running}</Shell>;

  return (
    <Shell>
      {dialog}
      <GlassCard className="space-y-4">
        <h1 className="text-2xl font-semibold leading-tight">{name} needs your yes</h1>
        <p className="text-[15px] text-ink-muted leading-relaxed">
          {name} wants to play soccer at a college in the US. We help him write to the coaches. He is under 18, so we only start when a parent says yes. It takes 2 minutes.
        </p>
        {view.again && <p className="text-sm text-warning">You said yes before. {name} put a new college on his list, so please look at it once more.</p>}
        <div className="rounded-xl bg-black/25 border border-white/10 p-4 space-y-2">
          <p className="text-sm text-ink font-medium">What happens after your yes</p>
          <Small>1. Short emails go to college soccer coaches, from his own Gmail{view.gmail ? ` (${view.gmail})` : ''}. At most 3 coaches at each college, and at most 3 emails to each coach. We stop at a college when somebody there answers.</Small>
          <Small>2. The coaches answer to his Gmail. He answers them himself, not us.</Small>
          <Small>3. Nothing is signed and nothing is paid here. This yes is only for the emails.</Small>
        </div>
        <div>
          <p className="text-sm text-ink font-medium">What the coaches read about him</p>
          <dl className="mt-2 grid grid-cols-[auto,1fr] gap-x-4 gap-y-1 text-[13px]">{(view.uses || []).map(([k, v]) => <div key={k} className="contents"><dt className="text-ink-faint">{k}</dt><dd className="text-ink break-words">{v}</dd></div>)}</dl>
        </div>
        <div>
          <p className="text-sm text-ink font-medium">His list has {view.schools.length} colleges</p>
          <ul className="mt-2 space-y-1">{view.schools.slice(0, all ? undefined : 5).map((s) => <li key={s.name + s.state} className="text-[13px] text-ink-muted">{s.name}, {[s.city, s.state].filter(Boolean).join(', ')}</li>)}</ul>
          {view.schools.length > 5 && <button type="button" onClick={() => setAll(!all)} className="min-h-[44px] text-sm text-brand-light hover:underline">{all ? 'Show fewer' : `Show all ${view.schools.length}`}</button>}
        </div>
      </GlassCard>

      <GlassCard className="space-y-4">
        <h2 className="flex items-center gap-2 font-semibold"><ShieldCheck className="w-5 h-5 text-brand-light" /> You say yes to this</h2>
        <Words words={view.words} />
        <TextField label="Your first and last name" value={f.name} onChange={(v) => setF({ ...f, name: v })} placeholder="Anna Martin" />
        <TextField label="Your own email" type="email" inputMode="email" value={f.email} onChange={(v) => setF({ ...f, email: v })} hint={view.email_hint ? `The one we have for you looks like this: ${view.email_hint}` : `Yours, not the email of ${name}.`} />
        <Tick checked={f.agree} onChange={(v) => setF({ ...f, agree: v })}>I am his parent or guardian, I read this and I say yes</Tick>
        {error && <Oops>{error}{bad.name || ''}</Oops>}
        <Button className="w-full min-h-[52px] text-base" loading={busy === 'yes'} disabled={!!busy || !f.agree || !f.name.trim() || !f.email.trim()} onClick={() => send('yes', { version: view.version, list_id: view.list_id, agree: true, name: f.name, email: f.email })}>Save my yes</Button>
        <Small>Without your yes, nothing new goes out. We never ask you for a password or a card.</Small>
      </GlassCard>
      {running}
    </Shell>
  );
}

/** Opened with the secret link. The secret sits after the #, so no server ever writes it into a log. */
export function ParentPage() {
  const [token] = useState(() => window.location.hash.slice(1));
  const ask = useCallback((act, body) => knock(act, body, { parent: token || 'none' }), [token]);
  return <ParentView college={useCollege(ask)} />;
}
