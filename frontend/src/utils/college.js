// Words and small helpers of the college pages. Pure: no network, so tests/college.test.mjs can run it.
// Every rule that matters lives behind the door (n8n "College Door"). This file only makes it easy for him.

export const POSITIONS = [
  ['GK', 'Goalkeeper'], ['CB', 'Center back'], ['LB', 'Left back'], ['RB', 'Right back'], ['LWB', 'Left wing back'],
  ['RWB', 'Right wing back'], ['CDM', 'Defensive midfielder'], ['CM', 'Central midfielder'], ['CAM', 'Attacking midfielder'],
  ['LM', 'Left midfielder'], ['RM', 'Right midfielder'], ['LW', 'Left winger'], ['RW', 'Right winger'], ['ST', 'Striker'],
].map(([value, label]) => ({ value, label }));

// Only the hub positions that can mean one thing. A winger can be left or right, so we ask him.
const HUB_POSITION = {
  Goalkeeper: 'GK', 'Center Back': 'CB', 'Defensive Midfielder': 'CDM', 'Central Midfielder': 'CM',
  'Attacking Midfielder': 'CAM', Striker: 'ST',
};

export const toFeet = (cm) => {
  const n = Number(cm);
  if (!Number.isFinite(n) || n < 122 || n > 241) return '';
  const inches = Math.round(n / 2.54);
  return `${Math.floor(inches / 12)}'${inches % 12}"`;
};

export const HEIGHTS = Array.from({ length: 31 }, (_, i) => {
  const inches = 60 + i;
  const value = `${Math.floor(inches / 12)}'${inches % 12}"`;
  return { value, label: `${value}  (${Math.round(inches * 2.54)} cm)` };
});

export const LEVELS = [
  { value: 'd1', label: 'NCAA D1', why: 'The top level. The fewest places.' },
  { value: 'd2', label: 'NCAA D2', why: 'Strong soccer.' },
  { value: 'd3', label: 'NCAA D3', why: 'The most schools. Study comes first.' },
  { value: 'naia', label: 'NAIA', why: 'Smaller schools. Many players from abroad.' },
  { value: 'jc', label: 'Junior college', why: '2 years, then you move to a bigger college.' },
];

export const REGIONS = ['Northeast', 'Mid-Atlantic', 'South', 'Midwest', 'Southwest', 'West'];

export const BUDGETS = [
  { value: '0', label: 'Nothing' }, { value: '5000', label: 'Up to $5,000' }, { value: '15000', label: 'Up to $15,000' },
  { value: '30000', label: 'Up to $30,000' }, { value: '60000', label: 'More than $30,000' },
];
const HUB_BUDGET = { 0: '0', to5: '5000', to15: '15000', to30: '30000', over30: '60000' };

export const STATES = ('AL AK AZ AR CA CO CT DE FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY DC').split(' ');

const text = (v) => (typeof v === 'string' || typeof v === 'number' ? String(v).trim() : '');

