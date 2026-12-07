/**
 * Filum questionnaire – shared by the form, the server action, the account page and matching.
 *
 * Two parts:
 *  - Essentials (required): filters, 3–7 interest tags, 14 core statements (2 per dimension).
 *  - Go deeper (optional): 21 more statements (3 per dimension) + how much each dimension matters.
 *
 * Statements are answered on a 5-point scale and stored in long_answers as strings '1'–'5'
 * under their key (e.g. 'life_1'). Importance is stored as 'imp_<dimension>' = '1' | '2' | '3'.
 */

export type Question = {
  key: string;
  label: string;
  hint?: string;
  type: 'single' | 'multi' | 'range';
  options?: string[];
  min?: number; // for multi
  max?: number; // for multi
  required?: boolean;
};

export type DimensionKey = 'life' | 'values' | 'energy' | 'closeness' | 'conflict' | 'curiosity' | 'spontaneity';

export type Statement = {
  key: string;
  dim: DimensionKey;
  text: string;
  core: boolean; // part of the required essentials
  reverse?: boolean; // agreeing points to the low end of the dimension
  hi?: string; // match reason when both agree (4–5)
  lo?: string; // match reason when both disagree (1–2)
};

const AGES = Array.from({ length: 18 }, (_, i) => String(18 + i)); // 18–35

export const LIKERT = ['Strongly disagree', 'Disagree', 'Neutral', 'Agree', 'Strongly agree'];
export const IMPORTANCE = ['Not important', 'Somewhat', 'Very important'];

export const DIMENSIONS: { key: DimensionKey; label: string }[] = [
  { key: 'life', label: 'Life plans' },
  { key: 'values', label: 'Values' },
  { key: 'energy', label: 'Energy & lifestyle' },
  { key: 'closeness', label: 'Closeness & space' },
  { key: 'conflict', label: 'Conflict & communication' },
  { key: 'curiosity', label: 'Curiosity & depth' },
  { key: 'spontaneity', label: 'Humour & spontaneity' },
];

export const TAGS = [
  // Sport & outdoor
  'Bouldering', 'Running', 'Gym', 'Yoga', 'Hiking', 'Skiing', 'Cycling', 'Swimming',
  // Culture
  'Museums', 'Theatre', 'Concerts', 'Reading', 'Cinema', 'Photography', 'Art & drawing',
  // Music & nightlife
  'Techno', 'Indie', 'Hip-hop', 'Festivals', 'Bars', 'Karaoke',
  // Food & chill
  'Cooking', 'Café hopping', 'Wine', 'Brunch', 'Board games', 'Gaming',
  // Other
  'Travel', 'Politics & debates', 'Startups',
];

/** Filters + tags (all required). */
export const ESSENTIALS: Question[] = [
  { key: 'tags', label: 'What are you into?', hint: 'Pick 3 to 7', type: 'multi', min: 3, max: 7, required: true, options: TAGS },
  { key: 'age_range', label: 'Age range you’d like to meet', type: 'range', options: AGES, required: true },
  { key: 'smoking', label: 'Smoking', type: 'single', options: ['Never', 'Socially', 'Yes'], required: true },
  { key: 'kids', label: 'Kids one day?', type: 'single', options: ['Want kids', 'Don’t want kids', 'Not sure yet'], required: true },
  {
    key: 'dealbreakers', label: 'Dealbreakers', hint: 'Optional – we’ll never match you with someone who has these', type: 'multi', max: 4,
    options: ['Smoking', 'Different relationship goals', 'Doesn’t want kids', 'Definitely wants kids'],
  },
];

