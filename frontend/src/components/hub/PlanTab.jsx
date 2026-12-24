import { useState } from 'react';
import { ArrowLeft, ArrowRight, Check, ChevronDown, Lock, ListChecks } from 'lucide-react';
import { usePlayer } from '../../context/PlayerContext';
import { setIn, getIn } from '../../utils/nested';
import { quickPath, needsParent } from '../../utils/planCatalog';
import {
  visibleScreens, screenState, countPlan, firstOpenScreen, isAnswered, isMust, quickAnswer,
  anyFieldFilled, readField, fieldShows, healthOpen, healthDeclined,
} from '../../utils/planCompletion';
import { SectionShell } from '../dashboard/SectionShell';
import { AdminNoteField } from '../dashboard/AdminNoteField';
import { Button } from '../ui/Button';
import { ConsentField } from './Field';
import { PlanField, ParentConsentField } from './PlanFields';
import { useConfirm } from '../ui/ConfirmDialog';
import { cn } from '../../utils/cn';

const quickButton = "text-[13px] px-3.5 py-2 rounded-full border border-dashed border-white/20 text-ink-muted "
  + "hover:text-ink hover:border-white/40 transition-all min-h-[40px]";

function Question({ q, record, write, readOnly }) {
  const quick = quickAnswer(q, record);
  const answered = isAnswered(q, record);
  const must = isMust(q, record);
  const filled = anyFieldFilled(q, record);
  const isYes = q.fields.some((f) => ['consent', 'parentConsent'].includes(f.type));
  // What he typed always wins over a quick answer, so the quick one only shows on an empty box.
  const quickShows = quick && !filled;

  return (
    <div className="rounded-xl bg-black/20 border border-white/[0.07] p-4 space-y-3">
      <div>
        <h3 className="text-sm font-semibold text-ink leading-snug flex items-start gap-2">
          <span className="flex-1">
            {readOnly && <span className="text-ink-faint font-normal mr-1.5">{q.id}</span>}
            {q.label}
            {!must && <span className="font-normal text-ink-faint"> (you can skip this)</span>}
          </span>
          {answered && <Check className="w-4 h-4 text-success flex-none mt-0.5" aria-label="Answered" />}
          {readOnly && must && !answered && <span className="text-xs font-normal text-warning flex-none">missing</span>}
        </h3>
        {q.hint && !readOnly && <p className="text-[13px] text-ink-muted mt-1 leading-relaxed">{q.hint}</p>}
      </div>

      {quickShows ? (
        <div className="flex items-center justify-between gap-3 rounded-xl bg-white/[0.04] border border-white/10 px-4 py-3">
          <span className="text-sm text-ink">{quick === 'none' ? q.none : readOnly ? 'He does not know' : 'I do not know'}</span>
          {!readOnly && (
            <button type="button" onClick={() => write(quickPath(q), '')} className="text-[13px] text-brand-light hover:underline py-1">
              Change
            </button>
          )}
        </div>
      ) : (
        <>
          <div className={cn('grid grid-cols-1 gap-3', q.fields.length > 1 && 'sm:grid-cols-2')}>
            {q.fields.filter((f) => fieldShows(f, record)).map((f) => (
              <div key={f.path.join('.')} className={cn(!['text', 'email', 'tel', 'date'].includes(f.type) && 'sm:col-span-2')}>
                <PlanField field={f} name={q.label} value={readField(q, f, record)} readOnly={readOnly} onChange={(v) => write([q.section, ...f.path], v)} />
              </div>
            ))}
          </div>
          {!readOnly && !filled && (q.none || (!isYes && !q.noUnknown)) && (
            <div className="flex flex-wrap gap-2">
              {q.none && <button type="button" className={quickButton} onClick={() => write(quickPath(q), 'none')}>{q.none}</button>}
              {!isYes && !q.noUnknown && <button type="button" className={quickButton} onClick={() => write(quickPath(q), 'unknown')}>I do not know</button>}
            </div>
          )}
        </>
      )}
    </div>
  );
}

/** Health questions open only after a yes, and closing them again deletes what was there. */
function HealthGate({ record, write, readOnly }) {
  const { confirm, dialog } = useConfirm();
  const own = getIn(record, ['playerCard', 'body', 'consent'], null);
  const parent = getIn(record, ['playerCard', 'body', 'parentConsent'], null);

  const declined = healthDeclined(record);

  const change = async (key, v) => {
    const taken = getIn(record, ['playerCard', 'body', key, 'agreed'], false) === true && !v.agreed;
    if (taken) {
      const ok = await confirm({
        title: 'Take this yes back?',
        body: 'We delete your health answers right away. You can fill them in again later.',
        confirmText: 'Yes, delete them',
      });
      if (ok) write(['playerCard', 'body'], { declined: true });
      return;
    }
    write(['playerCard', 'body'], (body) => ({ ...(body || {}), [key]: v, declined: false }));
  };

  return (
    <div className="space-y-3">
      {dialog}
      <div className="flex items-start gap-2.5 rounded-xl border border-white/10 bg-white/[0.04] px-4 py-3">
        <Lock className="w-4 h-4 flex-none mt-0.5 text-ink-muted" />
        <p className="text-[13px] text-ink-muted leading-relaxed">
          We ask so nobody sends you to a trial when you are hurt. You can say no and everything else still works.
        </p>
      </div>
      <ConsentField
        label="Yes, my coach here can keep my health answers." readOnly={readOnly} value={own}
        why="Take it back any time and we delete them." onChange={(v) => change('consent', v)}
      />
      {needsParent(record) && (
        <ParentConsentField
          label="Yes, I am his parent and he can answer the health questions." readOnly={readOnly} value={parent}
          why="We need this for every player under 18, and when there is no birthday in the app yet."
          onChange={(v) => change('parentConsent', v)}
        />
      )}
      {!healthOpen(record) && (declined ? (
        <p className="text-[13px] text-ink-muted">
          {readOnly ? 'He said no to these questions.' : 'You said no. That is fine. Tick yes any time if you change your mind.'}
        </p>
      ) : !readOnly && (
        <button type="button" className={quickButton} onClick={() => write(['playerCard', 'body'], { declined: true })}>
          No, skip these questions
        </button>
      ))}
    </div>
  );
}

