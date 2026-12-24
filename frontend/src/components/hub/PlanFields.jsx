import { useId } from 'react';
import { Plus, Trash2, X } from 'lucide-react';
import { Button } from '../ui/Button';
import { TextField, TextArea, SelectField, ChoiceField, ConsentField } from './Field';
import { asText, asList, asRows } from '../../utils/planCompletion';
import { showDate } from '../../utils/gameFacts';
import { cn } from '../../utils/cn';

/**
 * The field kinds that only My game plan needs, and one switch that draws any of them.
 * Everything saves as he types, like the rest of the hub.
 */

const box = "bg-black/30 border border-white/10 rounded-xl px-3 py-3 text-ink focus:outline-none "
  + "focus:ring-2 focus:ring-brand/40 focus:border-brand/60 transition-all min-w-0";

/** What is stored, letter for letter. asText() trims, and in a box that eats the space he just typed. */
const raw = (v) => (typeof v === 'string' || typeof v === 'number' ? String(v) : '');

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August',
  'September', 'October', 'November', 'December'];

/**
 * A month and a year, as two menus.
 * Not <input type="month">: Safari and Firefox on a computer show that as an empty text box.
 */
export function MonthField({ label, ariaLabel = label || 'Date', value, onChange, readOnly, hint, from = -12, to = 6 }) {
  const id = useId();
  const m = /^(\d{4})?-(\d{2})?/.exec(asText(value));
  const year = m?.[1] || '';
  const month = m?.[2] || '';
  if (readOnly) return <TextField label={label} value={year && month ? showDate(value) : ''} readOnly />;

  const now = new Date().getFullYear();
  const years = Array.from({ length: to - from + 1 }, (_, i) => String(now + to - i));
  if (year && !years.includes(year)) years.push(year);
  // Half an answer is kept ("2026-"), so picking the year first does not wipe itself.
  const put = (y, mo) => onChange(y || mo ? `${y}-${mo}` : '');

  return (
    <div className="flex flex-col gap-1.5">
      {label && <label htmlFor={id} className="text-[13px] font-medium text-ink-muted">{label}</label>}
      <div className="flex gap-2">
        <select id={id} aria-label={`${ariaLabel}, month`} value={month} onChange={(e) => put(year, e.target.value)} className={cn(box, 'flex-1')}>
          <option value="" className="bg-elevated">Month</option>
          {MONTHS.map((name, i) => <option key={name} value={String(i + 1).padStart(2, '0')} className="bg-elevated">{name}</option>)}
        </select>
        <select aria-label={`${ariaLabel}, year`} value={year} onChange={(e) => put(e.target.value, month)} className={cn(box, 'w-28')}>
          <option value="" className="bg-elevated">Year</option>
          {years.map((y) => <option key={y} value={y} className="bg-elevated">{y}</option>)}
        </select>
      </div>
      {hint && <span className="text-xs text-ink-faint leading-relaxed">{hint}</span>}
    </div>
  );
}

const newId = () => `r${Date.now()}${Math.random().toString(36).slice(2, 7)}`;

/** A short list with a few boxes per line: trials, next games, family. */
function RowsField({ field, value, onChange, readOnly }) {
  const rows = asRows(value);
  if (readOnly && rows.length === 0) return <TextField label={field.label} value="" readOnly />;
  const change = (at, key, v) => onChange(rows.map((r, i) => (i === at ? { ...r, [key]: v } : r)));

  return (
    <div className="space-y-3">
      {rows.map((row, at) => (
        <div key={asText(row.id) || at} className="rounded-xl bg-black/25 border border-white/[0.07] p-3.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {field.columns.map((c) => {
              const shared = { label: c.label, value: raw(row[c.key]), readOnly, onChange: (v) => change(at, c.key, v) };
              const wide = c.wide ? 'sm:col-span-2' : undefined;
              if (c.type === 'select') return <SelectField key={c.key} {...shared} options={c.options} className={wide} />;
              if (c.type === 'month') return <MonthField key={c.key} {...shared} />;
              return <TextField key={c.key} {...shared} type={c.type || 'text'} inputMode={c.inputMode} placeholder={c.placeholder} className={wide} />;
            })}
          </div>
          {!readOnly && (
            <div className="flex justify-end mt-2">
              <button
                type="button" onClick={() => onChange(rows.filter((_, i) => i !== at))}
                className="inline-flex items-center gap-1.5 text-xs text-ink-faint hover:text-error py-2 px-1"
              >
                <Trash2 className="w-3.5 h-3.5" /> Take this out
              </button>
            </div>
          )}
        </div>
      ))}
      {!readOnly && (
        <Button size="sm" variant="secondary" className="gap-1.5" onClick={() => onChange([...rows, { id: newId() }])}>
          <Plus className="w-3.5 h-3.5" /> {field.add || 'Add one'}
        </Button>
      )}
    </div>
  );
}

