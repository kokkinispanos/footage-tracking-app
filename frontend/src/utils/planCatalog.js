import { getIn } from './nested';
import { ALL_COUNTRIES } from './hubCatalog';
import { POSITIONS } from './catalog';

/**
 * "My game plan": every question we would otherwise have to ask him again later.
 *
 * Panos, 24 Dec 2026: "collect so many information about the player that it would be
 * unreasonable not to succeed". He read this list as A1 to H9 and said yes to all of it. The
 * ids are his, so a question here can always be found in that list
 * (`DELIVERY COACH/HIGHLIGHTS MAKER/QUESTIONS_FOR_THE_APP_DRAFT.md`). A and B, the match facts
 * and the best moments, live inside each full game: see gameFacts.js.
 *
 * The rules of the screens: one screen is one topic, never more than six questions, he can stop
 * and go on later, "I do not know" is always allowed, and a missing answer never blocks him.
 *
 * Where it is stored: inside keys that already exist (`playerCard`, `contact`, `identity`), so
 * firestore.rules did not have to change. `section` + `path` say exactly where.
 *
 * A question has one or more FIELDS. It is answered when every needed field that is on screen
 * holds something, or when he tapped one of the quick answers ("I do not know", "None").
 */

/** His age in whole years, or null when there is no birthday we can read. */
export function ageOf(record, now = new Date()) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(getIn(record, ['identity', 'dateOfBirth'], '')));
  if (!m) return null;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  if (mo < 1 || mo > 12 || d < 1 || d > 31) return null;
  let age = now.getFullYear() - y;
  if (now.getMonth() + 1 < mo || (now.getMonth() + 1 === mo && now.getDate() < d)) age -= 1;
  return age >= 0 && age < 100 ? age : null;
}

/** No birthday means we do not know, and not knowing is treated as under 18. Never the reverse. */
export function needsParent(record) {
  const age = ageOf(record);
  return age === null || age < 18;
}

const wantsCollege = (record) => ['yes', 'maybe'].includes(getIn(record, ['playerCard', 'school', 'collegeInterest']));

const YES_NO = [{ value: 'yes', label: 'Yes' }, { value: 'no', label: 'No' }];
const YES_NO_UNSURE = [...YES_NO, { value: 'notsure', label: 'I am not sure' }];

