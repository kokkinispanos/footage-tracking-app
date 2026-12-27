import { useMemo, useState } from 'react';
import { Plus, Share2, Trash2, Undo2, X } from 'lucide-react';
import { Button } from '../ui/Button';
import { TextField, SelectField, ChoiceField, TextArea } from '../hub/Field';
import { CopyChip, OutLink, Pick, SchoolFacts, Small, Tick, Words } from './parts';
import {
  BUDGETS, HEIGHTS, LEVELS, POSITIONS, REGIONS, STATES, copyList, hubClips, prefillFacts, prefillWishes, youtubeId,
} from '../../utils/college';
import { cn } from '../../utils/cn';

const Bad = ({ text }) => (text ? <p className="text-[13px] text-error mt-1.5">{text}</p> : null);
const save = 'w-full sm:w-auto min-h-[48px]';

export function FactsStep({ view, record, send, busy, bad }) {
  const [f, setF] = useState(() => prefillFacts(record, view.facts?.first ? view.facts : null));
  const set = (k) => (v) => setF((o) => ({ ...o, [k]: v }));
  const field = (k, node) => <div>{node}<Bad text={bad[k]} /></div>;
  return (
    <>
      <Small>Coaches read these facts in our email. Everything must be true. We filled in what we already know.</Small>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {field('first', <TextField label="First name" value={f.first} onChange={set('first')} />)}
        {field('last', <TextField label="Last name" value={f.last} onChange={set('last')} />)}
        {field('pos1', <SelectField label="Your best position" value={f.pos1} onChange={set('pos1')} options={POSITIONS} />)}
        {field('pos2', <SelectField label="Second position, if you have one" value={f.pos2} onChange={set('pos2')} options={POSITIONS} placeholder="None" />)}
        {field('height', <SelectField label="Height, without shoes" value={f.height} onChange={set('height')} options={HEIGHTS} />)}
        {field('year', <TextField label="Year you finish high school" value={f.year} onChange={set('year')} inputMode="numeric" placeholder="2028" />)}
        {field('gpa', <TextField label="GPA, only if your school gives you one from 0 to 4" value={f.gpa} onChange={set('gpa')} inputMode="decimal" placeholder="3.4" hint="Another kind of grades? Leave it empty." />)}
        {field('from', <TextField label="Where you are from" value={f.from} onChange={set('from')} placeholder="Leeds, England" />)}
        {field('phone', <TextField label="Phone number" value={f.phone} onChange={set('phone')} type="tel" inputMode="tel" placeholder="+44 7700 900000" hint="Start with your country code." />)}
        {field('instagram', <TextField label="Instagram name" value={f.instagram} onChange={set('instagram')} placeholder="leo.martin" />)}
        <ChoiceField label="Is this phone number on WhatsApp?" value={f.whatsapp} onChange={(v) => set('whatsapp')(v || 'no')} options={[{ value: 'yes', label: 'Yes' }, { value: 'no', label: 'No' }]} />
        <div>
          <p className="text-[13px] font-medium text-ink-muted mb-1.5">Your birthday</p>
          <p className="text-sm text-ink py-2">{view.dob || 'Not there yet'}</p>
          <p className="text-xs text-ink-faint">{view.dob ? 'It comes from the tab About me. Wrong? Change it there first.' : 'Write it in the tab About me first. Then come back.'}</p>
          <Bad text={bad.dob} />
        </div>
      </div>
      <Bad text={bad.form} />
      <Button className={save} loading={busy === 'facts'} disabled={!!busy} onClick={() => send('facts', f)}>All true, save</Button>
    </>
  );
}

