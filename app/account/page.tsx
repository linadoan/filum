import { redirect } from 'next/navigation';
import AppShell from '@/components/AppShell';
import { supabaseAdmin, supabaseServer } from '@/lib/supabase/server';
import { deleteAccount, setPaused, signOut } from '@/app/actions';
import { LONG_QUESTIONS } from '@/lib/questions';
import { matchToken } from '@/lib/match-token';

export const dynamic = 'force-dynamic';

const GENDER: Record<string, string> = { woman: 'Woman', man: 'Man', 'non-binary': 'Non-binary' };
const DATE: Record<string, string> = { woman: 'Women', man: 'Men', 'non-binary': 'Non-binary people' };
const LOOKING: Record<string, string> = { relationship: 'A relationship', open: 'Open to anything', casual: 'Something casual' };

type Match = { id: string; week: string; user_a: string; user_b: string; reasons: string[]; starter: string | null; status: string };

function nextDrop() {
  const now = new Date(new Date().toLocaleString('en-US', { timeZone: 'Europe/Berlin' }));
  const d = new Date(now);
  d.setDate(d.getDate() + ((4 - d.getDay() + 7) % 7));
  if (d.toDateString() === now.toDateString() && now.getHours() >= 19) d.setDate(d.getDate() + 7);
  return d.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
}

function show(type: string, v: unknown) {
  if (v == null || (Array.isArray(v) && !v.length) || v === '') return null;
  if (type === 'range' && Array.isArray(v)) return `${v[0]}–${v[1]}`;
  if (type === 'rank' && Array.isArray(v)) return v.map((x, i) => `${i + 1}. ${x}`).join('  ·  ');
  return Array.isArray(v) ? v.join(' · ') : String(v);
}

