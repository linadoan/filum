'use server';
import 'server-only';
import { redirect } from 'next/navigation';
import { supabaseAdmin } from '@/lib/supabase/server';
import { readToken, matchUrl } from '@/lib/match-token';
import { alertTeam, confirmedHtml, confirmedSubject, confirmedText, sendBatch } from '@/lib/match-email';

export async function deadline(week: string) {
  // Saturday 20:00 Berlin after the Thursday drop (CET; good enough for the first season)
  return new Date(`${week}T20:00:00+01:00`).getTime() + 2 * 864e5;
}

async function load(token: string) {
  const t = readToken(token);
  if (!t) redirect('/');
  const { data: m } = await supabaseAdmin().from('matches').select('*').eq('id', t.matchId).maybeSingle();
  if (!m) redirect('/');
  return { m, side: t.side, other: (t.side === 'a' ? 'b' : 'a') as 'a' | 'b' };
}

export async function respond(token: string, formData: FormData) {
  const { m, side, other } = await load(token);
  const back = `/m/${token}`;
  if (m.status !== 'proposed' || Date.now() > (await deadline(m.week))) redirect(back);
  const answer = formData.get('answer') === 'yes' ? 'yes' : 'no';
  const contact = String(formData.get('contact') || '').trim().slice(0, 80) || null;
  const mine = { [`${side}_response`]: answer, [`${side}_contact`]: answer === 'yes' ? contact : null };
  const theirs = m[`${other}_response`];
  const status = answer === 'no' || theirs === 'no' ? 'declined' : theirs === 'yes' ? 'confirmed' : 'proposed';
  const db = supabaseAdmin();
  await db.from('matches').update({ ...mine, status }).eq('id', m.id);

  if (status === 'confirmed') {
    // Claim the "it's a date" email once, even if both click at the same moment.
    const { data: claimed } = await db.from('matches').update({ confirmed_emailed_at: new Date().toISOString() }).eq('id', m.id).is('confirmed_emailed_at', null).select('id');
    if (claimed?.length) {
      const { data: people } = await db.from('profiles').select('id, email, first_name, long_answers').in('id', [m.user_a, m.user_b]);
      const A = people?.find((p) => p.id === m.user_a), B = people?.find((p) => p.id === m.user_b);
      const contacts = { a: side === 'a' ? contact : m.a_contact, b: side === 'b' ? contact : m.b_contact };
      const fa = (A?.long_answers?.first_date || [])[0], fb = (B?.long_answers?.first_date || [])[0];
      const dateIdea = fa && fa === fb ? fa : null;
      if (A && B) {
        const mk = (to: typeof A, partner: typeof A, s: 'a' | 'b', o: 'a' | 'b') => {
          const d = { toName: to.first_name, partnerName: partner.first_name, partnerContact: contacts[o] || (contacts[s] ? null : partner.email), dateIdea, link: matchUrl(m.id, s) };
          return { to: to.email, subject: confirmedSubject(d), html: confirmedHtml(d), text: confirmedText(d) };
        };
        try { await sendBatch([mk(A, B, 'a', 'b'), mk(B, A, 'b', 'a')]); } catch (e) { console.error('[respond] confirmed mail', e); }
      }
    }
  }
  redirect(back);
}

export async function giveFeedback(token: string, formData: FormData) {
  const { m, side, other } = await load(token);
  const pick = (k: string, ok: string[]) => (ok.includes(String(formData.get(k))) ? String(formData.get(k)) : null);
  const fb = { met: pick('met', ['yes', 'no', 'not_yet']), again: pick('again', ['yes', 'maybe', 'no']), note: String(formData.get('note') || '').trim().slice(0, 500) || null, at: new Date().toISOString() };
  const bothMet = fb.met === 'yes' && m[`${other}_feedback`]?.met === 'yes';
  await supabaseAdmin().from('matches').update({ [`${side}_feedback`]: fb, ...(bothMet ? { status: 'met' } : {}) }).eq('id', m.id);
  redirect(`/m/${token}?thanks=feedback#feedback`);
}

export async function report(token: string, formData: FormData) {
  const { m, side } = await load(token);
  const message = String(formData.get('message') || '').trim().slice(0, 2000);
  if (!message) redirect(`/m/${token}#report`);
  const reporter = side === 'a' ? m.user_a : m.user_b, reported = side === 'a' ? m.user_b : m.user_a;
  await supabaseAdmin().from('reports').insert({ match_id: m.id, reporter, reported, message });
  try { await alertTeam('New report', `Match ${m.id} (week ${m.week})\nReporter: ${reporter}\nReported: ${reported}\n\n${message}`); } catch (e) { console.error('[report] alert', e); }
  redirect(`/m/${token}?thanks=report#report`);
}
