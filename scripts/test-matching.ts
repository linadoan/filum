// Quick sanity test for lib/matching.ts with synthetic profiles: `npx tsx scripts/test-matching.ts`
import assert from 'node:assert/strict';
import { compatible, dimensionFit, explain, runMatching, score, pairKey, type Answers, type MatchProfile } from '../lib/matching';
import { DIMENSIONS, STATEMENTS, TAGS, hasEssentials, impKey } from '../lib/questions';

let seed = 42;
const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2 ** 31) / 2 ** 31);
const pick = <T,>(xs: T[], n: number) => [...xs].sort(() => rnd() - 0.5).slice(0, n);
const likert = () => String(1 + Math.floor(rnd() * 5));

function answers(deep: boolean, extra: Answers = {}): Answers {
  const a: Answers = {
    tags: pick(TAGS, 3 + Math.floor(rnd() * 5)), age_range: ['18', '35'],
    smoking: ['Never', 'Socially', 'Yes'][Math.floor(rnd() * 3)], kids: 'Not sure yet',
  };
  for (const s of STATEMENTS) if (s.core || deep) a[s.key] = likert();
  if (deep) for (const d of DIMENSIONS) a[impKey(d.key)] = String(1 + Math.floor(rnd() * 3));
  return { ...a, ...extra };
}

function person(i: number, gender: string, into: string[], extra: Answers = {}): MatchProfile {
  return {
    id: `p${i}`, first_name: `P${i}`, age: 20 + Math.floor(rnd() * 8), gender, interested_in: into,
    looking_for: (['relationship', 'open', 'casual'] as const)[Math.floor(rnd() * 3)],
    long_answers: i % 5 === 0 ? null : answers(i % 2 === 0, extra),
  };
}

// --- questionnaire completeness ---
assert.ok(hasEssentials(answers(false)), 'essentials complete');
const missing = answers(false); delete missing.life_1;
assert.equal(hasEssentials(missing), false, 'missing core statement detected');

// --- hard filters ---
const w = person(1, 'woman', ['man'], { dealbreakers: ['Smoking'] });
const m = person(2, 'man', ['woman'], { smoking: 'Yes' });
w.looking_for = m.looking_for = 'relationship';
assert.equal(compatible(w, m), false, 'smoking dealbreaker must block');
m.long_answers!.smoking = 'Never';
assert.equal(compatible(w, m), true, 'non-smoker passes');
assert.equal(compatible(w, person(3, 'man', ['man'])), false, 'orientation must be mutual');
const c = person(4, 'man', ['woman']); c.looking_for = 'casual';
assert.equal(compatible(w, c), false, 'relationship vs casual blocked');
w.long_answers!.age_range = ['25', '28']; m.age = 22;
assert.equal(compatible(w, m), false, 'age range respected');

// --- dimension fit: Manhattan distance ---
const all = (v: string): Answers => Object.fromEntries(STATEMENTS.map((s) => [s.key, v]));
assert.equal(dimensionFit(all('3'), all('3')), 1, 'identical = 1');
// '5' everywhere vs '1' everywhere: normal items far apart, reverse-keyed items flip, so every dimension mean differs.
assert.ok(dimensionFit(all('5'), all('1'))! < 0.5, 'opposites score low');
// Importance shifts the weight: a big gap on an unimportant dimension hurts less.
const A = all('3'), B = { ...all('3'), life_1: '5', life_3: '5', life_4: '5', life_5: '5' };
const lowImp = dimensionFit({ ...A, [impKey('life')]: '1' }, { ...B, [impKey('life')]: '1' })!;
const highImp = dimensionFit({ ...A, [impKey('life')]: '3' }, { ...B, [impKey('life')]: '3' })!;
assert.ok(lowImp > highImp, `importance weighting (${lowImp.toFixed(3)} > ${highImp.toFixed(3)})`);

// --- score: twins beat strangers ---
const twinA = person(10, 'woman', ['man']); twinA.long_answers = answers(true);
const twinB = { ...person(11, 'man', ['woman']), long_answers: { ...twinA.long_answers } };
assert.equal(score(twinA, twinB), 100, 'identical answers incl. tags = 100');
assert.ok(explain(twinA, twinB).reasons.length > 0, 'twins get reasons');

// --- pool run ---
const pool: MatchProfile[] = [];
for (let i = 0; i < 60; i++) pool.push(person(100 + i, i % 2 ? 'woman' : 'man', i % 2 ? ['man'] : ['woman']));
for (let i = 0; i < 6; i++) pool.push(person(200 + i, 'woman', ['woman']));
const res = runMatching(pool);
const seen = new Set<string>();
for (const p of res.pairs) {
  assert.ok(!seen.has(p.a) && !seen.has(p.b), 'nobody matched twice');
  seen.add(p.a); seen.add(p.b);
  const X = pool.find((x) => x.id === p.a)!, Y = pool.find((x) => x.id === p.b)!;
  assert.ok(compatible(X, Y), 'every pair passes hard filters');
  assert.ok(p.reasons.length > 0);
}
const prev = new Set(res.pairs.map((p) => pairKey(p.a, p.b)));
const res2 = runMatching(pool, prev);
for (const p of res2.pairs) assert.ok(!prev.has(pairKey(p.a, p.b)), 'no repeat pairs');

console.log(`OK – ${res.pairs.length} pairs, ${res.unmatched.length} unmatched of ${pool.length}, avg score ${Math.round(res.pairs.reduce((s, p) => s + p.score, 0) / res.pairs.length)}`);
console.log('Example:', res.pairs[0]);
console.log(`Week 2 (no repeats): ${res2.pairs.length} pairs`);
