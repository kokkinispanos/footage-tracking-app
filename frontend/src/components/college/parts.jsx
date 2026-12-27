import { useState } from 'react';
import { AlertTriangle, Check, ChevronDown, Copy, ExternalLink } from 'lucide-react';
import { cn } from '../../utils/cn';
import { priceLine, priceNote, levelName, gradesNote } from '../../utils/college';

export function Oops({ children }) {
  if (!children) return null;
  return (
    <p role="alert" className="flex items-start gap-2 text-sm text-error bg-error/10 border border-error/25 rounded-xl px-4 py-3 leading-relaxed">
      <AlertTriangle className="w-4 h-4 flex-none mt-0.5" /> <span>{children}</span>
    </p>
  );
}

export const Small = ({ children, className }) => <p className={cn('text-[13px] text-ink-muted leading-relaxed', className)}>{children}</p>;

/** One tap copies. If the browser refuses, the text is right there to hold and copy by hand. */
export function CopyChip({ label, value }) {
  const [done, setDone] = useState(false);
  const copy = async () => {
    try { await navigator.clipboard.writeText(value); setDone(true); setTimeout(() => setDone(false), 1500); } catch { /* he can still select it */ }
  };
  return (
    <button type="button" onClick={copy} className="flex items-center gap-3 w-full text-left rounded-xl bg-black/25 border border-white/10 hover:border-white/25 px-3.5 py-2.5 min-h-[48px] transition-colors">
      <span className="min-w-0 flex-1">
        <span className="block text-[11px] text-ink-faint">{label}</span>
        <span className="block text-sm text-ink break-words select-all">{value}</span>
      </span>
      {done ? <span className="flex items-center gap-1 text-xs text-success flex-none"><Check className="w-3.5 h-3.5" /> Copied</span>
        : <Copy className="w-4 h-4 text-ink-faint flex-none" aria-label="Copy" />}
    </button>
  );
}

/** The exact words, shown before the tick. The version he saw goes with his yes. */
export function Words({ words }) {
  return (
    <ol className="space-y-2.5">
      {words.map((w, i) => (
        <li key={w} className="flex gap-3 text-sm text-ink leading-relaxed">
          <span className="w-6 h-6 rounded-full bg-white/[0.07] text-ink-muted text-xs flex items-center justify-center flex-none">{i + 1}</span>
          <span>{w}</span>
        </li>
      ))}
    </ol>
  );
}

export function Tick({ checked, onChange, children, disabled }) {
  return (
    <label className={cn('flex items-start gap-3 rounded-xl border p-4 transition-colors min-h-[56px]', disabled ? 'opacity-60' : 'cursor-pointer',
      checked ? 'bg-success/[0.06] border-success/30' : 'bg-black/20 border-white/15')}
    >
      <input type="checkbox" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} className="mt-0.5 w-6 h-6 flex-none accent-brand" />
      <span className="text-[15px] text-ink leading-relaxed font-medium">{children}</span>
    </label>
  );
}

export function Pick({ on, onClick, children, why, disabled }) {
  return (
    <button
      type="button" aria-pressed={on} onClick={onClick} disabled={disabled}
      className={cn('text-left rounded-xl border px-4 py-3 min-h-[48px] transition-all text-sm',
        on ? 'bg-brand/15 border-brand/60 text-ink' : 'bg-black/25 border-white/10 text-ink-muted hover:border-white/25')}
    >
      <span className="flex items-center gap-2 font-medium">
        <span className={cn('w-5 h-5 rounded-md border flex items-center justify-center flex-none', on ? 'bg-brand border-brand text-white' : 'border-white/25')}>{on && <Check className="w-3.5 h-3.5" />}</span>
        {children}
      </span>
      {why && <span className="block text-xs text-ink-faint mt-1 ml-7 font-normal">{why}</span>}
    </button>
  );
}

export function SchoolFacts({ s }) {
  return (
    <>
      <span className="block text-[15px] font-medium text-ink leading-snug break-words">{s.name}</span>
      <span className="block text-[13px] text-ink-muted mt-0.5">{[s.city, s.state].filter(Boolean).join(', ')}{s.level && ` · ${levelName(s.level)}`}</span>
      <span className="block text-[13px] text-ink-muted mt-0.5">{priceLine(s)}{priceNote(s) && <span className={s.price === 'in budget' ? 'text-success' : 'text-warning'}> · {priceNote(s)}</span>}</span>
      {gradesNote(s) && <span className="block text-xs text-ink-faint mt-0.5">{gradesNote(s)}</span>}
    </>
  );
}

export function OutLink({ href, children, className }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className={cn('inline-flex items-center justify-center gap-1.5 min-h-[44px] text-sm text-brand-light hover:underline', className)}>
      {children} <ExternalLink className="w-3.5 h-3.5 flex-none" />
    </a>
  );
}

/** One step of the page. Closed it is one line, open it is one job. */
export function Step({ id, number, title, done, open, onToggle, note, children }) {
  return (
    <section id={`college-${id}`} className={cn('scroll-mt-24 rounded-2xl border bg-white/[0.02]', open ? 'border-brand/35' : 'border-white/[0.07]')}>
      <button type="button" aria-expanded={open} onClick={onToggle} className="w-full flex items-center gap-3 px-4 py-3.5 text-left min-h-[60px]">
        <span className={cn('w-8 h-8 rounded-full border flex items-center justify-center flex-none text-sm', done ? 'bg-success/10 border-success/30 text-success' : open ? 'border-brand/60 text-brand-light' : 'border-white/15 text-ink-faint')}>
          {done ? <Check className="w-4 h-4" aria-label="Done" /> : number}
        </span>
        <span className="flex-1 min-w-0">
          <span className="block text-[15px] font-medium text-ink">{title}</span>
          {note && <span className="block text-[13px] text-ink-faint mt-0.5">{note}</span>}
        </span>
        <ChevronDown className={cn('w-4 h-4 text-ink-faint flex-none transition-transform', open && 'rotate-180')} />
      </button>
      {open && <div className="px-3.5 sm:px-4 pb-5 pt-1 space-y-4">{children}</div>}
    </section>
  );
}
