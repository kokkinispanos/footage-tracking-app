// A made-up player for /demo/college. Everything happens in this browser tab: nothing is sent, nothing is saved.
// The words of the yes are a copy; the real page always gets them from the door.
const NAMES = [['Harris College', 'Dallas', 'TX', 'NCAA D1', 'in budget', '14800', 'match'], ['Riverton College', 'Tampa', 'FL', 'NAIA', 'in budget', '12900', 'likely'], ['Lakeview University', 'Madison', 'WI', 'NCAA DIII', 'in budget', '14100', 'match'], ['North Bay College', 'Portland', 'OR', 'NCAA DII', 'needs aid', '31200', 'reach'], ['Stonefield University', 'Albany', 'NY', 'NCAA DIII', 'needs aid', '38500', 'match'], ['Cedar Valley College', 'Tulsa', 'OK', 'JC-D1', 'in budget', '9800', 'likely']];
const PLAYER = ['You may send emails to college soccer coaches from my Gmail, in my name.', 'You may look in my Gmail for mail from these colleges, and for notes that an email did not arrive. You open only that mail.', 'You may use an AI tool to sort their answers for me.', 'You may use my name, position, height, grades, phone number, Instagram and videos in these emails.'];
const PARENT = ['I am the parent or guardian of this player.', 'You may send emails to college soccer coaches from his Gmail, in his name.', 'You may look in his Gmail for mail from these colleges, and for notes that an email did not arrive. You open only that mail.', 'You may use an AI tool to sort their answers for him.', 'You may use his name, position, height, grades, phone number, Instagram and videos in these emails.'];
export const DEMO_RECORD = {
  profile: { fullName: 'Leo Martin', position: 'Center Back' }, identity: { dateOfBirth: '2010-05-31', birthTown: 'Leeds', birthCountry: 'England' },
  playerCard: { heightCm: '185', school: { finishedHighSchool: '2028-06', gpa: '3.4', gpaMax: '4', budget: 'to15' } }, contact: { phone: '+44 7700 900000', instagram: 'leo.martin', gmailForClubs: 'leo.martin.demo@gmail.com' },
  topThreeClips: [1, 2, 3].map((i) => ({ link: `https://youtu.be/demovideo${i}0` })),
};
const list = () => Array.from({ length: 24 }, (_, i) => { const n = NAMES[i % 6]; return { id: `d${i}`, name: i < 6 ? n[0] : `${n[0]} ${Math.floor(i / 6) + 1}`, city: n[1], state: n[2], level: n[3], price: n[4], cost: n[5], band: n[6], form: i % 6 === 4 ? '' : 'https://example.com/form', page: 'https://example.com', status: 'open', form_sent: false, form_how: '', isnew: false }; });

