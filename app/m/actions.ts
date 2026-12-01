'use server';
import 'server-only';
import { redirect } from 'next/navigation';
import { supabaseAdmin } from '@/lib/supabase/server';
import { readToken, matchUrl } from '@/lib/match-token';
import { DECLINE_REASONS } from '@/lib/decline';
import { addDays, berlinTime } from '@/lib/berlin';
import { alertTeam, cancelEmail, confirmedHtml, confirmedSubject, confirmedText, sendBatch } from '@/lib/match-email';

export async function deadline(week: string) {
  // Saturday 20:00 Munich time after the Thursday drop
  return new Date(berlinTime(addDays(week, 2), '20:00')).getTime();
}

async function load(token: string) {
  const t = readToken(token);
  if (!t) redirect('/');
  const { data: m } = await supabaseAdmin().from('matches').select('*').eq('id', t.matchId).maybeSingle();
  if (!m) redirect('/');
  return { m, side: t.side, other: (t.side === 'a' ? 'b' : 'a') as 'a' | 'b' };
}

async function fileReport(m: { id: string; week: string; user_a: string; user_b: string }, side: 'a' | 'b', message: string) {
  const reporter = side === 'a' ? m.user_a : m.user_b, reported = side === 'a' ? m.user_b : m.user_a;
  await supabaseAdmin().from('reports').insert({ match_id: m.id, reporter, reported, message });
  try { await alertTeam('New report', `Match ${m.id} (week ${m.week})\nReporter: ${reporter}\nReported: ${reported}\n\n${message}`); } catch (e) { console.error('[report] alert', e); }
}

export async function respond(token: string, formData: FormData) {
  if (token === 'preview') redirect(formData.get('answer') === 'yes' ? '/m/preview?state=waiting&done=1' : '/m/preview?state=declined');
  const { m, side, other } = await load(token);
  const back = `/m/${token}`;
  if (m.status !== 'proposed' || Date.now() > (await deadline(m.week))) redirect(back);
  const answer = formData.get('answer') === 'yes' ? 'yes' : 'no';
  const contact = String(formData.get('contact') || '').trim().slice(0, 80) || null;
  const decline = answer === 'no'
    ? { reasons: formData.getAll('reason').map(String).filter((r) => DECLINE_REASONS.includes(r)), note: String(formData.get('note') || '').trim().slice(0, 500) || null }
    : null;
  const core = { [`${side}_response`]: answer, [`${side}_contact`]: answer === 'yes' ? contact : null };
  const mine = { ...core, [`${side}_decline`]: decline, [`${side}_responded_at`]: new Date().toISOString() };
  const theirs = m[`${other}_response`];
  const status = answer === 'no' || theirs === 'no' ? 'declined' : theirs === 'yes' ? 'confirmed' : 'proposed';
  const db = supabaseAdmin();
  await cancelEmail(m[`${side}_reminder_id`]); // they answered – no Friday reminder
  if (status === 'declined') await cancelEmail(m[`${other}_reminder_id`]); // match is over for both
  let { error } = await db.from('matches').update({ ...mine, status }).eq('id', m.id);
  if (error) { // newer columns missing (migrations 0009/0010 not run yet)
    ({ error } = await db.from('matches').update({ ...core, status }).eq('id', m.id));
    if (error) console.error('[respond]', error.code, error.message);
  }

  if (status === 'confirmed') {
    // Claim the "it's a date" email once, even if both click at the same moment.
    const { data: claimed } = await db.from('matches').update({ confirmed_emailed_at: new Date().toISOString() }).eq('id', m.id).is('confirmed_emailed_at', null).select('id');
    if (claimed?.length) {
      const { data: people } = await db.from('profiles').select('id, email, first_name, long_answers').in('id', [m.user_a, m.user_b]);
      const A = people?.find((p) => p.id === m.user_a), B = people?.find((p) => p.id === m.user_b);
      const contacts = { a: side === 'a' ? contact : m.a_contact, b: side === 'b' ? contact : m.b_contact };
      const ta: string[] = A?.long_answers?.tags || [], tb: string[] = B?.long_answers?.tags || [];
      const dateIdea = ta.find((t) => tb.includes(t)) || null;
      if (A && B) {
        const mk = (to: typeof A, partner: typeof A, s: 'a' | 'b', o: 'a' | 'b') => {
          const d = { toName: to.first_name, partnerName: partner.first_name, partnerContact: contacts[o] || (contacts[s] ? null : partner.email), dateIdea, link: matchUrl(m.id, s) };
          return { to: to.email, subject: confirmedSubject(d), html: confirmedHtml(d), text: confirmedText(d) };
        };
        try { await sendBatch([mk(A, B, 'a', 'b'), mk(B, A, 'b', 'a')]); } catch (e) { console.error('[respond] confirmed mail', e); }
      }
    }
  }
  redirect(answer === 'yes' ? `${back}?done=1` : back);
}

export async function giveFeedback(token: string, formData: FormData) {
  if (token === 'preview') redirect('/m/preview?state=date&thanks=feedback#feedback');
  const { m, side, other } = await load(token);
  const pick = (k: string, ok: string[]) => (ok.includes(String(formData.get(k))) ? String(formData.get(k)) : null);
  const off = String(formData.get('off') || '').trim().slice(0, 2000);
  const fb = { met: pick('met', ['yes', 'no', 'not_yet']), again: pick('again', ['yes', 'maybe', 'no']), note: String(formData.get('note') || '').trim().slice(0, 500) || null, felt_off: !!off, at: new Date().toISOString() };
  const bothMet = fb.met === 'yes' && m[`${other}_feedback`]?.met === 'yes';
  await supabaseAdmin().from('matches').update({ [`${side}_feedback`]: fb, ...(bothMet ? { status: 'met' } : {}) }).eq('id', m.id);
  if (off) await fileReport(m, side, off);
  redirect(`/m/${token}?thanks=feedback#feedback`);
}

export async function report(token: string, formData: FormData) {
  if (token === 'preview') redirect('/m/preview?thanks=report#report');
  const { m, side } = await load(token);
  const message = String(formData.get('message') || '').trim().slice(0, 2000);
  if (!message) redirect(`/m/${token}#report`);
  await fileReport(m, side, message);
  redirect(`/m/${token}?thanks=report#report`);
}
