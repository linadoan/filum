import { notFound } from 'next/navigation';
import AppShell from '@/components/AppShell';
import { supabaseAdmin } from '@/lib/supabase/server';
import { readToken } from '@/lib/match-token';
import { deadline, giveFeedback, report, respond } from '../actions';

export const dynamic = 'force-dynamic';
export const metadata = { robots: { index: false } };

const ok = { textAlign: 'left' as const, margin: '16px 0 0' };

export default async function MatchPage({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<{ thanks?: string }> }) {
  const { token } = await params;
  const { thanks } = await searchParams;
  const t = readToken(token);
  if (!t) notFound();
  const db = supabaseAdmin();
  const { data: m } = await db.from('matches').select('*').eq('id', t.matchId).maybeSingle();
  if (!m) notFound();
  const side = t.side, other = side === 'a' ? 'b' : 'a';
  const { data: people } = await db.from('profiles').select('id, first_name, age, university, verified_via').in('id', [m.user_a, m.user_b]);
  const me = people?.find((p) => p.id === (side === 'a' ? m.user_a : m.user_b));
  const them = people?.find((p) => p.id === (side === 'a' ? m.user_b : m.user_a));
  if (!me) notFound();

  const myAnswer = m[`${side}_response`] as string | null;
  const theirContact = m[`${other}_contact`] as string | null;
  const expired = m.status === 'proposed' && Date.now() > (await deadline(m.week));
  const myFeedback = m[`${side}_feedback`] as { met?: string; again?: string } | null;
  const bind = (fn: (token: string, fd: FormData) => Promise<void>) => fn.bind(null, token);

  return (
    <AppShell>
      <div className="card">
        <p className="eyebrow">Your match · {new Date(m.week).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' })}</p>
        {!them ? (
          <h1 className="h2" style={{ fontSize: 36, lineHeight: '44px' }}>This account <span className="serif-i">no longer exists.</span></h1>
        ) : (
          <>
            <h1 className="h2" style={{ fontSize: 40, lineHeight: '48px' }}>
              {them.first_name}, <span className="serif-i">{them.age}.</span>
            </h1>
            {them.verified_via !== 'invite' && them.university && <p style={{ margin: '4px 0 0', color: 'var(--ink-soft)' }}>{them.university}</p>}
            <ul style={{ margin: '24px 0', paddingLeft: 20 }}>{(m.reasons as string[]).map((r) => <li key={r} style={{ marginBottom: 8 }}>{r}</li>)}</ul>
            {m.starter && <p><b>Something to ask:</b> {m.starter}</p>}

            <section className="acc-section">
              {m.status === 'proposed' && !expired && !myAnswer && (
                <>
                  <h2 className="h3" style={{ margin: 0 }}>Want to meet {them.first_name}?</h2>
                  <p style={{ margin: '8px 0 24px', color: 'var(--ink-soft)' }}>Answer by Saturday, 8 pm. {them.first_name} only finds out you said yes if they say yes too.</p>
                  <form action={bind(respond)}>
                    <label className="field">
                      <span>How can {them.first_name} reach you? (optional)</span>
                      <input type="text" name="contact" maxLength={80} placeholder="Instagram @handle or phone number" />
                    </label>
                    <p style={{ margin: '-12px 0 24px', fontSize: 14, color: 'var(--ink-soft)' }}>Shared only if you both say yes. Leave it empty and we share your email.</p>
                    <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap' }}>
                      <button className="btn" type="submit" name="answer" value="yes">Yes, I’m in</button>
                      <button className="btn btn-sm" type="submit" name="answer" value="no" style={{ background: 'transparent', color: 'var(--red)', border: '2px solid var(--red)' }}>Not this time</button>
                    </div>
                  </form>
                </>
              )}
              {m.status === 'proposed' && !expired && myAnswer === 'yes' && (
                <>
                  <h2 className="h3" style={{ margin: 0 }}>You said yes.</h2>
                  <p style={{ color: 'var(--ink-soft)' }}>Now it’s {them.first_name}’s turn. We’ll email you as soon as they answer.</p>
                </>
              )}
              {expired && <><h2 className="h3" style={{ margin: 0 }}>This match has expired.</h2><p style={{ color: 'var(--ink-soft)' }}>New match next Thursday at 7 pm.</p></>}
              {m.status === 'declined' && <><h2 className="h3" style={{ margin: 0 }}>Not this time.</h2><p style={{ color: 'var(--ink-soft)' }}>No hard feelings – new match next Thursday at 7 pm.</p></>}
              {(m.status === 'confirmed' || m.status === 'met') && (
                <>
                  <p className="eyebrow" style={{ color: 'var(--red)' }}>It’s a date</p>
                  <h2 className="h3" style={{ margin: 0 }}>You both said yes.</h2>
                  <p>
                    {theirContact
                      ? <>Reach {them.first_name} here: <b>{theirContact}</b></>
                      : <>{them.first_name} didn’t leave a contact, but yours has been shared – expect a message.</>}
                  </p>
                  <p style={{ color: 'var(--ink-soft)', fontSize: 14 }}>Meet somewhere public and tell a friend where you’ll be.</p>
                </>
              )}
            </section>

            {(m.status === 'confirmed' || m.status === 'met') && (
              <section className="acc-section" id="feedback">
                <h2 className="h3" style={{ margin: 0 }}>How was it?</h2>
                {thanks === 'feedback' && <p className="form-msg ok" style={ok}>Thanks – that helps a lot.</p>}
                <form action={bind(giveFeedback)} style={{ marginTop: 16 }}>
                  <fieldset className="field">
                    <legend>Did you meet?</legend>
                    <div className="choices">
                      {[['yes', 'Yes'], ['not_yet', 'Not yet'], ['no', 'No']].map(([v, l]) => (
                        <label key={v} className="choice"><input type="radio" name="met" value={v} required defaultChecked={myFeedback?.met === v} /> {l}</label>
                      ))}
                    </div>
                  </fieldset>
                  <fieldset className="field">
                    <legend>Would you see them again?</legend>
                    <div className="choices">
                      {[['yes', 'Yes'], ['maybe', 'Maybe'], ['no', 'No']].map(([v, l]) => (
                        <label key={v} className="choice"><input type="radio" name="again" value={v} defaultChecked={myFeedback?.again === v} /> {l}</label>
                      ))}
                    </div>
                  </fieldset>
                  <label className="field">
                    <span>Anything else? (private, optional)</span>
                    <textarea name="note" maxLength={500} />
                  </label>
                  <button className="btn btn-sm" type="submit">{myFeedback ? 'Update feedback' : 'Send feedback'}</button>
                </form>
              </section>
            )}
          </>
        )}

        <section className="acc-section" id="report">
          <details open={thanks === 'report'}>
            <summary className="linkbtn" style={{ listStyle: 'none' }}>Something felt off? Report it</summary>
            {thanks === 'report' ? (
              <p className="form-msg ok" style={ok}>Thanks for telling us. We’ll look into it and get back to you by email.</p>
            ) : (
              <form action={bind(report)} style={{ marginTop: 16 }}>
                <label className="field">
                  <span>What happened? Only the Filum team sees this.</span>
                  <textarea name="message" required maxLength={2000} />
                </label>
                <button className="btn btn-sm" type="submit">Send report</button>
              </form>
            )}
          </details>
        </section>
        <p style={{ marginTop: 32 }}><a href="/account" style={{ color: 'var(--ink-soft)', fontSize: 14 }}>My profile →</a></p>
      </div>
    </AppShell>
  );
}