export function makeDemo(pause = 350) {
  const d = { facts: {}, wishes: null, history: '', clips: [], schools: [], list_yes: false, permission_at: '', parent: '', said: '', stop: null, video: true, gmail: false, run: { sent: 0, coaches: 0, schools: 0, waiting: 0, answers: [] } };
  const view = () => {
    const done = { facts: !!d.facts.first, wishes: !!d.wishes, clips: d.clips.length >= 3, list: d.list_yes, yes: !!d.permission_at, parent: !!d.parent };
    const ready = Object.values(done).every(Boolean); const left = d.schools.filter((s) => s.status === 'open' && !s.form_sent);
    const steps = [...Object.entries(done).map(([key, v]) => ({ key, done: v })), { key: 'forms', done: ready && !left.length }]; const first = steps.find((s) => !s.done);
    const [turn, what] = d.stop ? ['stopped', ''] : first && first.key === 'parent' ? (d.said ? ['coach', 'parent_check'] : ['parent', 'parent']) : first && first.key === 'forms' && !d.gmail ? ['coach', 'gmail'] : first ? ['player', first.key] : d.gmail ? ['machine', ''] : ['coach', 'gmail'];
    return { ok: true, on: true, machine: d.gmail, error: '', first: d.facts.first || '', facts: d.facts, dob: '2010-05-31', wishes: d.wishes, history: d.history, clips: d.clips, list_id: `demo${d.schools.length}`, schools: d.schools.map((s) => ({ ...s })), list_yes: d.list_yes, list_yes_at: d.list_yes ? 'x' : '', permission_at: d.permission_at, words: PLAYER, version: 'demo', parent: { need: true, done: !!d.parent, said: !!d.said && !d.parent, by: d.parent, link: d.permission_at ? 'demo-link' : '' }, gmail: { address: 'leo.martin.demo@gmail.com', connected: d.gmail }, video: d.video, forms_open: ready, stop: d.stop, steps, turn, what, run: d.run, min_clips: 3, max_clips: 18 };
  };
  const now = () => new Date().toISOString();
  const no = (error, bad) => ({ ...view(), ok: false, error, bad });
  const player = async (act, b = {}) => {
    await new Promise((r) => setTimeout(r, pause));
    if (act === 'facts') { const bad = {}; for (const k of ['first', 'last', 'height', 'pos1', 'year', 'from', 'phone', 'instagram']) if (!b[k]) bad[k] = 'We still need this.'; if (Object.keys(bad).length) return no('One or two things are not right yet.', bad); d.facts = { ...b, dob: '2010-05-31' }; }
    if (act === 'wishes') { if (!b.levels.length) return no('Pick at least one level.'); if (!b.history) return no('Tell us if you already play at a college.'); d.wishes = b; d.history = 'no'; d.schools = list(); d.list_yes = false; }
    if (act === 'clips') { if (b.clips.length < 3) return no('We need 3 different videos to start.'); d.clips = b.clips; }
    if (act === 'list') { d.schools = d.schools.map((s) => ({ ...s, status: b.removed.includes(s.id) ? 'removed' : 'open' })); d.list_yes = true; }
    if (act === 'yes') d.permission_at = now();
    if (act === 'form') d.schools = d.schools.map((s) => (s.id === b.school_id ? { ...s, form_sent: b.how !== 'undo', form_how: b.how } : s));
    if (act === 'stop') d.stop = { by: 'player' };
    if (act === 'go') d.stop = null;
    return view();
  };
  const parentView = () => { const v = view(); return { ok: true, on: true, machine: d.gmail, first: v.first, need: true, ready: d.list_yes && !!d.permission_at, done: !!d.said, checked: !!d.parent, by: d.said, list_id: 'demo', uses: [['Name', 'Leo Martin'], ['Position', 'CB'], ['Height', '6\'1"'], ['Grades (GPA)', '3.4'], ['High school ends', '2028'], ['Phone', '+44 **** ***000'], ['Instagram', '@leo.martin'], ['Videos', `${v.clips.length} football videos`]], words: PARENT, version: 'demo', email_hint: '', gmail: v.gmail.address, schools: v.schools.filter((s) => s.status === 'open'), stop: d.stop ? { ...d.stop, mine: d.stop.by === 'parent' } : null, run: { ...d.run, answers: d.run.answers.length } }; };
  const parent = async (act, b = {}) => {
    await new Promise((r) => setTimeout(r, pause));
    if (act === 'yes') { if (!/\S\s+\S/.test(b.name.trim())) return { ...parentView(), ok: false, error: 'Write your first and last name.' }; if (!/^\S+@\S+\.\S+$/.test(b.email)) return { ...parentView(), ok: false, error: 'Write your own email address.' }; d.said = b.name; }
    if (act === 'stop') d.stop = { by: 'parent' };
    if (act === 'go') return { ...parentView(), asked: true };
    return parentView();
  };
  /** Jump to a later day, to see the page while it runs. */
  const jump = async () => {
    await player('facts', { first: 'Leo', last: 'Martin', height: '6\'1"', pos1: 'CB', pos2: 'RB', year: '2028', gpa: '3.4', from: 'Leeds, England', phone: '+44 7700 900000', instagram: 'leo.martin', whatsapp: 'yes' });
    d.wishes = { levels: ['d1', 'd2', 'd3', 'naia'], regions: [], budget: 15000, home_state: '' }; d.history = 'no'; d.schools = list().map((s, i) => ({ ...s, form_sent: i < 24, form_how: 'sent' })); d.clips = DEMO_RECORD.topThreeClips.map((c) => c.link); d.list_yes = true; d.permission_at = now(); d.parent = 'Anna Martin'; d.said = d.parent; d.gmail = true; d.stop = null;
    d.run = { sent: 46, coaches: 31, schools: 18, waiting: 20, answers: [['Harris College', 'green', 'Step up. Say yes to the call. Give 2 or 3 times with your time zone. Then open the call kit.'], ['Lakeview University', 'yellow', 'Hold. Fill in the form, then answer that it is done and ask one question.'], ['North Bay College', 'red', 'Step back. Say thank you in one line. This school is closed.']].map(([school, colour, move]) => ({ at: now(), school, colour, move })) };
  };
  const desk = async (act, b = {}) => {
    const v = view(); const row = (o) => ({ player_id: 'demo', hub_uid: 'demo', name: 'Leo Martin', turn: v.turn, what: v.what, stop: d.stop ? `${d.stop.by}: pressed stop` : '', history: '', steps_done: v.steps.filter((s) => s.done).length, steps: v.steps.length, schools: v.schools.filter((s) => s.status === 'open').length, forms_left: v.schools.filter((s) => s.status === 'open' && !s.form_sent).length, mailbox: v.gmail.address, gmail: d.gmail, hold: '', sent: d.run.sent, coaches: d.run.coaches, answers: d.run.answers.length, minor: true, dob: '2010-05-31', parent_link: v.parent.link, parent_said: d.said && !d.parent ? { at: 'x', by: `${d.said}, anna@example.com`, same: false, file: 'anna@example.com' } : null, ...o });
    if (act === 'stop') d.stop = { by: 'coach' }; if (act === 'go') d.stop = null; if (act === 'parent') { d.parent = d.said; v.turn = 'coach'; v.what = 'gmail'; } if (act === 'parent_no') d.said = '';
    return { ok: true, on: true, machine: d.gmail, players: [row(act === 'stop' ? { stop: 'coach: stopped by us' } : act === 'go' ? { stop: '' } : {}), row({ player_id: 'demo2', hub_uid: 'demo2', parent_said: null, name: 'Max King', turn: 'coach', what: 'history', stop: '', history: 'ask: I played one year at Riverton', sent: 0, coaches: 0, answers: 0, gmail: false })], view: act === 'look' ? { ...v } : null, asked: b };
  };
  return { player, parent, desk, jump };
}
