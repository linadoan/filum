/**
 * Filum weekly matching.
 *
 * Built on what research says works:
 *  1. Hard, mutual filters first (dealbreakers weigh more than "dealmakers").
 *  2. A transparent compatibility score from the questionnaire – no black box.
 *  3. Pairing across the whole pool at once: everyone gets at most one match, nobody is favoured, no repeats.
 *  4. Concrete reasons ("you both ranked humour first") – perceived similarity drives attraction.
 */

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
const SMOKE = ['Never', 'Socially', 'Yes'];
const DRINK = ['Never', 'Sometimes', 'Often'];
const OUT = ['Rarely', 'Sometimes', 'Every weekend'];
const ENERGY = ['Introvert', 'Somewhere in between', 'Extrovert'];
const IMPORTANCE: Record<string, number> = { 'Doesn’t matter': 0, 'A little': 1, 'A lot': 2 };
const ord = (scale: string[], v?: string) => (v ? scale.indexOf(v) : -1);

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
    if (item === 'Drinks often' && str(ya.drinking) === 'Often') return true;
    if (item === 'Different relationship goals' && x.looking_for !== y.looking_for) return true;
    if (item === 'Doesn’t want kids' && str(ya.kids) === 'Don’t want kids') return true;
    if (item === 'Definitely wants kids' && str(ya.kids) === 'Want kids') return true;
    if (item === 'Very different going-out habits') {
      const dx = ord(OUT, str(x.long_answers?.going_out)), dy = ord(OUT, str(ya.going_out));
      if (dx >= 0 && dy >= 0 && Math.abs(dx - dy) === 2) return true;
    }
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
type Part = { weight: number; value: number | null }; // value 0..1, null = unknown

/** Ranked top-3 values: shared values count more the higher both ranked them. */
function rankedOverlap(a: string[], b: string[]) {
  if (!a.length || !b.length) return null;
  let s = 0;
  a.forEach((v, i) => {
    const j = b.indexOf(v);
    if (j >= 0) s += (3 - i) + (3 - j);
  });
  return Math.min(1, s / 10); // two strong shared values ≈ full score
}

/** Full rankings: 1 = identical order, 0 = reversed. */
function rankSimilarity(a: string[], b: string[]) {
  if (!a.length || a.length !== b.length) return null;
  const n = a.length;
  let d = 0;
  a.forEach((v, i) => { d += Math.abs(i - b.indexOf(v)); });
  const max = Math.floor((n * n) / 2);
  return 1 - d / max;
}

function jaccard(a: string[], b: string[]) {
  if (!a.length || !b.length) return null;
  const inter = a.filter((v) => b.includes(v)).length;
  return inter / new Set([...a, ...b]).size;
}

/** Lifestyle closeness on a 3-step scale, weighted by how much each person said it matters. */
function lifestyle(scale: string[], va?: string, vb?: string, impA?: string, impB?: string) {
  const a = ord(scale, va), b = ord(scale, vb);
  if (a < 0 || b < 0) return { value: null, weight: 1 };
  const closeness = 1 - Math.abs(a - b) / 2;
  const imp = Math.max(IMPORTANCE[impA || ''] ?? 1, IMPORTANCE[impB || ''] ?? 1);
  return { value: closeness, weight: 1 + imp * 2 }; // matters a lot → counts 5×
}

