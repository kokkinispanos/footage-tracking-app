import { isValidUrl, normalizeUrl } from './links';

/**
 * What we need to know about one full game, and the best moments in it.
 *
 * The highlight video is made from HIS moments. Nobody searches ninety minutes for him: he
 * knows where the good bits are, and a stranger looking for number 7 finds the wrong man.
 * So he tells us the time on the video, what he did, and what he was wearing.
 *
 * The `value` of an action is the word the video maker uses (HIGHLIGHTS MAKER/engine/plan.py).
 * Change a label freely; changing a value means changing it there too.
 */

export const ACTIONS = [
  { value: 'goal', label: 'Goal' }, { value: 'shot', label: 'Shot' }, { value: 'assist', label: 'Assist' },
  { value: 'chance', label: 'Made a chance' }, { value: 'dribble', label: 'Dribble' }, { value: 'run', label: 'Run' },
  { value: 'cross', label: 'Cross' }, { value: 'pass', label: 'Pass' }, { value: 'touch', label: 'First touch' },
  { value: 'hold-up', label: 'Held the ball up' }, { value: 'header', label: 'Header', defends: true },
  { value: 'tackle', label: 'Tackle', defends: true }, { value: 'interception', label: 'Interception', defends: true },
  { value: 'press', label: 'Pressing', defends: true }, { value: 'recovery', label: 'Won the ball back', defends: true },
  { value: 'save', label: 'Save', defends: true }, { value: 'claim', label: 'Catch', defends: true },
  { value: 'one-on-one', label: 'One against one', defends: true },
];

export const GAME_LEVELS = [
  { value: 'pro', label: 'Professional' }, { value: 'semi-pro', label: 'Semi professional' },
  { value: 'college', label: 'College' }, { value: 'academy', label: 'Academy' },
  { value: 'u19', label: 'U19' }, { value: 'u17', label: 'U17' }, { value: 'other', label: 'Something else' },
];

export const KIT_COLOURS = [
  'White', 'Black', 'Red', 'Blue', 'Light blue', 'Dark blue', 'Green', 'Yellow', 'Orange',
  'Purple', 'Pink', 'Grey', 'Dark red', 'Two colours or stripes',
];

export const MOMENTS_TARGET = 5;
export const DEFENDING_TARGET = 2;
export const READY_GAMES_TARGET = 3;

const text = (v) => (typeof v === 'string' ? v.trim() : typeof v === 'number' ? String(v) : '');

/** "23:41" or "1:12:05" to seconds. Anything else is null: a guessed time cuts the wrong bit. */
export function parseTime(raw) {
  const m = /^(?:(\d{1,2}):)?(\d{1,3}):([0-5]\d)$/.exec(text(raw).replace(/\s+/g, ''));
  if (!m) return null;
  if (m[1] !== undefined && Number(m[2]) > 59) return null;
  return Number(m[1] || 0) * 3600 + Number(m[2]) * 60 + Number(m[3]);
}

export const showDate = (raw) => {
  const m = /^(\d{4})-(\d{2})/.exec(text(raw));
  if (!m) return text(raw);
  const names = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return names[Number(m[2]) - 1] ? `${names[Number(m[2]) - 1]} ${m[1]}` : text(raw);
};

export const momentsOf = (game) => (Array.isArray(game?.moments)
  ? game.moments.filter((m) => m && typeof m === 'object' && !Array.isArray(m)) : []);

export const actionLabel = (value) => ACTIONS.find((a) => a.value === value)?.label || text(value) || 'Moment';
export const showsDefending = (m) => (typeof m?.defends === 'boolean' ? m.defends : !!ACTIONS.find((a) => a.value === m?.action)?.defends);

export function momentMissing(m) {
  const gaps = [];
  if (parseTime(m?.time) === null) gaps.push('the time');
  if (!ACTIONS.some((a) => a.value === m?.action)) gaps.push('what you did');
  if (!(Number(m?.stars) >= 1 && Number(m?.stars) <= 5)) gaps.push('the stars');
  if (!['yes', 'no'].includes(m?.endedWell)) gaps.push('how it ended');
  return gaps;
}

/** Only the year or only the month. Older games hold a date in words, and that stays fine. */
const HALF_MONTH = /^(\d{4}-|-\d{2})$/;

/** The MUST facts of a game that are still empty, in his words. */
export function factsMissing(game) {
  const g = game || {};
  return [
    !isValidUrl(g.link) && 'the link',
    !text(g.opponent) && 'who you played against',
    !text(g.level) && 'the level',
    (!text(g.date) || HALF_MONTH.test(text(g.date))) && 'the month',
    !text(g.shirtNumber) && 'your shirt number',
    !(text(g.kitShirt) && text(g.kitShorts) && text(g.kitSocks)) && 'your kit colours',
    !text(g.positionPlayed) && 'your position',
    !['yes', 'no'].includes(text(g.linkOpen)) && 'if the link opens for everyone',
    !text(g.filmedBy) && 'who filmed it',
    !['yes', 'no'].includes(text(g.filmUse)) && 'if we can use the film (ask the person who filmed it)',
  ].filter(Boolean);
}

export function gameState(game) {
  const facts = factsMissing(game);
  const moments = momentsOf(game);
  // A moment that ended badly is worth writing down, but it does not go in the video.
  const good = moments.filter((m) => momentMissing(m).length === 0 && m.endedWell === 'yes');
  const defending = good.filter(showsDefending).length;
  const blocked = text(game?.linkOpen) === 'no' ? 'the link does not open for everyone'
    : text(game?.filmUse) === 'no' ? 'we are not allowed to use this film' : '';
  return {
    facts, moments, good: good.length, defending, blocked,
    ready: facts.length === 0 && !blocked && good.length >= MOMENTS_TARGET && defending >= DEFENDING_TARGET,
  };
}

const games = (record) => (Array.isArray(record?.fullGames) ? record.fullGames.filter((g) => g && typeof g === 'object') : []);

export const countReadyGames = (record) => games(record).filter((g) => gameState(g).ready).length;
export const firstUnreadyGame = (record) => games(record).find((g) => isValidUrl(g.link) && !gameState(g).ready) || null;
export const gameName = (g) => (text(g?.opponent) ? `vs ${text(g.opponent)}` : text(g?.label) || 'Untitled game');

/** YouTube can open at the second. Drive cannot, so there we show no button rather than a wrong one. */
export function linkAt(link, seconds) {
  try {
    const url = new URL(normalizeUrl(link));
    const host = url.hostname.replace(/^(www|m)\./, '');
    if (!/^https?:$/.test(url.protocol) || (host !== 'youtube.com' && host !== 'youtu.be')) return null;
    url.searchParams.set('t', `${Math.max(0, Math.floor(seconds) - 3)}s`);
    return url.toString();
  } catch { return null; }
}