export function WishesStep({ view, record, send, busy }) {
  const [w, setW] = useState(() => prefillWishes(record, view.wishes, view.history));
  const flip = (k, v) => setW((o) => ({ ...o, [k]: o[k].includes(v) ? o[k].filter((x) => x !== v) : [...o[k], v] }));
  const locked = view.list_yes || !!view.list_yes_at;
  const asked = view.history === 'yes';
  if (locked) return <Small>Your list is made from these answers and you said yes to it. You want other colleges? Write to Coach Chris.</Small>;
  return (
    <>
      <div className="space-y-2">
        <p className="text-sm font-medium text-ink">Which levels do you want?</p>
        <Small>Pick all that are fine for you. More levels means more colleges.</Small>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {LEVELS.map((l) => <Pick key={l.value} on={w.levels.includes(l.value)} onClick={() => flip('levels', l.value)} why={l.why}>{l.label}</Pick>)}
        </div>
      </div>
      <SelectField label="How much can your family pay for college in one year?" hint="Ask them. You still see colleges that cost more, further down." value={w.budget} onChange={(v) => setW({ ...w, budget: v })} options={BUDGETS} />
      <div className="space-y-2">
        <p className="text-sm font-medium text-ink">Where in the US?</p>
        <Small>All parts are on. Tap one to take it off.</Small>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
          {REGIONS.map((r) => <Pick key={r} on={w.regions.includes(r)} onClick={() => flip('regions', r)}>{r}</Pick>)}
        </div>
      </div>
      <SelectField label="Do you live in the US? Pick your state" hint="College can cost less in your own state. You live outside the US? Leave it empty." value={w.home_state} onChange={(v) => setW({ ...w, home_state: v })} options={STATES} placeholder="I do not live in the US" />
      {asked ? <Small>You told us that you already played at a college, or signed with one. Coach Chris looks at it.</Small> : (
        <>
          <ChoiceField
            label="Did you ever play for a college team, or sign with a college?" value={w.history} onChange={(v) => setW({ ...w, history: v })}
            hint="Be honest here. There are rules about it, and we can only help if we know."
            options={[{ value: 'no', label: 'No, never' }, { value: 'yes', label: 'Yes' }]}
          />
          {w.history === 'yes' && <TextArea label="Which college, and when?" value={w.history_text} onChange={(v) => setW({ ...w, history_text: v })} rows={2} />}
        </>
      )}
      {!w.regions.length && <Bad text="Pick at least one part of the US." />}
      <Button className={save} loading={busy === 'wishes'} disabled={!!busy || !w.regions.length || !w.budget} onClick={() => send('wishes', { ...w, budget: Number(w.budget) })}>{view.schools.length ? 'Save and make my list again' : 'Make my list'}</Button>
      {!w.budget && <Small>Pick the money line first.</Small>}
    </>
  );
}

export function ClipsStep({ view, record, send, busy, bad }) {
  const fromHub = useMemo(() => hubClips(record), [record]);
  const [clips, setClips] = useState(() => { const have = view.clips.length ? view.clips : fromHub.slice(0, 9); return [...have, ...Array(Math.max(0, 3 - have.length)).fill('')]; });
  const set = (i, v) => setClips((o) => o.map((x, j) => (j === i ? v : x)));
  const good = new Set(clips.map(youtubeId).filter(Boolean)).size;
  const rest = fromHub.filter((u) => !clips.some((c) => youtubeId(c) === youtubeId(u)));
  return (
    <>
      <Small>Each email to a coach has 1 short video in it. Put your best one first. YouTube links only, set to Unlisted or Public, not Private.</Small>
      <div className="space-y-3">
        {clips.map((c, i) => (
          <div key={i}>
            <div className="flex items-end gap-2">
              <TextField className="flex-1 min-w-0" label={i === 0 ? 'Video 1, your very best' : `Video ${i + 1}`} value={c} onChange={(v) => set(i, v)} placeholder="https://youtu.be/..." inputMode="url" />
              {clips.length > view.min_clips && (
                <button type="button" aria-label={`Take video ${i + 1} out`} onClick={() => setClips((o) => o.filter((_, j) => j !== i))} className="w-12 h-12 flex-none rounded-xl border border-white/10 text-ink-faint hover:text-error flex items-center justify-center"><Trash2 className="w-4 h-4" /></button>
              )}
            </div>
            <Bad text={bad[clips.slice(0, i + 1).filter((x) => x.trim()).length - 1] && c.trim() ? bad[clips.slice(0, i + 1).filter((x) => x.trim()).length - 1] : ''} />
          </div>
        ))}
      </div>
      <div className="flex flex-wrap gap-2">
        {clips.length < view.max_clips && <Button variant="secondary" className="min-h-[44px]" onClick={() => setClips([...clips, ''])}><Plus className="w-4 h-4" /> Add a video</Button>}
        {rest.length > 0 && clips.length < view.max_clips && <Button variant="secondary" className="min-h-[44px]" onClick={() => setClips([...clips.filter((c) => c.trim()), ...rest].slice(0, view.max_clips))}>Take the others from My footage ({rest.length})</Button>}
      </div>
      <Small>{good} of 9. {good < 3 ? `You need ${view.min_clips} to start.` : good < 9 ? 'Good to start. With 9, no coach gets the same video twice.' : 'Very good.'}</Small>
      <Button className={save} loading={busy === 'clips'} disabled={!!busy} onClick={() => send('clips', { clips: clips.map((c) => c.trim()).filter(Boolean) })}>{busy === 'clips' ? 'We open your videos' : 'Check and save my videos'}</Button>
    </>
  );
}

