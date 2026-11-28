/** Optional "better matches" questionnaire – choice based. Shared by the form and the server action. */
export type Question = {
  key: string;
  label: string;
  hint?: string;
  type: 'single' | 'multi' | 'rank' | 'range' | 'text';
  options?: string[];
  max?: number; // for multi
  ranked?: boolean; // multi: the order you tap = your ranking
};

const AGES = Array.from({ length: 18 }, (_, i) => String(18 + i)); // 18–35

export const LONG_QUESTIONS: Question[] = [
  {
    key: 'values', label: 'What matters most to you?', hint: 'Tap your top 3 in order – first tap = most important', type: 'multi', max: 3, ranked: true,
    options: ['Honesty', 'Humour', 'Kindness', 'Ambition', 'Family', 'Adventure', 'Creativity', 'Loyalty', 'Independence', 'Curiosity', 'Sustainability', 'Faith'],
  },
  {
    key: 'interests', label: 'What are you into?', hint: 'Pick up to 5', type: 'multi', max: 5,
    options: ['Sports & fitness', 'Hiking & outdoors', 'Music & concerts', 'Art & museums', 'Film & series', 'Reading', 'Cooking & food', 'Travel', 'Gaming', 'Going out & clubbing', 'Fashion', 'Tech', 'Politics & society', 'Volunteering', 'Photography', 'Dancing'],
  },
  {
    key: 'weekend', label: 'Your ideal weekend', hint: 'Put them in order – 1 = most you', type: 'rank',
    options: ['Out late with friends', 'Nature & sport', 'Cosy at home', 'Cafés, city & culture', 'A spontaneous trip'],
  },
  { key: 'energy', label: 'Your social battery', type: 'single', options: ['Introvert', 'Somewhere in between', 'Extrovert'] },
  {
    key: 'humour', label: 'Your humour', hint: 'Pick up to 2', type: 'multi', max: 2,
    options: ['Dry & sarcastic', 'Silly & goofy', 'Dark', 'Witty wordplay', 'Wholesome'],
  },
  {
    key: 'cared_for', label: 'What makes you feel cared for?', hint: 'Put them in order – 1 = matters most', type: 'rank',
    options: ['Quality time', 'Kind words', 'Thoughtful little gestures', 'Physical closeness', 'Someone helping out'],
  },
  {
    key: 'first_date', label: 'Your ideal first date', hint: 'Put them in order – 1 = favourite', type: 'rank',
    options: ['Coffee & a walk', 'Drinks at a bar', 'Dinner', 'Museum or exhibition', 'Something active', 'Picnic at the Isar'],
  },
  { key: 'smoking', label: 'Smoking', type: 'single', options: ['Never', 'Socially', 'Yes'] },
  { key: 'match_smoking', label: 'Does it matter to you if your match smokes differently?', type: 'single', options: ['Doesn’t matter', 'A little', 'A lot'] },
  { key: 'drinking', label: 'Drinking', type: 'single', options: ['Never', 'Sometimes', 'Often'] },
  { key: 'match_drinking', label: 'Does it matter to you if your match drinks differently?', type: 'single', options: ['Doesn’t matter', 'A little', 'A lot'] },
  { key: 'going_out', label: 'How often do you go out?', type: 'single', options: ['Rarely', 'Sometimes', 'Every weekend'] },
  { key: 'kids', label: 'Kids one day?', type: 'single', options: ['Want kids', 'Don’t want kids', 'Not sure yet'] },
  { key: 'age_range', label: 'Age range you’d like to meet', type: 'range', options: AGES },
  {
    key: 'dealbreakers', label: 'Dealbreakers', hint: 'Pick any – we’ll never match you with someone who has these', type: 'multi', max: 6,
    options: ['Smoking', 'Drinks often', 'Different relationship goals', 'Doesn’t want kids', 'Definitely wants kids', 'Very different going-out habits'],
  },
  { key: 'note', label: 'Anything else we should know?', hint: 'Optional, one or two sentences', type: 'text' },
];