/** Pick countries one by one from a menu. Seventy buttons on a phone is a wall. */
function CountriesField({ field, value, onChange, readOnly }) {
  const id = useId();
  const chosen = asList(value);
  if (readOnly) return <TextField label={field.label} value={chosen.join(', ')} readOnly />;
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className="text-[13px] font-medium text-ink-muted">{field.label}</label>
      {chosen.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {chosen.map((c, i) => (
            <button
              key={c} type="button" onClick={() => onChange(chosen.filter((x) => x !== c))}
              aria-label={`Take out ${c}`}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-[13px] border bg-brand/15 border-brand/50 text-ink min-h-[40px]"
            >
              {field.ordered ? `${i + 1}. ` : ''}{c} <X className="w-3.5 h-3.5 text-ink-faint" />
            </button>
          ))}
        </div>
      )}
      <select id={id} value="" onChange={(e) => e.target.value && onChange([...chosen, e.target.value])} className={box}>
        <option value="" className="bg-elevated">{chosen.length ? 'Add another country' : 'Pick a country'}</option>
        {field.options.filter((c) => !chosen.includes(c)).map((c) => <option key={c} value={c} className="bg-elevated">{c}</option>)}
      </select>
    </div>
  );
}

function TicksField({ field, value, onChange, readOnly, name }) {
  const chosen = asList(value);
  if (readOnly) return <TextField label={field.label} value={chosen.join(', ')} readOnly />;
  return (
    <div className="flex flex-wrap gap-2" role="group" aria-label={field.label || name}>
      {field.options.map((o) => {
        const on = chosen.includes(o);
        return (
          <button
            key={o} type="button" aria-pressed={on}
            onClick={() => onChange(on ? chosen.filter((x) => x !== o) : [...chosen, o])}
            className={cn('px-4 py-2.5 rounded-xl text-sm border transition-all min-h-[44px]',
              on ? 'bg-brand/15 border-brand/50 text-ink font-medium' : 'bg-black/25 border-white/10 text-ink-muted hover:border-white/25')}
          >
            {o}
          </button>
        );
      })}
    </div>
  );
}

/**
 * A yes that belongs to a parent, so it carries the parent's own name.
 * The name comes first and the tick stays shut until it is there. Once ticked, the name is locked:
 * a yes given by one person is not a yes given by another.
 */
export function ParentConsentField({ label, why, value, onChange, readOnly }) {
  const by = typeof value?.by === 'string' ? value.by : '';
  return (
    <div className="space-y-3">
      <TextField
        label={value?.agreed ? 'Parent' : 'Parent: type your full name first'} value={by} readOnly={readOnly || value?.agreed === true}
        onChange={(v) => onChange({ agreed: false, at: '', by: v })}
      />
      <ConsentField
        label={label} why={why} value={value} readOnly={readOnly || by.trim().length < 2}
        onChange={(v) => onChange({ ...v, by })}
      />
    </div>
  );
}

/** Draws one field of a question, whatever kind it is. */
export function PlanField({ field, value, onChange, readOnly, name }) {
  const shared = { label: field.label, ariaLabel: field.label || name, value: raw(value), onChange, readOnly };
  switch (field.type) {
    case 'choice': return <ChoiceField {...shared} options={field.options} />;
    case 'area': return <TextArea {...shared} rows={field.rows || 3} placeholder={field.placeholder} />;
    case 'month': return <MonthField {...shared} />;
    case 'ticks': return <TicksField field={field} name={name} value={value} onChange={onChange} readOnly={readOnly} />;
    case 'countries': return <CountriesField field={field} value={value} onChange={onChange} readOnly={readOnly} />;
    case 'rows': return <RowsField field={field} value={value} onChange={onChange} readOnly={readOnly} />;
    case 'consent': return <ConsentField label={field.label} why={field.why} value={value} onChange={onChange} readOnly={readOnly} />;
    case 'parentConsent': return <ParentConsentField label={field.label} why={field.why} value={value} onChange={onChange} readOnly={readOnly} />;
    default:
      return (
        <TextField
          {...shared} type={field.type} unit={field.unit} placeholder={field.placeholder}
          inputMode={field.inputMode || (field.type === 'tel' ? 'tel' : undefined)}
        />
      );
  }
}