export default async function Account({ searchParams }: { searchParams: Promise<{ long?: string; saved?: string; error?: string }> }) {
  const { long, saved, error: err } = await searchParams;
  const supabase = await supabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/#waitlist');
  const { data: profile } = await supabase.from('profiles').select('*').eq('id', user.id).maybeSingle();
  if (!profile) redirect('/onboarding');

  const [{ data: invites }, { data: matchRows }] = await Promise.all([
    supabase.rpc('ensure_my_invites'),
    supabase.from('matches').select('id, week, user_a, user_b, reasons, starter, status').order('week', { ascending: false }),
  ]);
  const matches = (matchRows || []) as Match[];
  const partnerIds = matches.map((m) => (m.user_a === user.id ? m.user_b : m.user_a));
  const partners = new Map<string, { first_name: string; age: number; university: string | null; verified_via: string }>();
  if (partnerIds.length) {
    const { data } = await supabaseAdmin().from('profiles').select('id, first_name, age, university, verified_via').in('id', partnerIds);
    (data || []).forEach((p) => partners.set(p.id, p));
  }
  const partnerOf = (m: Match) => partners.get(m.user_a === user.id ? m.user_b : m.user_a);
  const current = matches.find((m) => Date.now() - new Date(m.week + 'T19:00:00').getTime() < 7 * 864e5);
  const past = matches.filter((m) => m !== current);

  const answers = (profile.long_answers || {}) as Record<string, unknown>;
  const answered = LONG_QUESTIONS.filter((q) => show(q.type, answers[q.key])).length;

  return (
    <AppShell>
      <div className="card">
        <p className="eyebrow">My profile</p>
        <h1 className="h2" style={{ fontSize: 40, lineHeight: '48px' }}>Hi, <span className="serif-i">{profile.first_name}.</span></h1>
        <p className="lead" style={{ marginTop: 16 }}>
          {profile.paused ? 'Matching is paused – you won’t get a match until you resume.' : <>Next drop: <b>{nextDrop()}, 7 pm</b>.</>}
        </p>
        {long === 'done' && <p className="form-msg ok" style={{ textAlign: 'left', margin: '16px 0 0' }}>Thanks – your answers are saved.</p>}
        {saved && <p className="form-msg ok" style={{ textAlign: 'left', margin: '16px 0 0' }}>Saved.</p>}
        {err === 'delete' && <p className="form-msg err" style={{ textAlign: 'left', margin: '16px 0 0' }}>Deleting failed. Please email hello@findfilum.com.</p>}

        {current && partnerOf(current) && (
          <div className="match-card">
            <p className="eyebrow" style={{ color: 'var(--red)' }}>This week’s match</p>
            <h2 className="h3" style={{ margin: 0 }}>
              {partnerOf(current)!.first_name}, <span className="serif-i">{partnerOf(current)!.age}</span>
              {partnerOf(current)!.verified_via !== 'invite' && partnerOf(current)!.university ? ` · ${partnerOf(current)!.university}` : ''}
            </h2>
            <ul>{current.reasons.map((r) => <li key={r}>{r}</li>)}</ul>
            {current.starter && <p style={{ margin: 0 }}><b>Something to ask:</b> {current.starter}</p>}
            <p style={{ margin: '16px 0 0', color: 'var(--ink-soft)', fontSize: 14 }}>
              {current.status === 'confirmed' || current.status === 'met' ? 'You both said yes – it’s a date.' : current.status === 'declined' ? 'Not this time – new match next Thursday.' : 'Say yes or no by Saturday, 8 pm.'}
            </p>
            <a className="btn btn-sm" style={{ marginTop: 16 }} href={`/m/${matchToken(current.id, current.user_a === user.id ? 'a' : 'b')}`}>Open my match</a>
          </div>
        )}

        <section className="acc-section">
          <div className="acc-head"><h2 className="h3" style={{ margin: 0 }}>The basics</h2><a href="/account/edit">Edit</a></div>
          <dl className="dl">
            <dt>Email</dt><dd>{profile.email}</dd>
            <dt>Verified via</dt><dd>{profile.verified_via === 'invite' ? 'Invite' : profile.university || 'Student email'}</dd>
            <dt>Age</dt><dd>{profile.age}</dd>
            <dt>I am</dt><dd>{GENDER[profile.gender]}</dd>
            <dt>I want to date</dt><dd>{(profile.interested_in as string[]).map((g) => DATE[g]).join(', ')}</dd>
            <dt>Looking for</dt><dd>{LOOKING[profile.looking_for]}</dd>
          </dl>
        </section>

        <section className="acc-section">
          <div className="acc-head">
            <h2 className="h3" style={{ margin: 0 }}>My answers <span style={{ fontSize: 14, color: 'var(--ink-soft)' }}>{answered}/{LONG_QUESTIONS.length}</span></h2>
            <a href="/onboarding/more">{answered ? 'Edit' : 'Answer'}</a>
          </div>
          {answered === 0 && <p style={{ color: 'var(--ink-soft)' }}>Two minutes of tapping, a much more accurate match.</p>}
          {answered > 0 && (
            <dl className="dl">
              {LONG_QUESTIONS.map((q) => {
                const v = show(q.type, answers[q.key]);
                return [<dt key={q.key + 't'}>{q.label}</dt>, <dd key={q.key + 'd'} className={v ? '' : 'empty'}>{v || '–'}</dd>];
              })}
            </dl>
          )}
        </section>

        <section className="acc-section">
          <h2 className="h3" style={{ margin: 0 }}>My two invites</h2>
          <p style={{ margin: '8px 0 0', color: 'var(--ink-soft)' }}>For friends without a student email. Each code works once.</p>
          <div className="codes">
            {(invites || []).map((i: { code: string; redeemed_by: string | null }) => (
              <span key={i.code} className={`code ${i.redeemed_by ? 'used' : ''}`}>{i.code}</span>
            ))}
          </div>
        </section>

        {past.length > 0 && (
          <section className="acc-section">
            <h2 className="h3" style={{ margin: 0 }}>Past matches</h2>
            <dl className="dl">
              {past.map((m) => [
                <dt key={m.id + 't'}>{new Date(m.week).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}</dt>,
                <dd key={m.id + 'd'}>{partnerOf(m)?.first_name || 'Deleted account'}</dd>,
              ])}
            </dl>
          </section>
        )}

        <section className="acc-section">
          <h2 className="h3" style={{ margin: 0 }}>Weekly matching</h2>
          <p style={{ margin: '8px 0 16px', color: 'var(--ink-soft)' }}>
            {profile.paused ? 'Paused. Resume whenever you’re ready.' : 'Busy week, exams or seeing someone? Pause and come back any time.'}
          </p>
          <form action={setPaused}>
            <input type="hidden" name="paused" value={profile.paused ? 'false' : 'true'} />
            <button className="btn btn-sm" type="submit">{profile.paused ? 'Resume matching' : 'Pause matching'}</button>
          </form>
        </section>

        <section className="acc-section" style={{ display: 'flex', flexDirection: 'column', gap: 16, alignItems: 'flex-start' }}>
          <form action={signOut}><button type="submit" className="linkbtn">Sign out</button></form>
          <details>
            <summary className="linkbtn" style={{ listStyle: 'none' }}>Delete my account</summary>
            <form action={deleteAccount} style={{ marginTop: 16 }}>
              <label className="check">
                <input type="checkbox" name="confirm" required />
                <span>Delete my profile, answers, invites and matches for good. This can’t be undone.</span>
              </label>
              <button className="btn btn-sm" type="submit">Delete everything</button>
            </form>
          </details>
        </section>
      </div>
    </AppShell>
  );
}
