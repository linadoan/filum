'use server';
import 'server-only';
import { revalidatePath } from 'next/cache';
import { supabaseAdmin, supabaseServer } from '@/lib/supabase/server';
import { feedbackHtml, feedbackSubject, feedbackText, matchHtml, matchSubject, matchText, sendBatch, type MatchMail } from '@/lib/match-email';
import { matchUrl } from '@/lib/match-token';
import { isTeam } from '@/lib/team';
import { batchMap } from '@/lib/batch';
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

export async function computeMatches(): Promise<{ result: MatchResult; names: Record<string, string>; week: string; alreadySaved: number; resting: number }> {
  await assertAdmin();
  const db = supabaseAdmin();
  const week = await dropWeek();
  const [{ data: profiles, error }, { data: past }] = await Promise.all([
    db.from('profiles').select('*'),
    db.from('matches').select('user_a, user_b, week, status'),
  ]);
  if (error) throw new Error(error.message);
  const previous = new Set((past || []).map((m) => pairKey(m.user_a, m.user_b)));
  const alreadySaved = (past || []).filter((m) => m.week === week).length;
  // Both said yes last week → skip this drop so there's room for the date.
  const lastWeek = new Date(new Date(week + 'T12:00:00').getTime() - 7 * 864e5).toISOString().slice(0, 10);
  const resting = new Set((past || []).filter((m) => m.week === lastWeek && ['confirmed', 'met'].includes(m.status)).flatMap((m) => [m.user_a, m.user_b]));
  const active = (profiles || []).filter((p) => !p.paused && !isTeam(p.email) && !resting.has(p.id));
  const result = runMatching(active as MatchProfile[], previous);
  const names = Object.fromEntries((profiles || []).map((p) => [p.id, `${p.first_name}, ${p.age}`]));
  return { result, names, week, alreadySaved, resting: resting.size };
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


type P = { id: string; email: string; first_name: string; age: number; university: string | null; verified_via: string };
type M = { id: string; user_a: string; user_b: string; score: number; reasons: string[]; starter: string | null; week: string };

function mailsFor(m: M, people: Map<string, P>, batch: number) {
  const a = people.get(m.user_a), b = people.get(m.user_b);
  if (!a || !b) return [];
  const one = (to: P, other: P) => {
    const data: MatchMail = {
      link: matchUrl(m.id, to.id === m.user_a ? 'a' : 'b'), batch,
      toName: to.first_name, partnerName: other.first_name, partnerAge: other.age,
      partnerUni: other.verified_via === 'invite' ? null : other.university,
      reasons: m.reasons, starter: m.starter || '', score: m.score, week: m.week,
    };
    return { to: to.email, subject: matchSubject(data), html: matchHtml(data), text: matchText(data) };
  };
  return [one(a, b), one(b, a)];
}

/** Send this week's saved, not yet emailed matches. Safe to press twice. */
export async function sendMatchEmails(): Promise<void> {
  await assertAdmin();
  const db = supabaseAdmin();
  const week = await dropWeek();
  const { data: matches, error } = await db.from('matches').select('id, user_a, user_b, score, reasons, starter, week').eq('week', week).is('emailed_at', null);
  if (error) throw new Error(error.message);
  if (!matches?.length) return;
  const ids = [...new Set(matches.flatMap((m) => [m.user_a, m.user_b]))];
  const { data: profiles } = await db.from('profiles').select('id, email, first_name, age, university, verified_via').in('id', ids);
  const people = new Map((profiles || []).map((p) => [p.id, p as P]));
  const batch = (await batchMap()).get(week) || 1;
  for (const m of matches as M[]) {
    await sendBatch(mailsFor(m, people, batch));
    await db.from('matches').update({ emailed_at: new Date().toISOString() }).eq('id', m.id);
  }
  revalidatePath('/admin');
}

/** Send one sample match email (first pair of the preview) to the signed-in admin. */
export async function sendTestEmail(): Promise<void> {
  await assertAdmin();
  const { data: { user } } = await (await supabaseServer()).auth.getUser();
  const { result, week } = await computeMatches();
  const { data: me } = await supabaseAdmin().from('profiles').select('first_name').eq('id', user!.id).maybeSingle();
  const toName = me?.first_name || 'there';
  const p = result.pairs[0];
  const data: MatchMail = p
    ? { toName, link: `${process.env.NEXT_PUBLIC_SITE_URL || 'https://findfilum.com'}/m/preview`, batch: 1, partnerName: '', partnerAge: 0, partnerUni: null, reasons: p.reasons, starter: p.starter, score: p.score, week }
    : { toName, link: `${process.env.NEXT_PUBLIC_SITE_URL || 'https://findfilum.com'}/m/preview`, batch: 1, partnerName: '', partnerAge: 0, partnerUni: null, reasons: ['You’re both into music & concerts and film & series.'], starter: 'Ask about their favourite music moment this year.', score: 78, week };
  if (p) {
    const { data: other } = await supabaseAdmin().from('profiles').select('first_name, age, university').eq('id', p.b).single();
    Object.assign(data, { partnerName: other?.first_name || 'Alex', partnerAge: other?.age || 24, partnerUni: other?.university || null });
  } else Object.assign(data, { partnerName: 'Alex', partnerAge: 24, partnerUni: 'LMU München' });
  await sendBatch([{ to: user!.email!, subject: '[Test] ' + matchSubject(data), html: matchHtml(data), text: matchText(data) }]);
}

/** "How was it?" emails for dates that were confirmed in earlier weeks. Safe to press twice. */
export async function sendFeedbackEmails(): Promise<void> {
  await assertAdmin();
  const db = supabaseAdmin();
  const week = await dropWeek();
  const { data: matches, error } = await db.from('matches').select('id, user_a, user_b').in('status', ['confirmed', 'met']).lt('week', week).is('feedback_emailed_at', null);
  if (error) throw new Error(error.message);
  if (!matches?.length) return;
  const ids = [...new Set(matches.flatMap((m) => [m.user_a, m.user_b]))];
  const { data: profiles } = await db.from('profiles').select('id, email, first_name').in('id', ids);
  const people = new Map((profiles || []).map((p) => [p.id, p]));
  for (const m of matches) {
    const a = people.get(m.user_a), b = people.get(m.user_b);
    const mails = [];
    for (const [to, other, side] of [[a, b, 'a'], [b, a, 'b']] as const) {
      if (!to || !other) continue;
      const d = { toName: to.first_name, partnerName: other.first_name, link: matchUrl(m.id, side) };
      mails.push({ to: to.email, subject: feedbackSubject(d), html: feedbackHtml(d), text: feedbackText(d) });
    }
    if (mails.length) await sendBatch(mails);
    await db.from('matches').update({ feedback_emailed_at: new Date().toISOString() }).eq('id', m.id);
  }
  revalidatePath('/admin');
}

export async function markReportHandled(formData: FormData): Promise<void> {
  await assertAdmin();
  await supabaseAdmin().from('reports').update({ handled: true }).eq('id', String(formData.get('id')));
  revalidatePath('/admin');
}