export const PLAN_SCREENS = [
  // ------------------------------------------------------------------ parent, permission
  {
    key: 'family', title: 'Your parent and your yes',
    intro: 'Your CV and your video carry a name a club can write to. This is where you both say yes.',
    questions: [
      {
        id: 'H4', must: needsParent, section: 'contact',
        label: 'Your mum, your dad, or whoever looks after you',
        hint: 'Are you 18 or over? Then you can skip this one.',
        fields: [
          { path: ['parent', 'name'], type: 'text', label: 'Their name' },
          { path: ['parent', 'email'], type: 'email', label: 'Their email' },
          { path: ['parent', 'phone'], type: 'tel', label: 'Their phone number', placeholder: '+44 7700 900000' },
        ],
      },
      {
        id: 'H5', must: true, when: needsParent, section: 'contact',
        label: 'This one is for your parent. Give them the phone.',
        fields: [{
          path: ['parent', 'showOk'], type: 'parentConsent',
          label: 'Yes, my name, email and phone can be on his CV and his video.',
          why: 'Clubs talk to a parent when a player is under 18. Without this yes we show nothing about you.',
        }],
      },
      {
        id: 'H9', must: true, section: 'identity',
        label: 'Your own yes',
        fields: [{
          path: ['consents', 'sharePackage'], type: 'consent',
          label: 'Clubs and coaches can get my video, my CV and my contact details.',
          why: 'You can take this back any time. Then we stop sending them.',
        }],
      },
    ],
  },
  // ----------------------------------------------------------------------------- school
  {
    key: 'school', title: 'School and college',
    intro: 'Some players go to a college in America, some go straight to a club. This tells us which door is open.',
    questions: [
      {
        id: 'F0', must: true, section: 'playerCard',
        label: 'Would you play for a college in the USA?',
        hint: 'You study and play at the same time.',
        fields: [{
          path: ['school', 'collegeInterest'], type: 'choice',
          options: [...YES_NO, { value: 'maybe', label: 'Maybe' }],
        }],
      },
      {
        id: 'F1', must: true, section: 'playerCard',
        label: 'Are you in school now?',
        fields: [
          {
            path: ['school', 'stage'], type: 'choice',
            options: [
              { value: 'school', label: 'In school' }, { value: 'college', label: 'At college' },
              { value: 'finished', label: 'Finished' }, { value: 'left', label: 'I left early' },
            ],
          },
          {
            path: ['school', 'grade'], type: 'text', label: 'Which grade or year?', placeholder: '11th grade',
            showIf: (r) => ['school', 'college'].includes(getIn(r, ['playerCard', 'school', 'stage'])),
          },
        ],
      },
      {
        id: 'F2', must: true, section: 'playerCard', none: 'I did not finish it',
        label: 'When did you finish high school, or when will you?',
        hint: 'College rules start counting from this month.',
        fields: [{ path: ['school', 'finishedHighSchool'], type: 'month' }],
      },
      {
        id: 'F3', must: true, when: wantsCollege, section: 'playerCard',
        label: 'What is your average grade?',
        hint: 'Example: 3.2 out of 4. College coaches ask this first.',
        fields: [
          { path: ['school', 'gpa'], type: 'text', label: 'Your average', inputMode: 'decimal', placeholder: '3.2' },
          { path: ['school', 'gpaMax'], type: 'text', label: 'The highest you can get', inputMode: 'decimal', placeholder: '4' },
        ],
      },
      {
        id: 'F4', must: false, when: wantsCollege, section: 'playerCard', none: 'I have not taken any',
        label: 'Did you take a test for college?',
        hint: 'SAT, ACT, or an English test like TOEFL, IELTS or Duolingo.',
        fields: [{ path: ['school', 'tests'], type: 'area', rows: 2, placeholder: 'SAT 1180, March 2026' }],
      },
    ],
  },
  {
    key: 'college', title: 'More about college', when: wantsCollege,
    intro: 'We only write down what you tell us. The college decides who can play, not us.',
    questions: [
      {
        id: 'F5', must: true, section: 'playerCard', none: 'No, never',
        label: 'Did you ever sign for a team, or get money from one?',
        hint: 'Write which team, what you got, and when. Tell us all of it, even small things.',
        fields: [{ path: ['school', 'moneyFromTeam'], type: 'area', rows: 3 }],
      },
      {
        id: 'F6', must: true, section: 'playerCard', none: 'None',
        label: 'Which seasons did you already play at a college?',
        fields: [{
          path: ['school', 'seasonsPlayed'], type: 'rows', add: 'Add a season',
          columns: [
            { key: 'college', label: 'College' },
            { key: 'season', label: 'Season', placeholder: '2025' },
          ],
        }],
      },
      {
        id: 'F7', must: false, section: 'playerCard',
        label: 'What would you like to study?',
        fields: [{ path: ['school', 'study'], type: 'text', placeholder: 'Business, sport science' }],
      },
      {
        id: 'F8', must: true, section: 'playerCard',
        label: 'How much can your family pay for college in one year?',
        hint: 'Ask them. An honest answer finds you the right schools faster.',
        fields: [{
          path: ['school', 'budget'], type: 'choice',
          options: [
            { value: '0', label: 'Nothing' }, { value: 'to5', label: 'Up to $5,000' },
            { value: 'to15', label: '$5,000 to $15,000' }, { value: 'to30', label: '$15,000 to $30,000' },
            { value: 'over30', label: 'More than $30,000' },
          ],
        }],
      },
    ],
  },
  // ------------------------------------------------------------------------------- film
  {
    key: 'film', title: 'Your next games on film',
    intro: 'Better film makes a better video. This is how we plan it with you.',
    questions: [
      {
        id: 'C1', must: true, section: 'playerCard', none: 'Nobody yet',
        label: 'Who can film your next games?',
        fields: [{ path: ['film', 'whoFilms'], type: 'text', placeholder: 'My dad' }],
      },
      {
        id: 'C2', must: true, section: 'playerCard', none: 'I have no games planned',
        label: 'When and where are your next four games?',
        fields: [{
          path: ['film', 'nextGames'], type: 'rows', add: 'Add a game',
          columns: [
            { key: 'date', label: 'Day', type: 'date' },
            { key: 'place', label: 'Against who, and where', placeholder: 'FC North, their ground' },
          ],
        }],
      },
      {
        id: 'C3', must: false, section: 'playerCard',
        label: 'What do they film with?',
        fields: [{ path: ['film', 'camera'], type: 'text', placeholder: 'iPhone 14, or a Veo camera' }],
      },
      {
        id: 'C4', must: true, section: 'playerCard', none: 'No, there is no old film',
        label: 'Does your club or school have film of your old games?',
        hint: 'Write who we can ask, and how to reach them.',
        fields: [{ path: ['film', 'oldFilm'], type: 'area', rows: 2 }],
      },
      {
        id: 'C5', must: true, section: 'playerCard',
        label: 'Do you have the first file from the camera?',
        hint: 'Film that went through WhatsApp gets blurry. The file from the camera or the phone stays sharp.',
        fields: [{
          path: ['film', 'originals'], type: 'choice',
          options: [
            { value: 'yes', label: 'Yes' }, { value: 'some', label: 'For some games' }, { value: 'no', label: 'No' },
          ],
        }],
      },
    ],
  },
  // ----------------------------------------------------------------------------- player
  {
    key: 'player', title: 'You as a player',
    intro: 'Write it how your coach would say it.',
    questions: [
      {
        id: 'D1', must: true, section: 'playerCard',
        label: 'Three things coaches always say you are good at',
        fields: [
          { path: ['game', 'praise1'], type: 'text', label: 'First', placeholder: 'I never stop running' },
          { path: ['game', 'praise2'], type: 'text', label: 'Second' },
          { path: ['game', 'praise3'], type: 'text', label: 'Third' },
        ],
      },
      {
        id: 'D2', must: true, section: 'playerCard',
        label: 'What would your coach say you must work on?',
        hint: 'Your training plan starts here. Clubs do not see this answer.',
        fields: [{ path: ['game', 'coachSays'], type: 'text', placeholder: 'My left foot' }],
      },
      {
        // Asked since September on "Your numbers". Same box, same answer, so nobody types it twice.
        id: 'D3', must: false, section: 'playerCard',
        label: 'In which system do you play best, and where in it?',
        fields: [{ path: ['tacticalFit'], type: 'text', placeholder: '4-3-3, holding midfielder' }],
      },
      {
        id: 'D4', must: false, section: 'playerCard',
        label: 'Every position you played in the last 12 months',
        fields: [{
          path: ['game', 'positions'], type: 'rows', add: 'Add a position',
          columns: [
            { key: 'position', label: 'Position', type: 'select', options: POSITIONS },
            { key: 'games', label: 'How many games', inputMode: 'numeric' },
          ],
        }],
      },
      {
        id: 'D5', must: false, section: 'playerCard', none: 'None of these',
        label: 'Which of these do you take for your team?',
        fields: [{
          path: ['game', 'setPieces'], type: 'ticks',
          options: ['Corners', 'Free kicks', 'Penalties', 'Long throws'],
        }],
      },
      {
        id: 'D6', must: true, section: 'playerCard',
        label: 'What is the best team you ever trained or played with?',
        hint: 'Even for one day. Write the team, when it was, and what you did there.',
        fields: [{ path: ['game', 'bestLevel'], type: 'area', rows: 2, placeholder: 'Trained one week with the U19 of ...' }],
      },
    ],
  },
  {
    key: 'trials', title: 'Trials, clubs and awards',
    intro: 'So we never write to the same club twice without knowing it.',
    questions: [
      {
        id: 'D7', must: true, section: 'playerCard', none: 'I never had a trial',
        label: 'Every trial you had',
        fields: [{
          path: ['game', 'trials'], type: 'rows', add: 'Add a trial',
          columns: [
            { key: 'club', label: 'Club' },
            { key: 'month', label: 'When', type: 'month' },
            {
              key: 'result', label: 'How did it end?', type: 'select',
              options: [
                { value: 'offer', label: 'They made an offer' }, { value: 'again', label: 'They want to see me again' },
                { value: 'no', label: 'They said no' }, { value: 'silence', label: 'I never heard back' },
                { value: 'waiting', label: 'I am still waiting' },
              ],
            },
            { key: 'said', label: 'What did they tell you?', wide: true },
          ],
        }],
      },
      {
        id: 'D8', must: true, section: 'playerCard', none: 'Nobody yet',
        label: 'Who already has your name or your video?',
        hint: 'Clubs, coaches, schools, agents. Everyone you wrote to.',
        fields: [{
          path: ['game', 'knownBy'], type: 'rows', add: 'Add one',
          columns: [
            { key: 'who', label: 'Who' },
            { key: 'has', label: 'What do they have, and since when?' },
          ],
        }],
      },
      {
        id: 'D9', must: false, section: 'playerCard', none: 'Nothing yet',
        label: 'Captain, awards, national or regional team',
        hint: 'If you can prove it, add a link. A photo or a news page is fine.',
        fields: [{
          path: ['game', 'honours'], type: 'rows', add: 'Add one',
          columns: [
            { key: 'type', label: 'What is it?', type: 'select', options: ['Captain', 'Award', 'National team', 'Regional team'] },
            { key: 'what', label: 'Tell us more', placeholder: 'U17, two games' },
            { key: 'when', label: 'Year', inputMode: 'numeric', placeholder: '2025' },
            { key: 'proof', label: 'Link that proves it', type: 'url' },
          ],
        }],
      },
      {
        id: 'D10', must: false, section: 'playerCard', none: 'Nobody ever tested me',
        label: 'Numbers somebody tested',
        hint: 'Only what was measured. A guess gets found out at the trial.',
        fields: [{
          path: ['game', 'tests'], type: 'rows', add: 'Add a test',
          columns: [
            {
              key: 'test', label: 'Test', type: 'select',
              options: ['10 m sprint (seconds)', '30 m sprint (seconds)', 'Jump (cm)', 'Yo-Yo test (level)', 'Beep test (level)'],
            },
            { key: 'result', label: 'Your number', inputMode: 'decimal' },
            { key: 'date', label: 'When', type: 'month' },
            { key: 'who', label: 'Who measured it?' },
          ],
        }],
      },
    ],
  },
  // ----------------------------------------------------------------------------- moving
  {
    key: 'move', title: 'Where and when you can go',
    intro: 'We only write to clubs you would really go to.',
    questions: [
      {
        id: 'G1', must: true, section: 'playerCard',
        label: 'Which countries would you move to?',
        hint: 'Put the best one first.',
        fields: [
          { path: ['move', 'wantCountries'], type: 'countries', label: 'I would go to', options: ALL_COUNTRIES, ordered: true },
          { path: ['move', 'notCountries'], type: 'countries', label: 'I would never go to', options: ALL_COUNTRIES, optional: true },
        ],
      },
      {
        id: 'G2', must: true, section: 'playerCard',
        label: 'What is the first day you can travel to a trial?',
        fields: [
          { path: ['move', 'firstDay'], type: 'date' },
          {
            path: ['move', 'blockedDays'], type: 'text', label: 'Days you can never travel', optional: true,
            placeholder: 'Exams, 3 to 14 June',
          },
        ],
      },
      {
        id: 'G3', must: true, section: 'playerCard',
        label: 'How long can you stay on a trial?',
        fields: [{
          path: ['move', 'trialLength'], type: 'choice',
          options: [
            { value: '3d', label: 'Up to 3 days' }, { value: '1w', label: 'One week' },
            { value: '2w', label: 'Two weeks' }, { value: '1m', label: 'A month or more' },
          ],
        }],
      },
      {
        id: 'G4', must: true, section: 'playerCard',
        label: 'Who pays for the trip to a trial?',
        hint: 'Most clubs do not pay for flights. Ask at home before you answer.',
        fields: [
          { path: ['move', 'whoPays'], type: 'text', placeholder: 'My parents' },
          {
            path: ['move', 'payLimit'], type: 'choice', label: 'Up to how much for one trip?',
            options: [
              { value: '0', label: 'Nothing' }, { value: 'to300', label: 'Up to $300' },
              { value: 'to800', label: '$300 to $800' }, { value: 'to2000', label: '$800 to $2,000' },
              { value: 'over2000', label: 'More than $2,000' },
            ],
          },
        ],
      },
    ],
  },
  {
    key: 'offer', title: 'What you would say yes to',
    intro: 'An offer can come fast. It helps to know your answer before it does.',
    questions: [
      {
        id: 'G5', must: true, section: 'playerCard',
        label: 'Would you start in a lower league, or without pay for the first season?',
        fields: [{
          path: ['move', 'lowerLeague'], type: 'choice',
          options: [...YES_NO, { value: 'depends', label: 'It depends' }],
        }],
      },
      {
        id: 'G6', must: true, section: 'playerCard', none: 'Nothing, I just want to play',
        label: 'What must a club give you, or you say no?',
        fields: [{
          path: ['move', 'clubMustOffer'], type: 'ticks',
          options: ['A place to live', 'Food', 'Pay', 'School', 'Help with the visa'],
        }],
      },
      {
        id: 'G7', must: true, section: 'playerCard',
        label: 'Did a country ever say no to a visa for you?',
        fields: [
          { path: ['move', 'visaRefused'], type: 'choice', options: YES_NO },
          {
            path: ['move', 'visaWhere'], type: 'text', label: 'Which country, and when?',
            showIf: (r) => getIn(r, ['playerCard', 'move', 'visaRefused']) === 'yes',
          },
        ],
      },
      {
        id: 'G8', must: true, section: 'playerCard', none: 'Nobody',
        label: 'Which parents or grandparents were born in another country?',
        hint: 'Any country. A second passport can change everything for you.',
        fields: [{
          path: ['move', 'family'], type: 'rows', add: 'Add a person',
          columns: [
            {
              key: 'who', label: 'Who', type: 'select',
              options: ['Mum', 'Dad', "Mum's mum", "Mum's dad", "Dad's mum", "Dad's dad"],
            },
            { key: 'country', label: 'Born in', type: 'select', options: ALL_COUNTRIES },
            { key: 'papers', label: 'Which papers do you have?', placeholder: 'Birth paper, old passport, none yet', wide: true },
          ],
        }],
      },
    ],
  },
  // -------------------------------------------------------------------------------- him
  {
    key: 'you', title: 'You and the people around you',
    intro: 'Your emails to clubs should sound like you. So tell us in your own words.',
    questions: [
      {
        id: 'H1', must: true, section: 'playerCard', noUnknown: true,
        label: 'Why do you want this?',
        hint: 'Two or three sentences. There is no wrong answer.',
        fields: [{ path: ['you', 'why'], type: 'area', rows: 3 }],
      },
      {
        id: 'H2', must: true, section: 'playerCard', none: 'Nothing',
        label: 'What could stop you in the next six months?',
        hint: 'School, money, work, a move. If we know it, we can plan around it.',
        fields: [{ path: ['you', 'couldStop'], type: 'area', rows: 2 }],
      },
      {
        id: 'H3', must: true, section: 'playerCard', none: 'I decide on my own',
        label: 'Who helps you decide?',
        fields: [
          { path: ['you', 'decider', 'name'], type: 'text', label: 'Their name' },
          { path: ['you', 'decider', 'relation'], type: 'text', label: 'Who are they to you?', placeholder: 'My dad, my coach, my agent' },
          { path: ['you', 'decider', 'reach'], type: 'text', label: 'Best way to reach them' },
        ],
      },
      {
        id: 'H6', must: false, section: 'playerCard',
        label: 'When can we call you?',
        fields: [
          { path: ['you', 'callTimes'], type: 'text', label: 'Best days and hours', placeholder: 'Monday to Friday after 5 pm' },
          { path: ['you', 'timeZone'], type: 'text', label: 'Which city are you in?', placeholder: 'So we know your time' },
        ],
      },
      {
        id: 'H7', must: true, section: 'playerCard', none: 'I am not on social media',
        label: 'Your Instagram, TikTok and the rest',
        fields: [{
          path: ['you', 'socialsChecked'], type: 'consent',
          label: 'I went through my posts. What a coach should not see is gone.',
          why: 'Coaches look you up before they answer. Fights, drinking and bad words cost you trials.',
        }],
      },
      {
        id: 'H8', must: true, section: 'contact', none: 'I have no coach now',
        label: 'Can we talk to the coach you have now?',
        hint: 'We never write to him before you say yes here.',
        fields: [
          { path: ['coach', 'may'], type: 'choice', options: YES_NO },
          ...['name', 'email', 'phone'].map((key) => ({
            path: ['coach', key], type: { name: 'text', email: 'email', phone: 'tel' }[key],
            label: { name: 'His or her name', email: 'Email', phone: 'Phone number' }[key],
            optional: key === 'phone',
            showIf: (r) => getIn(r, ['contact', 'coach', 'may']) === 'yes',
          })),
        ],
      },
    ],
  },
  // ----------------------------------------------------------------------------- health
  {
    key: 'body', title: 'Your body and your health', health: true,
    intro: 'Private. Only you and your coach here see this. It is never on your CV, your video or in any file we send.',
    questions: [
      {
        id: 'E1', must: true, health: true, section: 'playerCard',
        label: 'Can you play a full game today?',
        fields: [
          { path: ['body', 'fit'], type: 'choice', options: YES_NO },
          {
            path: ['body', 'fitWhy'], type: 'text', label: 'What is wrong, and until when?',
            showIf: (r) => getIn(r, ['playerCard', 'body', 'fit']) === 'no',
          },
        ],
      },
      {
        id: 'E2', must: true, health: true, section: 'playerCard', none: 'None',
        label: 'Injuries in the last two years that kept you out for more than three weeks',
        fields: [{ path: ['body', 'injuries'], type: 'area', rows: 2, placeholder: 'Ankle, March 2025, six weeks' }],
      },
      {
        id: 'E3', must: false, health: true, section: 'playerCard', none: 'I never had one',
        label: 'When was your last sports check with a doctor?',
        hint: 'Many trials ask for this paper.',
        fields: [{ path: ['body', 'medicalDate'], type: 'date' }],
      },
      {
        id: 'E4', must: true, health: true, section: 'playerCard',
        label: 'How many hours do you train in a normal week?',
        fields: [
          { path: ['body', 'teamHours'], type: 'text', label: 'With your team', unit: 'hours', inputMode: 'decimal' },
          { path: ['body', 'ownHours'], type: 'text', label: 'On your own', unit: 'hours', inputMode: 'decimal' },
        ],
      },
      {
        id: 'E5', must: true, health: true, section: 'playerCard', noUnknown: true,
        label: 'Do you have insurance that pays if you get hurt on a trial abroad?',
        fields: [{ path: ['body', 'insurance'], type: 'choice', options: YES_NO_UNSURE }],
      },
    ],
  },
];

/** Every question, flat, for the export and the checks. */
export const PLAN_QUESTIONS = PLAN_SCREENS.flatMap((s) => s.questions.map((q) => ({ ...q, screen: s.key, screenWhen: s.when })));

/** Where "I do not know" and "None" are kept. A health one stays inside the health block. */
export const quickPath = (q) => ['playerCard', ...(q.health ? ['body', 'quick'] : ['quick']), q.id];