function ScreenBody({ screen, state, record, write, readOnly }) {
  return (
    <div className="space-y-3">
      <p className="text-[13px] text-ink-muted leading-relaxed">{screen.intro}</p>
      {screen.health && <HealthGate record={record} write={write} readOnly={readOnly} />}
      {state.open && state.shown.map((q) => (
        <Question key={q.id} q={q} record={record} write={write} readOnly={readOnly} />
      ))}
    </div>
  );
}

/**
 * My game plan.
 *
 * One topic open at a time, with Back and Next, because thirty questions in one scroll is a
 * wall. He can leave whenever he wants: each answer is saved the moment he gives it, and the
 * list at the top always shows which topics are still open.
 */
export function PlanTab({ adminMode = false, overrideData = null, adminDocId, adminNotes, index = 11 }) {
  const context = usePlayer();
  const record = adminMode ? overrideData : context.playerData;
  const screens = visibleScreens(record);
  const [openKey, setOpenKey] = useState(() => (adminMode ? null : (firstOpenScreen(record) || screens[0]).key));
  const count = countPlan(record);

  const write = ([section, ...path], value) => {
    if (adminMode) return;
    // A function gets the newest stored value, never the copy that is on the screen.
    context.updateSection(section, (current) => (
      setIn(current, path, typeof value === 'function' ? value(getIn(current, path, null)) : value)));
  };

  const go = (key) => {
    setOpenKey(key);
    if (key) requestAnimationFrame(() => document.getElementById(`plan-${key}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  };

  const missing = adminMode ? screens.flatMap((s) => screenState(s, record).missing) : [];

  return (
    <SectionShell
      icon={ListChecks} index={index} title="My game plan"
      description="Answer these once and we never have to ask you again. Do one topic, take a break, come back later. It is all saved."
      count={count.done} target={count.total}
    >
      {adminMode && (
        <p className={cn('text-[13px] leading-relaxed', missing.length ? 'text-warning' : 'text-success')}>
          {missing.length ? `Still missing: ${missing.map((q) => q.id).join(', ')}.` : 'Every question we must have is answered.'}
        </p>
      )}
      <div className="space-y-2.5">
        {screens.map((screen, i) => {
          const state = screenState(screen, record);
          const open = openKey === screen.key;
          return (
            <div key={screen.key} id={`plan-${screen.key}`} className="scroll-mt-24 rounded-2xl border border-white/[0.07] bg-white/[0.02]">
              <button
                type="button" aria-expanded={open} onClick={() => go(open ? null : screen.key)}
                className="w-full flex items-center gap-3 px-4 py-3.5 text-left min-h-[56px]"
              >
                <span className={cn('w-7 h-7 rounded-full border flex items-center justify-center flex-none text-xs',
                  state.complete ? 'bg-success/10 border-success/30 text-success' : 'border-white/15 text-ink-faint')}>
                  {state.complete ? <Check className="w-3.5 h-3.5" /> : i + 1}
                </span>
                <span className="flex-1 min-w-0 text-[15px] font-medium text-ink">{screen.title}</span>
                <span className="text-[13px] tabular-nums text-ink-faint flex-none">{state.total ? `${state.done} of ${state.total}` : state.declined ? 'skipped' : 'extra'}</span>
                <ChevronDown className={cn('w-4 h-4 text-ink-faint flex-none transition-transform', open && 'rotate-180')} />
              </button>
              {open && (
                <div className="px-2 sm:px-4 pb-4">
                  <ScreenBody screen={screen} state={state} record={record} write={write} readOnly={adminMode} />
                  {!adminMode && (
                    <div className="flex items-center justify-between gap-3 pt-4">
                      <Button variant="ghost" size="sm" className="gap-1.5" disabled={i === 0} onClick={() => go(screens[i - 1].key)}>
                        <ArrowLeft className="w-4 h-4" /> Back
                      </Button>
                      {i < screens.length - 1 ? (
                        <Button size="sm" className="gap-1.5" onClick={() => go(screens[i + 1].key)}>
                          Next <ArrowRight className="w-4 h-4" />
                        </Button>
                      ) : <Button size="sm" onClick={() => go(null)}>Done</Button>}
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
      {adminMode && (
        <AdminNoteField docId={adminDocId} noteKey="gamePlan" initialValue={adminNotes?.perClip?.gamePlan || ''} />
      )}
    </SectionShell>
  );
}
