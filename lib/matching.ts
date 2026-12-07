/**
 * Filum weekly matching.
 *
 * Built on what research says works:
 *  1. Hard, mutual filters first (dealbreakers weigh more than "dealmakers").
 *  2. A transparent compatibility score from the questionnaire – no black box:
 *     85 % weighted Manhattan distance over 7 dimensions + 15 % shared interest tags (Jaccard).
 *  3. Pairing across the whole pool at once: everyone gets at most one match, nobody is favoured, no repeats.
 *  4. Concrete reasons ("you both love long talks about big ideas") – perceived similarity drives attraction.
 */

import { DIMENSIONS, STATEMENTS, impKey, type DimensionKey } from './questions';

export type Answers = Record<string, string | string[] | undefined>;

export type MatchProfile = {
  id: string;
  first_name: string;
  age: number;
  gender: 'woman' | 'man' | 'non-binary' | string;
  interested_in: string[];
  looking_for: 'relationship' | 'open' | 'casual' | string;
  long_answers: Answers | null;
  languages?: string[] | null; // 'en' | 'de'; null = not answered
};

export type Pair = { a: string; b: string; score: number; reasons: string[]; starter: string };
export type MatchResult = { pairs: Pair[]; unmatched: string[]; candidateEdges: number };

// ---------- helpers ----------
const arr = (v: unknown): string[] => (Array.isArray(v) ? (v as string[]) : []);
const str = (v: unknown): string | undefined => (typeof v === 'string' ? v : undefined);

export const pairKey = (a: string, b: string) => (a < b ? `${a}:${b}` : `${b}:${a}`);

// ---------- 1. hard filters (both directions) ----------
function wantsToDate(x: MatchProfile, y: MatchProfile) {
  return x.interested_in.includes(y.gender);
}

function inAgeRange(x: MatchProfile, y: MatchProfile) {
  const r = arr(x.long_answers?.age_range).map(Number);
  if (r.length !== 2) return Math.abs(x.age - y.age) <= 6; // sensible default without a stated range
  return y.age >= r[0] && y.age <= r[1];
}

function goalsCompatible(x: MatchProfile, y: MatchProfile) {
  if (x.looking_for === 'open' || y.looking_for === 'open') return true;
  return x.looking_for === y.looking_for;
}

/** Does y trigger one of x's dealbreakers? Unknown answers never trigger a dealbreaker. */
function hitsDealbreaker(x: MatchProfile, y: MatchProfile) {
  const d = arr(x.long_answers?.dealbreakers);
  const ya = y.long_answers || {};
  for (const item of d) {
    if (item === 'Smoking' && ['Socially', 'Yes'].includes(str(ya.smoking) || '')) return true;
    if (item === 'Different relationship goals' && x.looking_for !== y.looking_for) return true;
    if (item === 'Doesn’t want kids' && str(ya.kids) === 'Don’t want kids') return true;
    if (item === 'Definitely wants kids' && str(ya.kids) === 'Want kids') return true;
  }
  return false;
}

/** At least one shared language. Someone who hasn't answered yet is treated as open to both. */
function shareLanguage(x: MatchProfile, y: MatchProfile) {
  const a = x.languages || [], b = y.languages || [];
  if (!a.length || !b.length) return true;
  return a.some((l) => b.includes(l));
}

export function compatible(x: MatchProfile, y: MatchProfile) {
  return (
    x.id !== y.id &&
    shareLanguage(x, y) &&
    wantsToDate(x, y) && wantsToDate(y, x) &&
    inAgeRange(x, y) && inAgeRange(y, x) &&
    goalsCompatible(x, y) &&
    !hitsDealbreaker(x, y) && !hitsDealbreaker(y, x)
  );
}

// ---------- 2. score (0–100) ----------
/** Answer to a statement as 1–5, or null. */
function likert(a: Answers, key: string) {
  const n = Number(a[key]);
  return Number.isInteger(n) && n >= 1 && n <= 5 ? n : null;
}

/** Position on a dimension: mean of its answered statements (reverse-keyed ones flipped), 1–5 or null. */
export function dimensionScore(a: Answers, dim: DimensionKey) {
  const vals: number[] = [];
  for (const s of STATEMENTS) {
    if (s.dim !== dim) continue;
    const v = likert(a, s.key);
    if (v !== null) vals.push(s.reverse ? 6 - v : v);
  }
  return vals.length ? vals.reduce((p, q) => p + q, 0) / vals.length : null;
}

/** How much a dimension matters to someone: 0.5 / 1 / 2. Unanswered = 1. */
function importance(a: Answers, dim: DimensionKey) {
  return ({ '1': 0.5, '2': 1, '3': 2 } as Record<string, number>)[str(a[impKey(dim)]) || ''] ?? 1;
}

/** 1 − weighted Manhattan distance across the 7 dimensions, normalised to 0–1. Null if no shared dimension. */
export function dimensionFit(A: Answers, B: Answers) {
  let dist = 0, w = 0;
  for (const { key } of DIMENSIONS) {
    const a = dimensionScore(A, key), b = dimensionScore(B, key);
    if (a === null || b === null) continue;
    const weight = (importance(A, key) + importance(B, key)) / 2;
    dist += weight * (Math.abs(a - b) / 4);
    w += weight;
  }
  return w ? 1 - dist / w : null;
}

export function jaccard(a: string[], b: string[]) {
  if (!a.length || !b.length) return null;
  const inter = a.filter((v) => b.includes(v)).length;
  return inter / new Set([...a, ...b]).size;
}