export const STATEMENTS: Statement[] = [
  // Life plans (high = settling down, family)
  { key: 'life_1', dim: 'life', core: true, text: 'I see myself having kids in the next ten years.', hi: 'You both see kids in your future.', lo: 'Neither of you is thinking about kids yet.' },
  { key: 'life_2', dim: 'life', core: true, reverse: true, text: 'Right now my career comes before almost everything else.', hi: 'Career comes first for both of you right now.', lo: 'Neither of you lets work run your life.' },
  { key: 'life_3', dim: 'life', core: false, text: 'I’d like to settle down in one city rather than keep moving.' },
  { key: 'life_4', dim: 'life', core: false, text: 'I imagine getting married someday.' },
  { key: 'life_5', dim: 'life', core: false, text: 'I’d rather have a calm, steady life than an unpredictable one.' },

  // Values (high = tradition, strong convictions)
  { key: 'values_1', dim: 'values', core: true, text: 'Traditions matter to me.', hi: 'Traditions matter to both of you.', lo: 'Neither of you is big on tradition.' },
  { key: 'values_2', dim: 'values', core: true, text: 'My partner should share my political views.', hi: 'You both want a partner who shares your politics.', lo: 'For neither of you do politics need to match.' },
  { key: 'values_3', dim: 'values', core: false, text: 'Family is at the centre of my life.' },
  { key: 'values_4', dim: 'values', core: false, text: 'Some things in life should be done the proper way.' },
  { key: 'values_5', dim: 'values', core: false, text: 'Living sustainably is important to me.' },

  // Energy & lifestyle (high = outgoing, active)
  { key: 'energy_1', dim: 'energy', core: true, text: 'My ideal weekend is outside and around people.', hi: 'Your ideal weekend is outside and around people.', lo: 'You both love a quiet weekend.' },
  { key: 'energy_2', dim: 'energy', core: true, text: 'I’m a morning person.', hi: 'Two morning people.', lo: 'Two night owls.' },
  { key: 'energy_3', dim: 'energy', core: false, text: 'I go out on most weekends.' },
  { key: 'energy_4', dim: 'energy', core: false, text: 'Sport is a big part of my week.' },
  { key: 'energy_5', dim: 'energy', core: false, text: 'I recharge by being with people, not alone.' },

  // Closeness & space (high = closeness)
  { key: 'closeness_1', dim: 'closeness', core: true, reverse: true, text: 'I need a lot of time to myself in a relationship.', hi: 'You both need plenty of time to yourselves.', lo: 'You both like being close.' },
  { key: 'closeness_2', dim: 'closeness', core: true, text: 'I want to hear from my partner every day.', hi: 'You both like hearing from each other every day.', lo: 'Neither of you needs to text all day.' },
  { key: 'closeness_3', dim: 'closeness', core: false, text: 'I like doing most things together as a couple.' },
  { key: 'closeness_4', dim: 'closeness', core: false, text: 'Getting a quick reply matters to me.' },
  { key: 'closeness_5', dim: 'closeness', core: false, reverse: true, text: 'I’d rather keep separate friend groups than share them all.' },

  // Conflict & communication (high = direct)
  { key: 'conflict_1', dim: 'conflict', core: true, text: 'I bring up problems right away.', hi: 'You both bring things up right away.', lo: 'You both take your time before raising things.' },
  { key: 'conflict_2', dim: 'conflict', core: true, reverse: true, text: 'After an argument I need some distance first.', hi: 'You both need a little distance after an argument.', lo: 'You both like to sort things out on the spot.' },
  { key: 'conflict_3', dim: 'conflict', core: false, text: 'I say what I think, even when it’s uncomfortable.' },
  { key: 'conflict_4', dim: 'conflict', core: false, text: 'I’d rather talk things through than let them slide.' },
  { key: 'conflict_5', dim: 'conflict', core: false, text: 'Honest feedback from a partner is a gift, even when it stings.' },

  // Curiosity & depth (high = curious, deep)
  { key: 'curiosity_1', dim: 'curiosity', core: true, text: 'I love talking for hours about abstract ideas.', hi: 'You both love long talks about big ideas.', lo: 'You both prefer the concrete over the abstract.' },
  { key: 'curiosity_2', dim: 'curiosity', core: true, text: 'I’m always trying new things.', hi: 'You’re both always trying new things.', lo: 'You both know what you like.' },
  { key: 'curiosity_3', dim: 'curiosity', core: false, text: 'I’d pick a deep conversation over small talk any day.' },
  { key: 'curiosity_4', dim: 'curiosity', core: false, text: 'I read, listen to or watch things just to learn something new.' },
  { key: 'curiosity_5', dim: 'curiosity', core: false, text: 'I’d love to live abroad at some point.' },

  // Humour & spontaneity (high = spontaneous, playful)
  { key: 'spontaneity_1', dim: 'spontaneity', core: true, reverse: true, text: 'I prefer to plan my dates in detail.', hi: 'You both like a well-planned date.', lo: 'You both keep dates spontaneous.' },
  { key: 'spontaneity_2', dim: 'spontaneity', core: true, text: 'Sarcasm is my love language.', hi: 'Sarcasm is a shared love language.', lo: 'Neither of you is big on sarcasm.' },
  { key: 'spontaneity_3', dim: 'spontaneity', core: false, text: 'Some of my best nights were completely unplanned.' },
  { key: 'spontaneity_4', dim: 'spontaneity', core: false, text: 'I don’t take myself too seriously.' },
  { key: 'spontaneity_5', dim: 'spontaneity', core: false, text: 'I’m up for a last-minute trip.' },
];

export const CORE_STATEMENTS = STATEMENTS.filter((s) => s.core);
export const EXTRA_STATEMENTS = STATEMENTS.filter((s) => !s.core);
export const impKey = (d: DimensionKey) => `imp_${d}`;

type Answers = Record<string, unknown>;
const filled = (v: unknown) => (Array.isArray(v) ? v.length > 0 : typeof v === 'string' && v !== '');

/** Has this person completed the required essentials of the current questionnaire? */
export function hasEssentials(a: Answers | null | undefined) {
  if (!a) return false;
  return ESSENTIALS.every((q) => !q.required || filled(a[q.key])) && CORE_STATEMENTS.every((s) => filled(a[s.key]));
}

/** How many of the optional statements are answered. */
export const extraAnswered = (a: Answers | null | undefined) => EXTRA_STATEMENTS.filter((s) => filled(a?.[s.key])).length;