export function ListStep({ view, send, busy }) {
  const usable = view.schools.filter((s) => s.status !== 'answered');
  const [off, setOff] = useState(() => new Set(usable.filter((s) => s.status === 'removed').map((s) => s.id)));
  const [find, setFind] = useState('');
  const [many, setMany] = useState(20);
  if (!view.schools.length) return <Small>Do step 2 first. Then your list is here at once.</Small>;
  const left = usable.length - off.size;
  const changed = usable.some((s) => (s.status === 'removed') !== off.has(s.id));
  const shown = usable.filter((s) => `${s.name} ${s.state} ${s.city}`.toLowerCase().includes(find.toLowerCase().trim()));
  const flip = (id) => setOff((o) => { const n = new Set(o); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  return (
    <>
      <Small>These colleges fit your answers, and we know an email of a coach there. The best fits come first. Tap the X on every college you would never go to.</Small>
      <Small>The price is for one whole year, with room, food and books. Your own price can be lower.</Small>
      <TextField ariaLabel="Search a college" value={find} onChange={setFind} placeholder="Search a college or a state" />
      <ul className="space-y-2">
        {shown.slice(0, many).map((s) => {
          const out = off.has(s.id);
          return (
            <li key={s.id} className={cn('flex items-start gap-3 rounded-xl border p-3', out ? 'bg-black/10 border-white/[0.05]' : 'bg-black/25 border-white/10')}>
              <div className={cn('flex-1 min-w-0', out && 'opacity-45')}>
                {s.isnew && <span className="text-xs text-warning">New on your list</span>}
                <SchoolFacts s={s} />
              </div>
              <div className="flex-none flex flex-col items-center gap-0.5">
              <button type="button" onClick={() => flip(s.id)} aria-label={out ? `Put ${s.name} back` : `Take ${s.name} off`} className={cn('min-w-[44px] min-h-[44px] rounded-xl border text-[13px] flex items-center justify-center gap-1.5 px-3', out ? 'border-brand/40 text-brand-light' : 'border-white/15 text-ink-muted hover:text-error')}>
                {out ? <><Undo2 className="w-4 h-4" /> <span className="hidden sm:inline">Put back</span></> : <><X className="w-4 h-4" /> <span className="hidden sm:inline">Take off</span></>}
              </button>
                {s.page && <OutLink href={s.page} className="text-[13px]">Team</OutLink>}
              </div>
            </li>
          );
        })}
      </ul>
      {shown.length > many && <Button variant="secondary" className={save} onClick={() => setMany(many + 30)}>Show more ({shown.length - many})</Button>}
      {!shown.length && <Small>No college with this name is on your list.</Small>}
      <div className="rounded-xl border border-white/10 bg-black/25 p-4 space-y-3">
        <p className="text-sm text-ink">{left} colleges stay. {off.size} off.</p>
        {view.list_yes && !changed
          ? <Small className="text-success">You said yes to this list.</Small>
          : <Button className={save} loading={busy === 'list'} disabled={!!busy || !left} onClick={() => send('list', { list_id: view.list_id, removed: [...off] })}>Yes, this is my list</Button>}
      </div>
    </>
  );
}

export function YesStep({ view, send, busy }) {
  const [agree, setAgree] = useState(false);
  const ready = view.steps.slice(0, view.steps.findIndex((s) => s.key === 'yes')).every((s) => s.done);
  return (
    <>
      <Words words={view.words} />
      <div className="rounded-xl bg-black/25 border border-white/10 p-4">
        <p className="text-[13px] text-ink-faint">We send from this Gmail</p>
        <p className="text-[15px] text-ink break-all">{view.gmail.address || 'We do not have your Gmail yet'}</p>
        {!view.permission_at && <p className="text-xs text-ink-faint mt-1">Wrong or empty? Change it in the tab About me, under How we reach you.</p>}
      </div>
      <Small>You can stop at any time, with one button at the bottom of this page. We never ask for your password.</Small>
      {view.permission_at ? <Small className="text-success">You said yes on {new Date(view.permission_at).toLocaleDateString()}.</Small> : (
        <>
          <Tick checked={agree} onChange={setAgree} disabled={!ready}>I read this and I say yes</Tick>
          {!ready && <Small>Finish the steps above first.</Small>}
          <Button className={save} loading={busy === 'yes'} disabled={!!busy || !agree || !ready} onClick={() => send('yes', { version: view.version, agree: true })}>Save my yes</Button>
        </>
      )}
    </>
  );
}

export function ParentStep({ view, origin }) {
  if (view.parent.done) return <Small className="text-success">{view.parent.by} said yes. Thank you.</Small>;
  if (view.parent.said) return <Small className="text-success">Your parent said yes. We talk to your parent once to check it. You do not have to do anything.</Small>;
  if (!view.parent.link) return <Small>Say your own yes first. Then the link for your parent is here.</Small>;
  const link = `${origin || window.location.origin}/parent#${view.parent.link}`;
  const share = async () => { try { await navigator.share({ text: `Can you say yes to my college emails? It takes 2 minutes: ${link}` }); } catch { /* he closed it */ } };
  return (
    <>
      <Small>{view.parent.again ? 'You put a college on your list that your parent did not see yet. Send the link once more.' : 'You are under 18, so a parent has to say yes too. Send this link to your mum or dad. They need no login and no password.'}</Small>
      <CopyChip label="The link for your parent" value={link} />
      {typeof navigator !== 'undefined' && navigator.share && <Button className={save} onClick={share}><Share2 className="w-4 h-4" /> Send it to my parent</Button>}
      <Small>Only send it to your parent. Your parent has to say yes, not you. We talk to your parent after it.</Small>
    </>
  );
}

export function FormsStep({ view, send, busy, email }) {
  const [tab, setTab] = useState('todo');
  const [many, setMany] = useState(10);
  const [copy, setCopy] = useState(false);
  const open = view.schools.filter((s) => s.status === 'open');
  const done = open.filter((s) => s.form_sent);
  const todo = open.filter((s) => !s.form_sent);
  if (!view.forms_open) {
    const mine = view.steps.filter((s) => s.key !== 'forms').some((s) => !s.done);
    return <Small>{mine ? 'Finish the steps above first. Then your forms open here.' : view.what === 'history' ? 'Coach Chris looks at your college story first. Then your forms open here.' : 'Coach Chris checks your highlight video first. When it is good, your forms open here.'}</Small>;
  }
  const shown = tab === 'todo' ? todo : done;
  return (
    <>
      <Small>Every college has a form for new players. A coach looks for it when he reads our email, so your form goes first. Do 5 to 10 on one evening. Not all on one day.</Small>
      <div className="h-2 rounded-full bg-white/10 overflow-hidden" role="progressbar" aria-valuemin={0} aria-valuemax={open.length} aria-valuenow={done.length} aria-label="Forms sent"><div className="h-full bg-success" style={{ width: `${open.length ? (done.length / open.length) * 100 : 0}%` }} /></div>
      <div className="rounded-xl border border-white/10">
        <button type="button" onClick={() => setCopy(!copy)} aria-expanded={copy} className="w-full text-left px-4 py-3 min-h-[48px] text-sm text-brand-light">{copy ? 'Close my answers' : 'My answers, ready to copy'}</button>
        {copy && <div className="px-3 pb-3 grid grid-cols-1 sm:grid-cols-2 gap-2">{copyList(view, email).map((c) => <CopyChip key={c.label} {...c} />)}</div>}
      </div>
      <div className="flex gap-2">
        <Pick on={tab === 'todo'} onClick={() => setTab('todo')}>To do ({todo.length})</Pick>
        <Pick on={tab === 'done'} onClick={() => setTab('done')}>Done ({done.length})</Pick>
      </div>
      <ul className="space-y-2">
        {shown.slice(0, many).map((s) => (
          <li key={s.id} className="rounded-xl bg-black/25 border border-white/10 p-4 space-y-3">
            <div><span className="block text-[15px] font-medium text-ink">{s.name}</span><span className="block text-[13px] text-ink-muted">{[s.city, s.state].filter(Boolean).join(', ')}</span></div>
            {tab === 'todo' ? (
              <div className="flex flex-col sm:flex-row sm:flex-wrap gap-2">
                {s.form ? <a href={s.form} target="_blank" rel="noopener noreferrer" className="inline-flex items-center justify-center gap-2 rounded-xl px-4 min-h-[46px] text-sm font-medium bg-white/[0.08] border border-white/15 text-ink hover:bg-white/[0.12]">1. Open the form</a>
                  : s.page ? <a href={s.page} target="_blank" rel="noopener noreferrer" className="inline-flex items-center justify-center gap-2 rounded-xl px-4 min-h-[46px] text-sm font-medium bg-white/[0.08] border border-white/15 text-ink hover:bg-white/[0.12]">1. Look for the form on the team page</a> : null}
                <Button className="min-h-[46px]" loading={busy === `form${s.id}`} disabled={!!busy} onClick={() => send('form', { school_id: s.id, how: 'sent' })}>2. I sent it</Button>
                <Button variant="ghost" className="min-h-[46px]" disabled={!!busy} onClick={() => send('form', { school_id: s.id, how: 'none' })}>No form, or it is broken</Button>
              </div>
            ) : (
              <div className="flex items-center justify-between gap-3">
                <Small className="text-success">{s.form_how === 'none' ? 'No form there. That is fine.' : 'Form sent.'}</Small>
                <Button variant="ghost" className="min-h-[44px]" disabled={!!busy} onClick={() => send('form', { school_id: s.id, how: 'undo' })}>Not done yet</Button>
              </div>
            )}
          </li>
        ))}
      </ul>
      {shown.length > many && <Button variant="secondary" className={save} onClick={() => setMany(many + 10)}>Show 10 more</Button>}
      {!shown.length && <Small>{tab === 'todo' ? 'All forms are done. Very good.' : 'Nothing here yet.'}</Small>}
    </>
  );
}