/** Overall fit = 85 % dimensions + 15 % shared interest tags. Unknown parts count as neutral (0.5). */
export function score(x: MatchProfile, y: MatchProfile): number {
  const A = x.long_answers || {}, B = y.long_answers || {};
  const dims = dimensionFit(A, B) ?? 0.5;
  const tags = jaccard(arr(A.tags), arr(B.tags)) ?? 0.5;
  return Math.round((0.85 * dims + 0.15 * tags) * 100);
}

// ---------- 4. reasons & conversation starter ----------
export function explain(x: MatchProfile, y: MatchProfile): { reasons: string[]; starter: string } {
  const A = x.long_answers || {}, B = y.long_answers || {};
  const reasons: string[] = [];

  const shared = arr(A.tags).filter((v) => arr(B.tags).includes(v));
  if (shared.length >= 2) reasons.push(`You’re both into ${shared[0].toLowerCase()} and ${shared[1].toLowerCase()}.`);
  else if (shared.length === 1) reasons.push(`You’re both into ${shared[0].toLowerCase()}.`);

  // Statements you answered the same way – strongest agreement first.
  const agree: { text: string; strength: number }[] = [];
  for (const s of STATEMENTS) {
    const a = likert(A, s.key), b = likert(B, s.key);
    if (a === null || b === null) continue;
    if (s.hi && a >= 4 && b >= 4) agree.push({ text: s.hi, strength: a + b });
    else if (s.lo && a <= 2 && b <= 2) agree.push({ text: s.lo, strength: 12 - a - b });
  }
  agree.sort((p, q) => q.strength - p.strength).forEach((r) => reasons.push(r.text));

  const la = x.languages || [], lb = y.languages || [];
  if (la.length === 1 && lb.length === 1 && la[0] === lb[0]) reasons.push(`You both prefer to date in ${la[0] === 'de' ? 'German' : 'English'}.`);
  if (!reasons.length) reasons.push(x.looking_for === y.looking_for ? 'You’re looking for the same thing right now.' : 'You both said you’re open to seeing where it goes.');

  const starter = shared.length
    ? `Ask about their favourite ${shared[0].toLowerCase()} moment this year.`
    : 'Ask about the best thing that happened to them this week.';
  return { reasons: reasons.slice(0, 3), starter };
}

// ---------- 3. pairing across the whole pool ----------
/**
 * Maximise total compatibility with at most one match per person.
 * Greedy on the best edges, then local 2-swap improvement. Pairs that met before are excluded.
 */
export function runMatching(profiles: MatchProfile[], previousPairs: Set<string> = new Set(), minScore = 40): MatchResult {
  const edges: { a: number; b: number; s: number }[] = [];
  for (let i = 0; i < profiles.length; i++) {
    for (let j = i + 1; j < profiles.length; j++) {
      const x = profiles[i], y = profiles[j];
      if (previousPairs.has(pairKey(x.id, y.id))) continue;
      if (!compatible(x, y)) continue;
      const s = score(x, y);
      if (s >= minScore) edges.push({ a: i, b: j, s });
    }
  }
  const w = new Map<string, number>();
  edges.forEach((e) => w.set(`${e.a}:${e.b}`, e.s));
  const weight = (i: number, j: number) => w.get(i < j ? `${i}:${j}` : `${j}:${i}`);

  // Greedy: prefer people with fewer options first among equal scores, so scarce people still get matched.
  const degree = new Array(profiles.length).fill(0);
  edges.forEach((e) => { degree[e.a]++; degree[e.b]++; });
  edges.sort((p, q) => q.s - p.s || (Math.min(degree[p.a], degree[p.b]) - Math.min(degree[q.a], degree[q.b])));
  const mate = new Array<number>(profiles.length).fill(-1);
  for (const e of edges) if (mate[e.a] < 0 && mate[e.b] < 0) { mate[e.a] = e.b; mate[e.b] = e.a; }

  // Local improvement: try re-pairing two couples (a-b, c-d) as (a-c, b-d) or (a-d, b-c).
  let improved = true, rounds = 0;
  while (improved && rounds++ < 20) {
    improved = false;
    const couples: [number, number][] = [];
    mate.forEach((m, i) => { if (m > i) couples.push([i, m]); });
    for (let p = 0; p < couples.length; p++) {
      for (let q = p + 1; q < couples.length; q++) {
        const [a, b] = couples[p], [c, d] = couples[q];
        const cur = weight(a, b)! + weight(c, d)!;
        const o1 = (weight(a, c) ?? -1e9) + (weight(b, d) ?? -1e9);
        const o2 = (weight(a, d) ?? -1e9) + (weight(b, c) ?? -1e9);
        if (o1 > cur && o1 >= o2) { mate[a] = c; mate[c] = a; mate[b] = d; mate[d] = b; improved = true; }
        else if (o2 > cur) { mate[a] = d; mate[d] = a; mate[b] = c; mate[c] = b; improved = true; }
        if (improved) break;
      }
      if (improved) break;
    }
    // Also try to match leftover singles with each other.
    for (const e of edges) if (mate[e.a] < 0 && mate[e.b] < 0) { mate[e.a] = e.b; mate[e.b] = e.a; improved = true; }
  }

  const pairs: Pair[] = [];
  const unmatched: string[] = [];
  mate.forEach((m, i) => {
    if (m < 0) unmatched.push(profiles[i].id);
    else if (m > i) {
      const { reasons, starter } = explain(profiles[i], profiles[m]);
      pairs.push({ a: profiles[i].id, b: profiles[m].id, score: weight(i, m)!, reasons, starter });
    }
  });
  pairs.sort((p, q) => q.score - p.score);
  return { pairs, unmatched, candidateEdges: edges.length };
}
