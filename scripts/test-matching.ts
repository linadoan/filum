// Quick sanity test for lib/matching.ts with synthetic profiles: `npx tsx scripts/test-matching.ts`
import assert from 'node:assert/strict';
import { compatible, runMatching, score, pairKey, type MatchProfile } from '../lib/matching';

const VALUES = ['Honesty', 'Humour', 'Kindness', 'Ambition', 'Family', 'Adventure', 'Creativity', 'Loyalty'];
const INTERESTS = ['Sports & fitness', 'Hiking & outdoors', 'Music & concerts', 'Art & museums', 'Film & series', 'Reading', 'Cooking & food', 'Travel'];
const CARED = ['Quality time', 'Kind words', 'Thoughtful little gestures', 'Physical closeness', 'Someone helping out'];
let seed = 42;
const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2 ** 31) / 2 ** 31);
const pick = <T,>(xs: T[], n: number) => [...xs].sort(() => rnd() - 0.5).slice(0, n);

function person(i: number, gender: string, into: string[], extra: Record<string, unknown> = {}): MatchProfile {
  return {
    id: `p${i}`, first_name: `P${i}`, age: 20 + Math.floor(rnd() * 8), gender, interested_in: into,
    looking_for: (['relationship', 'open', 'casual'] as const)[Math.floor(rnd() * 3)],
    long_answers: i % 4 === 0 ? null : {
      values: pick(VALUES, 3), interests: pick(INTERESTS, 4), cared_for: pick(CARED, 5),
      smoking: ['Never', 'Socially', 'Yes'][Math.floor(rnd() * 3)], drinking: 'Sometimes', energy: 'Introvert', ...extra,
    },
  };
}

// --- hard filters ---
const w = person(1, 'woman', ['man'], { dealbreakers: ['Smoking'] });
const m = person(2, 'man', ['woman'], { smoking: 'Yes' });
w.looking_for = m.looking_for = 'relationship';
assert.equal(compatible(w, m), false, 'smoking dealbreaker must block');
m.long_answers!.smoking = 'Never';
assert.equal(compatible(w, m), true, 'non-smoker passes');
const m2 = person(3, 'man', ['man']);
assert.equal(compatible(w, m2), false, 'orientation must be mutual');
const c = person(4, 'man', ['woman']); c.looking_for = 'casual';
assert.equal(compatible(w, c), false, 'relationship vs casual blocked');
w.long_answers!.age_range = ['25', '28']; m.age = 22;
assert.equal(compatible(w, m), false, 'age range respected');
w.long_answers!.age_range = ['20', '30'];

// --- score: identical answers beat random ---
const twinA = person(10, 'woman', ['man']); const twinB = { ...person(11, 'man', ['woman']), long_answers: { ...twinA.long_answers } };
twinB.looking_for = twinA.looking_for;
assert.ok(score(twinA, twinB) > 85, `twins score high (${score(twinA, twinB)})`);

// --- pool run ---
const pool: MatchProfile[] = [];
for (let i = 0; i < 60; i++) pool.push(person(100 + i, i % 2 ? 'woman' : 'man', i % 2 ? ['man'] : ['woman']));
for (let i = 0; i < 6; i++) pool.push(person(200 + i, 'woman', ['woman']));
const res = runMatching(pool);
const seen = new Set<string>();
for (const p of res.pairs) {
  assert.ok(!seen.has(p.a) && !seen.has(p.b), 'nobody matched twice');
  seen.add(p.a); seen.add(p.b);
  const A = pool.find((x) => x.id === p.a)!, B = pool.find((x) => x.id === p.b)!;
  assert.ok(compatible(A, B), 'every pair passes hard filters');
  assert.ok(p.reasons.length > 0);
}
// --- no repeats ---
const prev = new Set(res.pairs.map((p) => pairKey(p.a, p.b)));
const res2 = runMatching(pool, prev);
for (const p of res2.pairs) assert.ok(!prev.has(pairKey(p.a, p.b)), 'no repeat pairs');

console.log(`OK – ${res.pairs.length} pairs, ${res.unmatched.length} unmatched of ${pool.length}, avg score ${Math.round(res.pairs.reduce((s, p) => s + p.score, 0) / res.pairs.length)}`);
console.log('Example:', res.pairs[0]);
console.log(`Week 2 (no repeats): ${res2.pairs.length} pairs`);
