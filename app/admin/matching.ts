'use server';
import { hasEssentials } from '@/lib/questions';
import 'server-only';
import { revalidatePath } from 'next/cache';
import { supabaseAdmin, supabaseServer } from '@/lib/supabase/server';
import { broadcastHtml, broadcastText, feedbackHtml, feedbackSubject, feedbackText, matchHtml, matchSubject, matchText, noMatchHtml, noMatchSubject, noMatchText, reminderHtml, reminderSubject, reminderText, sendBatch, sendOne, type MatchMail } from '@/lib/match-email';
import { addDays, berlinTime } from '@/lib/berlin';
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
  if (result.unmatched.length) {
    const { error } = await supabaseAdmin().from('drop_unmatched').upsert(result.unmatched.map((user_id) => ({ week, user_id })));
    if (error) console.error('[saveDrop] unmatched (migration 0011?)', error.message);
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

/** When this week's mails go out: Thursday 19:00, Friday-18:00 reminder. */
export async function dropTimes(week: string) {
  return { dropAt: berlinTime(week, '19:00'), reminderAt: berlinTime(addDays(week, 1), '18:00') };
}

/**
 * Schedules this week's mails in Resend: matches at Thursday 19:00, a reminder Friday 18:00
 * (cancelled as soon as someone answers) and "no match this week" notes. After 19:00 they go out at once.
 * Safe to press twice – everything already scheduled is skipped.
 */
export async function sendMatchEmails(formData?: FormData): Promise<void> {
  await assertAdmin();
  const db = supabaseAdmin();
  const week = await dropWeek();
  const { dropAt, reminderAt } = await dropTimes(week);
  const now = Date.now(), H72 = 72 * 3600e3 - 5 * 60e3;
  const sendNow = formData?.get('now') === 'on';
  if (!sendNow && new Date(dropAt).getTime() - now > H72) throw new Error('Too early: emails can be scheduled at most 3 days ahead (from Monday 19:00).');
  const when = !sendNow && new Date(dropAt).getTime() > now ? dropAt : undefined;
  const remindWhen = !sendNow && new Date(reminderAt).getTime() > now && new Date(reminderAt).getTime() - now < H72 ? reminderAt : null;

  const { data: matches, error } = await db.from('matches').select('*').eq('week', week).is('emailed_at', null);
  if (error) throw new Error(error.message);
  const { data: unmatchedRows } = await db.from('drop_unmatched').select('user_id').eq('week', week).is('emailed_at', null);
  const ids = [...new Set([...(matches || []).flatMap((m) => [m.user_a, m.user_b]), ...(unmatchedRows || []).map((r) => r.user_id)])];
  if (!ids.length) return;
  const { data: profiles } = await db.from('profiles').select('id, email, first_name, age, university, verified_via').in('id', ids);
  const people = new Map((profiles || []).map((p) => [p.id, p as P]));
  const batch = (await batchMap()).get(week) || 1;

  for (const m of (matches || []) as (M & Record<string, unknown>)[]) {
    for (const mail of mailsFor(m, people, batch)) await sendOne(mail, when);
    const update: Record<string, string | null> = { emailed_at: new Date().toISOString() };
    if (remindWhen) {
      for (const side of ['a', 'b'] as const) {
        const to = people.get(side === 'a' ? m.user_a : m.user_b), other = people.get(side === 'a' ? m.user_b : m.user_a);
        if (!to || !other || m[`${side}_reminder_id`]) continue;
        const d = { toName: to.first_name, partnerName: other.first_name, link: matchUrl(m.id, side) };
        update[`${side}_reminder_id`] = await sendOne({ to: to.email, subject: reminderSubject(d), html: reminderHtml(d), text: reminderText(d) }, remindWhen);
      }
    }
    let { error: e } = await db.from('matches').update(update).eq('id', m.id);
    if (e) ({ error: e } = await db.from('matches').update({ emailed_at: update.emailed_at }).eq('id', m.id));
  }
  for (const r of unmatchedRows || []) {
    const to = people.get(r.user_id);
    if (to) await sendOne({ to: to.email, subject: noMatchSubject(), html: noMatchHtml({ toName: to.first_name, batch }), text: noMatchText({ toName: to.first_name, batch }) }, when);
    await db.from('drop_unmatched').update({ emailed_at: new Date().toISOString() }).eq('week', week).eq('user_id', r.user_id);
  }
  revalidatePath('/admin');
}

/** Audience for a broadcast: all members (minus team) or only those without the long questionnaire. */
async function audience(kind: string) {
  const { data } = await supabaseAdmin().from('profiles').select('email, first_name, long_answers');
  return (data || []).filter((p) => !isTeam(p.email) && (kind !== 'no_long' || !hasEssentials(p.long_answers)));
}

export async function broadcastCount(kind: string) {
  await assertAdmin();
  return (await audience(kind)).length;
}

/** Rundmail. intent=test → only to the signed-in admin. */
export async function sendBroadcast(formData: FormData): Promise<void> {
  await assertAdmin();
  const subject = String(formData.get('subject') || '').trim().slice(0, 120);
  const body = String(formData.get('body') || '').trim().slice(0, 5000);
  const kind = String(formData.get('audience') || 'all');
  const ctaOn = formData.get('cta') === 'on';
  if (!subject || !body) throw new Error('Subject and text are required');
  const cta = ctaOn ? { label: kind === 'no_long' ? 'Answer the questions' : 'Open my profile', href: `${process.env.NEXT_PUBLIC_SITE_URL || 'https://findfilum.com'}/${kind === 'no_long' ? 'onboarding/more' : 'account'}` } : undefined;
  const mk = (to: string, name: string) => {
    const d = { toName: name, subject, body, cta };
    return { to, subject, html: broadcastHtml(d), text: broadcastText(d) };
  };
  if (formData.get('intent') === 'test') {
    const { data: { user } } = await (await supabaseServer()).auth.getUser();
    const { data: me } = await supabaseAdmin().from('profiles').select('first_name').eq('id', user!.id).maybeSingle();
    await sendBatch([mk(user!.email!, me?.first_name || 'there')]);
    return;
  }
  if (formData.get('confirm') !== 'on') throw new Error('Tick “I checked the test” before sending to everyone.');
  const people = await audience(kind);
  await sendBatch(people.map((p) => mk(p.email, p.first_name)));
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

/** Remove this week's saved drop (e.g. after a test run), so the real first drop stays Batch N01. */
export async function deleteDrop(formData: FormData): Promise<void> {
  await assertAdmin();
  if (formData.get('confirm') !== 'on') throw new Error('Tick the box to confirm.');
  const week = await dropWeek();
  const db = supabaseAdmin();
  await db.from('drop_unmatched').delete().eq('week', week);
  const { error } = await db.from('matches').delete().eq('week', week);
  if (error) throw new Error(error.message);
  revalidatePath('/admin');
}