export function score(x: MatchProfile, y: MatchProfile): number {
  const A = x.long_answers || {}, B = y.long_answers || {};
  const smoke = lifestyle(SMOKE, str(A.smoking), str(B.smoking), str(A.match_smoking), str(B.match_smoking));
  const drink = lifestyle(DRINK, str(A.drinking), str(B.drinking), str(A.match_drinking), str(B.match_drinking));
  const out = lifestyle(OUT, str(A.going_out), str(B.going_out));
  const ea = ord(ENERGY, str(A.energy)), eb = ord(ENERGY, str(B.energy));
  const firstChoice = (k: string) => {
    const a = arr(A[k]), b = arr(B[k]);
    if (!a.length || !b.length) return null;
    return a[0] === b[0] ? 1 : a.slice(0, 2).some((v) => b.slice(0, 2).includes(v)) ? 0.5 : 0;
  };
  const kids = (() => {
    const a = str(A.kids), b = str(B.kids);
    if (!a || !b) return null;
    if (a === b) return 1;
    return a === 'Not sure yet' || b === 'Not sure yet' ? 0.6 : 0;
  })();

  const parts: Part[] = [
    { weight: 25, value: rankedOverlap(arr(A.values), arr(B.values)) },
    { weight: 15, value: rankSimilarity(arr(A.cared_for), arr(B.cared_for)) },
    { weight: 15, value: jaccard(arr(A.interests), arr(B.interests)) === null ? null : Math.min(1, (jaccard(arr(A.interests), arr(B.interests)) as number) * 2.5) },
    { weight: 8, value: jaccard(arr(A.humour), arr(B.humour)) },
    { weight: 6, value: firstChoice('weekend') },
    { weight: 4, value: firstChoice('first_date') },
    { weight: 5, value: ea < 0 || eb < 0 ? null : 1 - Math.abs(ea - eb) / 2 },
    { weight: 6, value: kids },
    { weight: 3 * smoke.weight, value: smoke.value },
    { weight: 2 * drink.weight, value: drink.value },
    { weight: 3, value: out.value },
    { weight: 6, value: x.looking_for === y.looking_for ? 1 : 0.6 },
  ];
  // Unknown answers count as neutral (0.5), so people without the long questionnaire still get fair matches.
  let total = 0, w = 0;
  for (const p of parts) { total += p.weight * (p.value ?? 0.5); w += p.weight; }
  return Math.round((total / w) * 100);
}

// ---------- 4. reasons & conversation starter ----------
const ORD = ['first', 'second', 'third'];

export function explain(x: MatchProfile, y: MatchProfile): { reasons: string[]; starter: string } {
  const A = x.long_answers || {}, B = y.long_answers || {};
  const reasons: string[] = [];

  const va = arr(A.values), vb = arr(B.values);
  const sharedValues = va.filter((v) => vb.includes(v));
  if (sharedValues.length) {
    const v = sharedValues[0], ia = va.indexOf(v), ib = vb.indexOf(v);
    reasons.push(ia === ib ? `You both put ${v.toLowerCase()} ${ORD[ia]} when it comes to what matters most.` : `${v} is in both of your top 3 values.`);
  }
  const ca = arr(A.cared_for), cb = arr(B.cared_for);
  if (ca[0] && ca[0] === cb[0]) reasons.push(`You both feel most cared for through ${ca[0].toLowerCase()}.`);
  const si = arr(A.interests).filter((v) => arr(B.interests).includes(v));
  if (si.length >= 2) reasons.push(`You’re both into ${si[0].toLowerCase()} and ${si[1].toLowerCase()}.`);
  else if (si.length === 1) reasons.push(`You’re both into ${si[0].toLowerCase()}.`);
  const sh = arr(A.humour).filter((v) => arr(B.humour).includes(v));
  if (sh.length) reasons.push(`Same kind of humour: ${sh[0].toLowerCase()}.`);
  const wa = arr(A.weekend), wb = arr(B.weekend);
  if (wa[0] && wa[0] === wb[0]) reasons.push(`Your ideal weekend looks the same: ${wa[0].toLowerCase()}.`);
  if (str(A.energy) && str(A.energy) === str(B.energy) && str(A.energy) !== 'Somewhere in between') reasons.push(`Two ${str(A.energy)!.toLowerCase()}s – you’ll get each other’s social battery.`);
  const la = x.languages || [], lb = y.languages || [];
  if (la.length === 1 && lb.length === 1 && la[0] === lb[0]) reasons.push(`You both prefer to date in ${la[0] === 'de' ? 'German' : 'English'}.`);
  if (!reasons.length) reasons.push(x.looking_for === y.looking_for ? 'You’re looking for the same thing right now.' : 'You both said you’re open to seeing where it goes.');

  const fa = arr(A.first_date), fb = arr(B.first_date);
  const date = fa[0] && fa[0] === fb[0] ? fa[0] : undefined;
  const starter = si.length
    ? `Ask about their favourite ${si[0].toLowerCase().split(' & ')[0]} moment this year.`
    : sharedValues.length
      ? `Ask what ${sharedValues[0].toLowerCase()} means to them.`
      : 'Ask about the best thing that happened to them this week.';
  return { reasons: reasons.slice(0, 3), starter: date ? `${starter} You both picked “${date.toLowerCase()}” as the ideal first date.` : starter };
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
