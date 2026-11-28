'use server';
import 'server-only';
import { revalidatePath } from 'next/cache';
import { supabaseAdmin, supabaseServer } from '@/lib/supabase/server';
import { pairKey, runMatching, type MatchProfile, type MatchResult } from '@/lib/matching';

export async function assertAdmin() {
  const { data: { user } } = await (await supabaseServer()).auth.getUser();
  const admins = (process.env.ADMIN_EMAILS || '').split(',').map((e) => e.trim().toLowerCase()).filter(Boolean);
  if (!user?.email || !admins.includes(user.email.toLowerCase())) throw new Error('Not allowed');
}

/** Next Thursday (or today if Thursday), as YYYY-MM-DD in Europe/Berlin. */
export async function dropWeek(): Promise<string> {
  const now = new Date(new Date().toLocaleString('en-US', { timeZone: 'Europe/Berlin' }));
  now.setDate(now.getDate() + ((4 - now.getDay() + 7) % 7));
  return now.toLocaleDateString('sv-SE');
}

export async function computeMatches(): Promise<{ result: MatchResult; names: Record<string, string>; week: string; alreadySaved: number }> {
  await assertAdmin();
  const db = supabaseAdmin();
  const week = await dropWeek();
  const [{ data: profiles, error }, { data: past }] = await Promise.all([
    db.from('profiles').select('id, first_name, age, gender, interested_in, looking_for, long_answers'),
    db.from('matches').select('user_a, user_b, week'),
  ]);
  if (error) throw new Error(error.message);
  const previous = new Set((past || []).map((m) => pairKey(m.user_a, m.user_b)));
  const alreadySaved = (past || []).filter((m) => m.week === week).length;
  const result = runMatching((profiles || []) as MatchProfile[], previous);
  const names = Object.fromEntries((profiles || []).map((p) => [p.id, `${p.first_name}, ${p.age}`]));
  return { result, names, week, alreadySaved };
}

export async function saveDrop(): Promise<void> {
  const { result, week, alreadySaved } = await computeMatches();
  if (alreadySaved > 0) throw new Error(`Drop for ${week} already saved`);
  const rows = result.pairs.map((p) => {
    const [a, b] = p.a < p.b ? [p.a, p.b] : [p.b, p.a];
    return { week, user_a: a, user_b: b, score: p.score, reasons: p.reasons, starter: p.starter };
  });
  if (rows.length) {
    const { error } = await supabaseAdmin().from('matches').insert(rows);
    if (error) throw new Error(error.message);
  }
  revalidatePath('/admin');
}
