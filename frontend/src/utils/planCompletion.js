import { getIn } from './nested';
import { PLAN_SCREENS, quickPath, needsParent } from './planCatalog';

/**
 * What "answered" means on My game plan. One place, used by the screens, the progress bar, the
 * coach's page and the answer sheet, so they can never tell four different stories.
 *
 * Everything reads stored data that a player's browser wrote, so nothing here trusts a shape:
 * a map where a list belongs counts as empty instead of taking the coach's page down.
 */

export const asText = (v) => (typeof v === 'string' ? v.trim() : typeof v === 'number' && Number.isFinite(v) ? String(v) : '');
export const asRows = (v) => (Array.isArray(v) ? v.filter((r) => r && typeof r === 'object' && !Array.isArray(r)) : []);
export const asList = (v) => (Array.isArray(v) ? v.filter((x) => typeof x === 'string' && x.trim()) : []);

const isOn = (rule, record, fallback) => (typeof rule === 'function' ? !!rule(record) : (rule ?? fallback));

export const isMust = (q, record) => isOn(q.must, record, false);
export const questionShows = (q, record) => isOn(q.when, record, true) && isOn(q.screenWhen, record, true);
export const fieldShows = (f, record) => isOn(f.showIf, record, true);
export const readField = (q, f, record) => getIn(record, [q.section, ...f.path], null);

export function fieldFilled(f, value) {
  switch (f.type) {
    case 'consent': return value?.agreed === true;
    // A parent's yes without a name is a tick nobody can stand behind.
    case 'parentConsent': return value?.agreed === true && asText(value?.by).length > 1;
    case 'ticks':
    case 'countries': return asList(value).length > 0;
    case 'rows': return asRows(value).some((row) => asText(row[f.columns[0].key]));
    case 'month': return /^\d{4}-\d{2}/.test(asText(value));
    case 'date': return /^\d{4}-\d{2}-\d{2}/.test(asText(value));
    default: return asText(value).length > 0;
  }
}

/** '' | 'unknown' | 'none' */
export function quickAnswer(q, record) {
  const v = getIn(record, quickPath(q));
  // A yes is a yes. "I do not know" may never count as one.
  if (q.fields.some((f) => ['consent', 'parentConsent'].includes(f.type)) && v !== 'none') return '';
  return v === 'unknown' || (v === 'none' && q.none) ? v : '';
}

export function anyFieldFilled(q, record) {
  return q.fields.some((f) => fieldFilled(f, readField(q, f, record)));
}

export function isAnswered(q, record) {
  const needed = q.fields.filter((f) => !f.optional && fieldShows(f, record));
  if (needed.length > 0 && needed.every((f) => fieldFilled(f, readField(q, f, record)))) return true;
  return !!quickAnswer(q, record);
}

/** Before he, and under 18 his parent, says yes, we do not even show the health questions. */
export function healthOpen(record) {
  const own = getIn(record, ['playerCard', 'body', 'consent', 'agreed'], false) === true;
  const parent = getIn(record, ['playerCard', 'body', 'parentConsent'], null);
  return own && (!needsParent(record) || (parent?.agreed === true && asText(parent?.by).length > 1));
}

/** "No" is a full answer to the health questions. Then they stop counting and nobody nags him. */
export const healthDeclined = (record) => !healthOpen(record)
  && getIn(record, ['playerCard', 'body', 'declined'], false) === true;

export function visibleScreens(record) {
  return PLAN_SCREENS.filter((s) => isOn(s.when, record, true));
}

export function screenState(screen, record) {
  const shown = screen.questions.filter((q) => questionShows(q, record));
  const open = !screen.health || healthOpen(record);
  const declined = !!screen.health && healthDeclined(record);
  const musts = declined ? [] : shown.filter((q) => isMust(q, record));
  const done = open ? musts.filter((q) => isAnswered(q, record)) : [];
  const extras = shown.filter((q) => !isMust(q, record) && !(open && isAnswered(q, record)));
  return {
    shown, open, declined, total: musts.length, done: done.length,
    missing: musts.filter((q) => !done.includes(q)), extras,
    complete: done.length >= musts.length,
  };
}

/** Only the MUST questions that apply to HIM count. An adult is never short of a parent's yes. */
export function countPlan(record) {
  const states = visibleScreens(record).map((s) => screenState(s, record));
  return {
    done: states.reduce((n, s) => n + s.done, 0),
    total: states.reduce((n, s) => n + s.total, 0),
  };
}

export function firstOpenScreen(record) {
  return visibleScreens(record).find((s) => !screenState(s, record).complete) || null;
}

// ------------------------------------------------------------------------- in words
const optionLabel = (options, value) => {
  const hit = (options || []).find((o) => (o?.value ?? o) === value);
  return hit ? (hit.label ?? hit) : value;
};

/** One stored value as words a person can read. Used by the answer sheet and the coach's page. */
export function valueInWords(f, value) {
  if (!fieldFilled(f, value)) return '';
  switch (f.type) {
    case 'consent': return `Yes${value.at ? ` (${asText(value.at).slice(0, 10)})` : ''}`;
    case 'parentConsent': return `Yes, ${asText(value.by)}${value.at ? ` (${asText(value.at).slice(0, 10)})` : ''}`;
    case 'ticks': return asList(value).join(', ');
    case 'countries': return asList(value).map((c, i) => (f.ordered ? `${i + 1}. ${c}` : c)).join(', ');
    case 'rows':
      return asRows(value).filter((row) => f.columns.some((c) => asText(row[c.key]))).map((row) => f.columns
        .map((c) => asText(row[c.key]) && `${c.label}: ${optionLabel(c.options, asText(row[c.key]))}`)
        .filter(Boolean).join(' | ')).join('\n');
    default: return asText(optionLabel(f.options, asText(value)));
  }
}

export function answerInWords(q, record) {
  const parts = q.fields.filter((f) => fieldShows(f, record)).map((f) => {
    const words = valueInWords(f, readField(q, f, record));
    return words && (f.label && !['consent', 'parentConsent'].includes(f.type) ? `${f.label}: ${words}` : words);
  }).filter(Boolean);
  if (parts.length) return parts.join('\n');
  const quick = quickAnswer(q, record);
  return quick === 'none' ? q.none : quick === 'unknown' ? 'He does not know' : '';
}

/**
 * All of it as text, for whoever writes his CV and his emails.
 * Health is not in it, on purpose. It is not in any file that leaves the app.
 */
export function buildAnswerSheet(record) {
  const out = ['MY GAME PLAN: HIS ANSWERS', '='.repeat(40), 'Health answers are not in this file. They are only on his page in the app.', ''];
  visibleScreens(record).filter((s) => !s.health).forEach((s) => {
    out.push(s.title, '-'.repeat(s.title.length));
    s.questions.filter((q) => questionShows(q, record)).forEach((q) => {
      const words = answerInWords(q, record);
      out.push(`${q.id}  ${q.label}`);
      (words || (isMust(q, record) ? '*** NOT ANSWERED YET ***' : '(empty)')).split('\n').forEach((l) => out.push(`    ${l}`));
    });
    out.push('');
  });
  return out.join('\n');
}

