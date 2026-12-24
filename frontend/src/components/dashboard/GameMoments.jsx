import { useState } from 'react';
import { v4 as uuidv4 } from 'uuid';
import { Plus, Star, Pencil, Trash2, AlertTriangle, Check, Play } from 'lucide-react';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import { Modal } from '../ui/Modal';
import { ModalActions } from '../ui/ModalActions';
import { useConfirm } from '../ui/ConfirmDialog';
import { SelectField, ChoiceField, TextField } from '../hub/Field';
import {
  ACTIONS, MOMENTS_TARGET, DEFENDING_TARGET, parseTime, momentsOf, momentMissing,
  actionLabel, showsDefending, gameState, linkAt,
} from '../../utils/gameFacts';
import { cn } from '../../utils/cn';

const BLANK = { time: '', action: '', stars: 0, endedWell: '', where: '', defends: null };

function Stars({ value, onChange }) {
  return (
    <div className="flex gap-1" role="group" aria-label="How good is it, 1 to 5 stars">
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n} type="button" aria-label={`${n} star${n === 1 ? '' : 's'}`} aria-pressed={value === n}
          disabled={!onChange} onClick={() => onChange?.(n)} className={onChange ? 'p-2 min-h-[44px]' : 'p-0'}
        >
          <Star className={cn(onChange ? 'w-6 h-6' : 'w-3.5 h-3.5', n <= value ? 'text-warning fill-warning' : 'text-ink-faint')} />
        </button>
      ))}
    </div>
  );
}

