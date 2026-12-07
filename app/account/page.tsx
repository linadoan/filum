import { redirect } from 'next/navigation';
import AppShell from '@/components/AppShell';
import { supabaseAdmin, supabaseServer } from '@/lib/supabase/server';
import { deleteAccount, setPaused, signOut } from '@/app/actions';
import { ESSENTIALS, EXTRA_STATEMENTS, extraAnswered, hasEssentials } from '@/lib/questions';
import { matchToken } from '@/lib/match-token';
import { batchLabel, batchMap } from '@/lib/batch';
import { FilumMark } from '@/components/FilumMark';
import InviteShare from '@/components/InviteShare';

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

export default async function Account({ searchParams }: { searchParams: Promise<{ long?: string; saved?: string; error?: string; delete?: string }> }) {
  const { long, saved, error: err, delete: del } = await searchParams;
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
  const batches = matches.length ? await batchMap() : new Map<string, number>();
  const firstBatch = matches.length ? batches.get(matches[matches.length - 1].week) : undefined;

  const answers = (profile.long_answers || {}) as Record<string, unknown>;
  const langs: string[] = Array.isArray(profile.languages) ? profile.languages : [];
  const done = hasEssentials(answers);
  const deeper = extraAnswered(answers);

  return (
    <AppShell>
      <div className="card">
        <p className="eyebrow">My profile{firstBatch ? ` · Batch ${batchLabel(firstBatch)} member` : ''}</p>
        <h1 className="h2" style={{ fontSize: 40, lineHeight: '48px' }}>Hi, <span className="serif-i">{profile.first_name}.</span></h1>
        <p className="lead" style={{ marginTop: 16 }}>
          {profile.paused ? 'Matching is paused – you won’t get a match until you resume.' : <>Next drop: <b>{nextDrop()}, 7 pm</b>.</>}
        </p>
        {!done && (
          <p className="form-msg" style={{ textAlign: 'left', margin: '16px 0 0' }}>
            New questionnaire: <a href="/onboarding/more">answer the essentials</a> (about four minutes) so we can match you properly.
          </p>
        )}
        {!langs.length && (
          <p className="form-msg" style={{ textAlign: 'left', margin: '16px 0 0' }}>
            New question: which languages are you comfortable dating in? <a href="/account/edit">Answer it</a> so we can match you right.
          </p>
        )}
        {long === 'done' && <p className="form-msg ok" style={{ textAlign: 'left', margin: '16px 0 0' }}>Thanks – your answers are saved.</p>}
        {saved && <p className="form-msg ok" style={{ textAlign: 'left', margin: '16px 0 0' }}>Saved.</p>}
        {err === 'delete' && <p className="form-msg err" style={{ textAlign: 'left', margin: '16px 0 0' }}>Deleting failed. Please email hello@findfilum.com.</p>}

        {current && partnerOf(current) && (
          <a href={`/m/${matchToken(current.id, current.user_a === user.id ? 'a' : 'b')}`} className="mp-ticket" style={{ marginTop: 32, textDecoration: 'none', color: 'inherit' }}>
            <div className="ticket-main">
              <div className="ticket-top">
                <span className="admit">THIS WEEK</span>
                <span className="ticket-no">BATCH {batchLabel(batches.get(current.week))}</span>
              </div>
              <p className="mp-name" style={{ fontSize: 32, lineHeight: '40px', marginTop: 24 }}>
                {partnerOf(current)!.first_name}, <span className="serif-i" style={{ color: 'var(--red)' }}>{partnerOf(current)!.age}.</span>
              </p>
              <p className="mp-uni" style={{ marginBottom: 24 }}>
                {current.status === 'confirmed' || current.status === 'met' ? 'You both said yes – it’s a date.' : current.status === 'declined' ? 'Not this time – new match next Thursday.' : 'Say yes or no by Saturday, 8 pm.'}
              </p>
              <span className="btn btn-sm" style={{ alignSelf: 'flex-start' }}>Open my match</span>
            </div>
            <div className="ticket-stub" style={{ flexBasis: 72 }}><FilumMark size={40} variant="dark" /></div>
          </a>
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
            <dt>Dating in</dt><dd className={langs.length ? '' : 'empty'}>{langs.length ? langs.map((l) => (l === 'de' ? 'German' : 'English')).join(' & ') : '–'}</dd>
          </dl>
        </section>

        <section className="acc-section">
          <div className="acc-head">
            <h2 className="h3" style={{ margin: 0 }}>My answers</h2>
            <a href="/onboarding/more">{done ? 'Edit' : 'Answer'}</a>
          </div>
          {!done && <p style={{ color: 'var(--ink-soft)' }}>Four minutes of tapping – that’s what we match you on.</p>}
          {done && (
            <dl className="dl">
              {ESSENTIALS.map((q) => {
                const v = show(q.type, answers[q.key]);
                return [<dt key={q.key + 't'}>{q.label}</dt>, <dd key={q.key + 'd'} className={v ? '' : 'empty'}>{v || '–'}</dd>];
              })}
              <dt>Personality</dt><dd>Essentials answered{deeper ? ` · ${deeper}/${EXTRA_STATEMENTS.length} deeper questions` : ''}</dd>
            </dl>
          )}
        </section>

        <section className="acc-section">
          <h2 className="h3" style={{ margin: 0 }}>My two invites</h2>
          <p style={{ margin: '8px 0 0', color: 'var(--ink-soft)' }}>For friends without a student email. Send the link – the code is filled in for them. Each works once.</p>
          <div className="codes">
            {(invites || []).map((i: { code: string; redeemed_by: string | null }) => (
              <InviteShare key={i.code} code={i.code} used={!!i.redeemed_by} site={process.env.NEXT_PUBLIC_SITE_URL || 'https://findfilum.com'} />
            ))}
          </div>
        </section>

        {past.length > 0 && (
          <section className="acc-section">
            <h2 className="h3" style={{ margin: 0 }}>Past matches</h2>
            <dl className="dl">
              {past.map((m) => [
                <dt key={m.id + 't'}>Batch {batchLabel(batches.get(m.week))}</dt>,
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

        <div className="mp-foot">
          <form action={signOut}><button type="submit" className="btn btn-outline">Sign out</button></form>
          <a className="btn-text" href="/account?delete=1#delete">Delete my account</a>
        </div>
        {del && (
          <div className="mp-report" id="delete">
            <h3>Delete my account</h3>
            <p style={{ margin: '0 0 16px', color: 'var(--ink-soft)' }}>Your profile, answers, invites and matches are deleted for good. This can’t be undone.</p>
            <form action={deleteAccount}>
              <label className="check">
                <input type="checkbox" name="confirm" required />
                <span>Yes, delete everything.</span>
              </label>
              <div className="mp-actions">
                <button className="btn" type="submit">Delete my account</button>
                <a className="btn-text" href="/account">Cancel</a>
              </div>
            </form>
          </div>
        )}
      </div>
    </AppShell>
  );
}