/** What we already know from his hub, so he corrects instead of typing. What he saved here before always wins. */
export function prefillFacts(record, saved) {
  const r = record || {};
  const card = r.playerCard || {};
  const school = card.school || {};
  const words = text(r.profile?.fullName).split(/\s+/).filter(Boolean);
  const gpa = text(school.gpa).replace(',', '.');
  const known = {
    first: words[0] || '',
    last: words.slice(1).join(' '),
    height: toFeet(card.heightCm),
    pos1: HUB_POSITION[text(r.profile?.position)] || '',
    pos2: '',
    year: (/^(20\d\d)/.exec(text(school.finishedHighSchool)) || [])[1] || '',
    gpa: /^4([.,]0+)?$/.test(text(school.gpaMax)) && /^[0-4](\.\d{1,2})?$/.test(gpa) ? gpa : '',
    phone: text(r.contact?.phone),
    whatsapp: 'no',
    instagram: text(r.contact?.instagram).replace(/^https?:\/\/(www\.)?instagram\.com\//i, '').replace(/[/?#].*$/, '').replace(/^@/, ''),
    from: [text(r.identity?.birthTown), text(r.identity?.birthCountry)].filter(Boolean).join(', '),
  };
  const out = { ...known };
  for (const k of Object.keys(known)) if (saved && saved[k] !== undefined) out[k] = text(saved[k]);
  return out;
}

export function prefillWishes(record, saved, history) {
  const school = record?.playerCard?.school || {};
  return {
    levels: saved?.levels || [],
    regions: saved ? (saved.regions?.length ? saved.regions : REGIONS) : REGIONS,
    budget: saved ? String(saved.budget) : HUB_BUDGET[text(school.budget)] ?? '',
    home_state: saved?.home_state || '',
    history: history || '',
    history_text: '',
  };
}

const YT = /^(?:https?:\/\/)?(?:www\.|m\.)?(?:youtube\.com\/(?:watch\?(?:[^#\s]*&)?v=|shorts\/|live\/|embed\/)|youtu\.be\/)([\w-]{11})(?![\w-])/i;
export const youtubeId = (u) => (YT.exec(text(u)) || [])[1] || '';

/** YouTube links he already gave us in My footage, each one once. */
export function hubClips(record) {
  const all = [
    ...(Array.isArray(record?.topThreeClips) ? record.topThreeClips : []),
    ...Object.values(record?.skillClips || {}).flatMap((l) => (Array.isArray(l) ? l : [])),
  ].map((c) => text(c?.link)).filter(youtubeId);
  const seen = new Set();
  return all.filter((u) => !seen.has(youtubeId(u)) && seen.add(youtubeId(u)));
}

const money = (n) => `$${Math.round(Number(n)).toLocaleString('en-US')}`;
export const priceLine = (s) => (s.cost ? `About ${money(s.cost)} a year` : 'Price not known');
export const priceNote = (s) => ({ 'in budget': 'Fits your money', 'needs aid': 'Costs more than you said' }[s.price] || '');
export const levelName = (l) => ({ 'NCAA DII': 'NCAA D2', 'NCAA DIII': 'NCAA D3' }[l] || (/^JC/.test(l || '') ? 'Junior college' : l || ''));
export const gradesNote = (s) => ({ reach: 'Their grades are higher than yours', match: 'Their grades are close to yours', likely: 'Their grades are lower than yours' }[s.band] || '');

export const STEP_TITLES = {
  facts: 'Check your facts', wishes: 'Pick your kind of college', clips: 'Your best videos', list: 'Your college list',
  yes: 'Your yes', parent: 'The yes of your parent', forms: 'Send the college forms',
};

/** One sentence that says who has to move now. `mine` = the player. */
export function turnText(view) {
  const left = view.schools.filter((s) => s.status === 'open' && !s.form_sent).length;
  if (view.stop) {
    return view.stop.by === 'player' ? { mine: true, title: 'You stopped your emails', body: 'Nothing goes out. You can start again at the bottom of this page.' }
      : view.stop.by === 'parent' ? { mine: false, title: 'Your parent stopped your emails', body: 'Nothing goes out. Talk to your parent. It starts again after we talked to your parent.' }
        : { mine: false, title: 'We paused your emails', body: 'Nothing goes out right now. Write to Coach Chris if you do not know why.' };
  }
  const mine = {
    facts: ['Check your facts', 'It takes 2 minutes. We filled in what we already know.'],
    wishes: ['Pick your kind of college', 'A few taps. Then we make your list at once.'],
    clips: ['Add your best videos', `At least ${view.min_clips}. With 9, every email gets a new one.`],
    list: ['Look at your college list', 'Take off the ones you do not want. Then say yes.'],
    yes: ['Say yes, so we can write for you', 'Read 4 short lines and tick 1 box.'],
    forms: [`Send ${left === 1 ? 'the last form' : 'the next forms'}`, `${left} left. A coach gets our email only after your form.`],
  };
  if (view.turn === 'player') return { mine: true, step: view.what, title: mine[view.what]?.[0] || 'Go on', body: mine[view.what]?.[1] || '' };
  if (view.turn === 'parent') return { mine: true, step: 'parent', title: 'Now your parent has to say yes', body: view.parent?.again ? 'Your list changed, so your parent looks at it once more. It is the same link.' : 'Send your parent the link. It takes 2 minutes and needs no login.' };
  // We connect his Gmail, and his forms do not wait for that: he always sees what HE can do now.
  if (view.turn === 'coach' && view.what === 'gmail' && left) return { mine: true, step: 'forms', title: mine.forms[0], body: `${mine.forms[1]} We connect your Gmail at the same time.` };
  if (view.turn === 'coach') {
    const what = {
      parent_check: ['We check the yes of your parent', 'Your parent said yes. We talk to your parent once, then you go on.'],
      history: ['Coach Chris looks at your college story', 'You already played at a college, so we check that first. Your other steps stay open.'],
      video: ['Coach Chris checks your highlight video', 'Your part is done for now. When he says it is good, your forms open.'],
      hold: ['We check your inbox', 'Something in your inbox needs a look from us first. New emails wait. Your answers are still here.'],
      gmail: ['We connect your Gmail', 'We write to you with one link. We never ask for your password.'],
    }[view.what] || ['It is our turn', 'You do not have to do anything now.'];
    return { mine: false, title: what[0], body: what[1] };
  }
  if (!view.machine) return { mine: false, title: 'Everything is ready', body: 'You did it all. We start your emails soon, and then you see every number here.' };
  return { mine: false, title: 'Your emails are running', body: 'Look here for answers, and open your Gmail every day.' };
}

/** His answers, ready to copy into a college form. */
export const copyList = (view, email) => {
  const f = view.facts || {};
  const pos = (p) => POSITIONS.find((x) => x.value === p)?.label || '';
  return [
    ['Email', view.gmail?.address || email || ''], ['First name', f.first], ['Last name', f.last], ['Phone', f.phone], ['Birthday', f.dob], ['Height', f.height],
    ['Position', [pos(f.pos1), pos(f.pos2)].filter(Boolean).join(', ')], ['High school ends', f.year], ['GPA', f.gpa], ['From', f.from],
    ['Instagram', f.instagram ? `@${f.instagram}` : ''], ['Best video', view.clips?.[0] || ''],
  ].filter(([, v]) => v).map(([label, value]) => ({ label, value }));
};

export const COLOURS = {
  green: { label: 'Good news', tone: 'border-success/40 bg-success/[0.08] text-success' },
  yellow: { label: 'Needs you', tone: 'border-warning/40 bg-warning/[0.08] text-warning' },
  red: { label: 'Step back', tone: 'border-error/40 bg-error/[0.08] text-error' },
};

/** Coach page: what waits, in his words. */
export const COACH_TURN = {
  parent_check: 'YOU: check that this is his parent', history: 'YOU: look at his college story', video: 'YOU: tick his highlight video in his hub', gmail: 'YOU: connect his Gmail', hold: 'YOU: look at his inbox',
  facts: 'HIM: check his facts', wishes: 'HIM: pick his colleges', clips: 'HIM: add his videos', list: 'HIM: say yes to his list', yes: 'HIM: say yes to the emails', forms: 'HIM: send the forms', parent: 'PARENT: say yes',
};