/** His best moments in ONE game. `onChange(updater)` gets the old list and returns the new one. */
export function GameMoments({ game, onChange, readOnly }) {
  const [form, setForm] = useState(null);     // null = closed
  const [tried, setTried] = useState(false);
  const { confirm, dialog } = useConfirm();
  const state = gameState(game);
  const moments = [...momentsOf(game)].sort((a, b) => (parseTime(a.time) ?? 1e9) - (parseTime(b.time) ?? 1e9));

  const open = (m) => { setForm({ ...BLANK, ...m }); setTried(false); };
  // Built on the newest form, not the one on screen, so two quick taps never undo each other.
  const put = (changes) => setForm((f) => (f ? { ...f, ...changes } : f));
  const seconds = form ? parseTime(form.time) : null;
  const check = seconds !== null ? linkAt(game.link, seconds) : null;
  const defends = form ? (form.defends ?? showsDefending({ action: form.action })) : false;

  const save = (e) => {
    e.preventDefault();
    // A moment without a time or a word for it helps nobody. The other two can wait.
    if (seconds === null || !form.action) { setTried(true); return; }
    const entry = {
      id: form.id || uuidv4(), time: form.time.replace(/\s+/g, ''), at: seconds, action: form.action,
      stars: form.stars, endedWell: form.endedWell, where: form.where.trim(), defends,
    };
    onChange((list) => (list.some((m) => m.id === entry.id) ? list.map((m) => (m.id === entry.id ? entry : m)) : [...list, entry]));
    setForm(null);
  };

  const remove = async (m) => {
    if (await confirm({ title: 'Delete this moment?', body: `${actionLabel(m.action)} at ${m.time || 'no time'}.` })) {
      onChange((list) => list.filter((x) => x.id !== m.id));
    }
  };

  const needMore = Math.max(0, MOMENTS_TARGET - state.good);
  const needDefending = Math.max(0, DEFENDING_TARGET - state.defending);

  return (
    <div className="mt-3 pt-3 border-t border-white/[0.07] space-y-2.5">
      {dialog}
      {state.facts.length > 0 && (
        <p className="flex items-start gap-2 text-[13px] text-warning leading-relaxed">
          <AlertTriangle className="w-4 h-4 flex-none mt-0.5" /> Still to tell us: {state.facts.join(', ')}.
        </p>
      )}
      {state.blocked && (
        <p className="flex items-start gap-2 text-[13px] text-error leading-relaxed">
          <AlertTriangle className="w-4 h-4 flex-none mt-0.5" /> We cannot use this game: {state.blocked}.
        </p>
      )}

      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
        <div className="min-w-0">
          <h4 className="text-sm font-semibold text-ink">Your best moments in this game</h4>
          <p className="text-[13px] text-ink-muted leading-relaxed mt-0.5">
            {state.ready ? (
              <span className="inline-flex items-start gap-1.5 text-success"><Check className="w-4 h-4 flex-none mt-0.5" /> This game is ready for your video.</span>
            ) : needMore > 0 ? `Your video is made from these. ${needMore} more to go. Give us 5 to 10.`
              : needDefending > 0 ? `Now add ${needDefending} where you defend or win the ball. Coaches look for it.`
                : 'You have enough good moments here.'}
          </p>
        </div>
        {!readOnly && (
          <Button size="sm" variant="secondary" className="gap-1.5 flex-none self-start" onClick={() => open(BLANK)}>
            <Plus className="w-3.5 h-3.5" /> Add moment
          </Button>
        )}
      </div>

      {moments.map((m, i) => {
        const gaps = momentMissing(m);
        return (
          <div key={m.id || i} className="flex items-center gap-3 rounded-lg bg-black/25 border border-white/[0.07] px-3 py-2.5">
            <span className="text-sm font-medium text-ink tabular-nums w-14 flex-none">{String(m.time || '?')}</span>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap text-sm text-ink">
                {actionLabel(m.action)} <Stars value={Number(m.stars) || 0} />
              </div>
              <p className={cn('text-xs leading-relaxed', gaps.length ? 'text-warning' : 'text-ink-faint')}>
                {gaps.length ? `Still to tell us: ${gaps.join(', ')}` : m.endedWell === 'no' ? 'It did not end well, so it stays out of your video' : String(m.where || 'Good to go')}
              </p>
            </div>
            {!readOnly && (
              <>
                <button type="button" onClick={() => open(m)} aria-label="Edit this moment" className="p-2.5 text-ink-faint hover:text-ink"><Pencil className="w-4 h-4" /></button>
                <button type="button" onClick={() => remove(m)} aria-label="Delete this moment" className="p-2.5 text-ink-faint hover:text-error"><Trash2 className="w-4 h-4" /></button>
              </>
            )}
          </div>
        );
      })}

      {!readOnly && (
        <Modal isOpen={!!form} onClose={() => setForm(null)} title={form?.id ? 'Change this moment' : 'Add a moment'}>
          {form && (
            <form onSubmit={save} className="space-y-5">
              <Input
                label="When does it happen on the video?" placeholder="23:41" inputMode="text" autoComplete="off" data-autofocus=""
                value={form.time} onChange={(e) => put({ time: e.target.value })}
                error={(tried || form.time.length > 3) && seconds === null ? 'Write it like 23:41, or 1:12:05 after one hour.' : undefined}
                hint="Look at the clock of the video, not the clock of the match. Pick the second you touch the ball."
              />
              {check && (
                <a href={check} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-[13px] text-brand-light hover:underline">
                  <Play className="w-3.5 h-3.5" /> Check it: open the video 3 seconds before
                </a>
              )}
              <div>
                <SelectField label="What did you do?" value={form.action} options={ACTIONS} onChange={(v) => put({ action: v, defends: null })} />
                {tried && !form.action && <span role="alert" className="text-xs text-error">Pick one from the list.</span>}
              </div>
              <div className="space-y-1">
                <span className="text-[13px] font-medium text-ink-muted">How good is it?</span>
                <Stars value={form.stars} onChange={(stars) => put({ stars })} />
              </div>
              <ChoiceField
                label="Did it end well?" hint="A goal, a pass that arrived, a ball you won. If not, we leave it out."
                value={form.endedWell} onChange={(endedWell) => put({ endedWell })}
                options={[{ value: 'yes', label: 'Yes' }, { value: 'no', label: 'No' }]}
              />
              <TextField
                label="Where are you 3 seconds before it? (you can skip this)" placeholder="Left side, near the line, next to number 4"
                value={form.where} onChange={(where) => put({ where })}
                hint="This helps us put the arrow on you and not on somebody else."
              />
              <label className="flex items-center gap-3 text-sm text-ink cursor-pointer min-h-[44px]">
                <input type="checkbox" checked={defends} onChange={(e) => put({ defends: e.target.checked })} className="w-5 h-5 accent-brand" />
                Here I defend or win the ball
              </label>
              <ModalActions>
                <Button type="button" variant="ghost" onClick={() => setForm(null)}>Cancel</Button>
                <Button type="submit">Save moment</Button>
              </ModalActions>
            </form>
          )}
        </Modal>
      )}
    </div>
  );
}
