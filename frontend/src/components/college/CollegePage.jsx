import { useState } from 'react';
import { ArrowRight, Clock, Mail, PauseCircle, Target } from 'lucide-react';
import { Button } from '../ui/Button';
import { useConfirm } from '../ui/ConfirmDialog';
import { Oops, Small, Step } from './parts';
import { ClipsStep, FactsStep, FormsStep, ListStep, ParentStep, WishesStep, YesStep } from './steps';
import { COLOURS, STEP_TITLES, turnText } from '../../utils/college';
import { cn } from '../../utils/cn';

const BODY = { facts: FactsStep, wishes: WishesStep, clips: ClipsStep, list: ListStep, yes: YesStep, parent: ParentStep, forms: FormsStep };

function note(key, view) {
  const open = view.schools.filter((s) => s.status === 'open');
  if (key === 'clips' && view.clips.length) return `${view.clips.length} saved`;
  if (key === 'list' && open.length) return `${open.length} colleges`;
  if (key === 'forms' && view.forms_open) return `${open.filter((s) => s.form_sent).length} of ${open.length} sent`;
  return '';
}

function Answers({ run }) {
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-3 gap-2 text-center">
        {[[run.sent, 'emails sent'], [run.coaches, 'coaches'], [run.answers.length, 'answers']].map(([n, t]) => (
          <div key={t} className="rounded-xl bg-black/25 border border-white/10 py-3"><span className="block text-xl font-semibold tabular-nums text-ink">{n}</span><span className="block text-xs text-ink-faint">{t}</span></div>
        ))}
      </div>
      {run.answers.length ? (
        <>
          <Small>The words of the coach are in your Gmail. You answer yourself, from your Gmail.</Small>
          <ul className="space-y-2">
            {run.answers.map((a, i) => {
              const c = COLOURS[a.colour] || COLOURS.yellow;
              return (
                <li key={`${a.at}${i}`} className={cn('rounded-xl border p-4', c.tone)}>
                  <span className="flex justify-between gap-3 text-[13px]"><b className="font-semibold">{c.label}</b><span className="text-ink-faint">{a.at ? new Date(a.at).toLocaleDateString() : ''}</span></span>
                  <span className="block text-[15px] text-ink mt-1">{a.school}</span>
                  <span className="block text-[13px] text-ink-muted mt-1 leading-relaxed">{a.move || 'Look at this one together with Coach Chris first.'}</span>
                </li>
              );
            })}
          </ul>
        </>
      ) : <Small>{run.sent ? 'No answer yet. Most coaches need days or weeks, and many never answer. That is normal.' : 'Your first emails come after your forms. You see every number here.'}</Small>}
    </div>
  );
}

/**
 * The whole college road of one player on one page: one line that says what to do now, then the steps, then the emails.
 * `readOnly` is what the coach sees: the same page, nothing can be pressed.
 */
export function CollegePage({ view, record, send, busy = '', error, bad = {}, email, readOnly = false, origin }) {
  const [openKey, setOpenKey] = useState(() => (readOnly || view.stop ? null : turnText(view).step || null));
  const { confirm, dialog } = useConfirm();
  const turn = turnText(view);
  const go = (key) => { setOpenKey(key); if (key) requestAnimationFrame(() => document.getElementById(`college-${key}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' })); };
  const act = async (name, body) => {
    const r = await send(name, body);
    // Saved and finished: open the next thing by itself. In the forms he stays where he is.
    if (r?.ok && r.on && !['form', 'stop', 'go'].includes(name)) go(turnText(r).step || null);
    return r;
  };
  const stop = async () => { if (await confirm({ title: 'Stop all emails?', body: 'No more emails go out for you. One email can be on its way already. You can start again here.', confirmText: 'Yes, stop' })) act('stop'); };
  const Icon = view.stop ? PauseCircle : turn.mine ? Target : view.turn === 'machine' ? Mail : Clock;

  return (
    <div className="space-y-5 -mx-3 sm:mx-0">
      {dialog}
      <div className={cn('rounded-2xl border p-4 sm:p-5', turn.mine ? 'border-brand/40 bg-brand/[0.08]' : 'border-white/10 bg-white/[0.04]')}>
        <div className="flex items-start gap-3.5">
          <span className="w-10 h-10 rounded-xl bg-brand/10 border border-brand/25 flex items-center justify-center flex-none"><Icon className="w-[18px] h-[18px] text-brand-light" /></span>
          <div className="min-w-0 flex-1">
            <p className="text-[13px] text-brand-light">{turn.mine ? (readOnly ? 'His turn' : 'Do this next') : 'Not your turn right now'}</p>
            <h3 className="text-lg font-semibold text-ink leading-snug mt-0.5">{turn.title}</h3>
            <p className="text-sm text-ink-muted mt-1 leading-relaxed">{turn.body}</p>
            {turn.step && openKey !== turn.step && !readOnly && <Button className="mt-4 min-h-[46px]" onClick={() => go(turn.step)}>Go to this step <ArrowRight className="w-4 h-4" /></Button>}
          </div>
        </div>
      </div>

      {error && !openKey && <Oops>{error}</Oops>}
      {view.dob_changed && !readOnly && <Oops>Your birthday in About me changed. Open step 1 and save it once more. If it changes who has to say yes, Coach Chris looks at it first.</Oops>}

      <fieldset disabled={readOnly} className="space-y-2.5 min-w-0">
        <legend className="sr-only">Your college steps</legend>
        {view.steps.map((s, i) => {
          const Body = BODY[s.key];
          return (
            <Step key={s.key} id={s.key} number={i + 1} title={STEP_TITLES[s.key]} done={s.done} note={note(s.key, view)} open={openKey === s.key} onToggle={() => go(openKey === s.key ? null : s.key)}>
              {openKey === s.key && error && !['load', 'stop', 'go'].includes(busy) && <Oops>{error}</Oops>}
              <Body key={s.key === 'list' ? view.list_id : s.key} view={view} record={record} send={act} busy={busy} bad={bad} email={email} origin={origin} />
            </Step>
          );
        })}
      </fieldset>

      <section className="rounded-2xl border border-white/[0.07] bg-white/[0.02] p-4 space-y-3">
        <h3 className="text-[15px] font-medium text-ink">Your emails to coaches</h3>
        <Small>{view.gmail.connected ? 'Your Gmail is connected.' : 'Your Gmail is not connected yet. We send you one link for that when your steps are done.'}</Small>
        <Answers run={view.run} />
      </section>

      {!readOnly && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
          <Small>{view.stop ? 'Your emails are stopped.' : 'You want to stop? No problem.'}</Small>
          {!view.stop ? <Button variant="danger" className="min-h-[46px]" loading={busy === 'stop'} disabled={!!busy} onClick={stop}>Stop my emails</Button>
            : view.stop.by === 'player' && <Button className="min-h-[46px]" loading={busy === 'go'} disabled={!!busy} onClick={() => act('go')}>Start again</Button>}
        </div>
      )}
    </div>
  );
}
