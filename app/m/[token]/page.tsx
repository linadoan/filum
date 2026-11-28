import { notFound } from 'next/navigation';
import AppShell from '@/components/AppShell';
import { supabaseAdmin } from '@/lib/supabase/server';
import { readToken } from '@/lib/match-token';
import { DECLINE_REASONS } from '@/lib/decline';
import { deadline, giveFeedback, report, respond } from '../actions';

export const dynamic = 'force-dynamic';
export const metadata = { robots: { index: false } };

type View = {
  week: string; status: string; reasons: string[]; starter: string | null;
  them: { first_name: string; age: number; university: string | null } | null;
  myAnswer: string | null; theirContact: string | null; expired: boolean;
  myFeedback: { met?: string; again?: string } | null;
};

/** Sample data for /m/preview (the admin's test email). Nothing is saved there. */
function previewView(state?: string): View {
  const status = state === 'declined' ? 'declined' : state === 'date' ? 'confirmed' : 'proposed';
  return {
    week: new Date().toISOString().slice(0, 10), status,
    reasons: ['Honesty is in both of your top 3 values.', 'You’re both into music & concerts and film & series.', 'Two introverts – you’ll get each other’s social battery.'],
    starter: 'Ask about their favourite music moment this year.',
    them: { first_name: 'Alex', age: 24, university: 'LMU München' },
    myAnswer: state === 'waiting' ? 'yes' : null, theirContact: status === 'confirmed' ? '@alex.muc' : null, expired: false, myFeedback: null,
  };
}

const ok = { textAlign: 'left' as const, margin: '16px 0 0' };
const outline = { background: 'transparent', color: 'var(--red)', border: '2px solid var(--red)' };

export default async function MatchPage({ params, searchParams }: {
  params: Promise<{ token: string }>;
  searchParams: Promise<{ thanks?: string; answer?: string; state?: string }>;
}) {
  const { token } = await params;
  const { thanks, answer, state } = await searchParams;
  const preview = token === 'preview';
  let v: View;

  if (preview) v = previewView(state);
  else {
    const t = readToken(token);
    if (!t) notFound();
    const db = supabaseAdmin();
    const { data: m } = await db.from('matches').select('*').eq('id', t.matchId).maybeSingle();
    if (!m) notFound();
    const other = t.side === 'a' ? 'b' : 'a';
    const { data: them } = await db.from('profiles').select('first_name, age, university, verified_via').eq('id', t.side === 'a' ? m.user_b : m.user_a).maybeSingle();
    v = {
      week: m.week, status: m.status, reasons: m.reasons, starter: m.starter,
      them: them ? { ...them, university: them.verified_via === 'invite' ? null : them.university } : null,
      myAnswer: m[`${t.side}_response`], theirContact: m[`${other}_contact`],
      expired: m.status === 'proposed' && Date.now() > (await deadline(m.week)),
      myFeedback: m[`${t.side}_feedback`],
    };
  }
  const bind = (fn: (token: string, fd: FormData) => Promise<void>) => fn.bind(null, token);
  const open = v.status === 'proposed' && !v.expired && !v.myAnswer;
  const date = v.status === 'confirmed' || v.status === 'met';
  const base = `/m/${token}`;

  return (
    <AppShell>
      <div className="card">
        {preview && <p className="form-msg" style={{ textAlign: 'left', margin: '0 0 24px' }}>Preview with sample data – nothing is saved. <a href="/m/preview">Start over</a> · <a href="/m/preview?state=date">Date view</a></p>}
        <p className="eyebrow">Your match · {new Date(v.week).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' })}</p>
        {!v.them ? (
          <h1 className="h2" style={{ fontSize: 36, lineHeight: '44px' }}>This account <span className="serif-i">no longer exists.</span></h1>
        ) : (
          <>
            <h1 className="h2" style={{ fontSize: 40, lineHeight: '48px' }}>{v.them.first_name}, <span className="serif-i">{v.them.age}.</span></h1>
            {v.them.university && <p style={{ margin: '4px 0 0', color: 'var(--ink-soft)' }}>{v.them.university}</p>}
            <ul style={{ margin: '24px 0', paddingLeft: 20 }}>{v.reasons.map((r) => <li key={r} style={{ marginBottom: 8 }}>{r}</li>)}</ul>
            {v.starter && <p><b>Something to ask:</b> {v.starter}</p>}

            <section className="acc-section">
              {open && answer !== 'yes' && answer !== 'no' && (
                <>
                  <h2 className="h3" style={{ margin: 0 }}>Want to meet {v.them.first_name}?</h2>
                  <p style={{ margin: '8px 0 24px', color: 'var(--ink-soft)' }}>Answer by Saturday, 8 pm. Yes means you’d like to meet – the date can be any time in the next two weeks. {v.them.first_name} only finds out you said yes if they say yes too.</p>
                  <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap' }}>
                    <a className="btn" href={`${base}?answer=yes`}>Yes, I’m in</a>
                    <a className="btn" href={`${base}?answer=no`} style={outline}>Not this time</a>
                  </div>
                </>
              )}
              {open && answer === 'yes' && (
                <form action={bind(respond)}>
                  <input type="hidden" name="answer" value="yes" />
                  <h2 className="h3" style={{ margin: 0 }}>Great – one last thing.</h2>
                  <label className="field" style={{ marginTop: 24 }}>
                    <span>How can {v.them.first_name} reach you? (optional)</span>
                    <input type="text" name="contact" maxLength={80} placeholder="Instagram @handle or phone number" />
                  </label>
                  <p style={{ margin: '-12px 0 24px', fontSize: 14, color: 'var(--ink-soft)' }}>Shared only if you both say yes. Leave it empty and we share your email.</p>
                  <button className="btn" type="submit">Confirm: I’m in</button>
                  <p style={{ marginTop: 16 }}><a href={`${base}?answer=no`} style={{ color: 'var(--ink-soft)', fontSize: 14 }}>Changed your mind? Not this time</a></p>
                </form>
              )}
              {open && answer === 'no' && (
                <form action={bind(respond)}>
                  <input type="hidden" name="answer" value="no" />
                  <h2 className="h3" style={{ margin: 0 }}>No problem. Mind telling us why?</h2>
                  <p style={{ margin: '8px 0 16px', color: 'var(--ink-soft)' }}>{v.them.first_name} never sees this – it helps us pick your next match.</p>
                  <p style={{ margin: '0 0 24px', padding: '12px 16px', borderRadius: 12, background: '#fff', fontSize: 14 }}><b>Just busy this week?</b> Say yes anyway – you plan the date together, and it can be next week too. <a href={`${base}?answer=yes`}>Yes, I’m in</a></p>
                  <fieldset className="field">
                    <legend>Pick any that fit (optional)</legend>
                    <div className="choices">
                      {DECLINE_REASONS.map((r) => <label key={r} className="choice"><input type="checkbox" name="reason" value={r} /> {r}</label>)}
                    </div>
                  </fieldset>
                  <label className="field">
                    <span>Anything else? (optional)</span>
                    <textarea name="note" maxLength={500} />
                  </label>
                  <button className="btn" type="submit">Confirm: not this time</button>
                  <p style={{ marginTop: 16 }}><a href={`${base}?answer=yes`} style={{ color: 'var(--ink-soft)', fontSize: 14 }}>Changed your mind? Yes, I’m in</a></p>
                </form>
              )}
              {v.status === 'proposed' && !v.expired && v.myAnswer === 'yes' && (
                <><h2 className="h3" style={{ margin: 0 }}>You said yes.</h2><p style={{ color: 'var(--ink-soft)' }}>Now it’s {v.them.first_name}’s turn. We’ll email you as soon as they answer.</p></>
              )}
              {v.expired && <><h2 className="h3" style={{ margin: 0 }}>This match has expired.</h2><p style={{ color: 'var(--ink-soft)' }}>New match next Thursday at 7 pm.</p></>}
              {v.status === 'declined' && <><h2 className="h3" style={{ margin: 0 }}>Not this time.</h2><p style={{ color: 'var(--ink-soft)' }}>No hard feelings – new match next Thursday at 7 pm. Busy for a while? You can pause matching on <a href="/account">your profile</a>.</p></>}
              {date && (
                <>
                  <p className="eyebrow" style={{ color: 'var(--red)' }}>It’s a date</p>
                  <h2 className="h3" style={{ margin: 0 }}>You both said yes.</h2>
                  <p>{v.theirContact ? <>Reach {v.them.first_name} here: <b>{v.theirContact}</b></> : <>{v.them.first_name} didn’t leave a contact, but yours has been shared – expect a message.</>}</p>
                  <p style={{ color: 'var(--ink-soft)', fontSize: 14 }}>Find a time this week or next – you’ll skip next Thursday’s drop so there’s room for this date. Meet somewhere public and tell a friend where you’ll be.</p>
                </>
              )}
            </section>

            {date && (
              <section className="acc-section" id="feedback">
                <h2 className="h3" style={{ margin: 0 }}>After the date: how was it?</h2>
                {thanks === 'feedback' && <p className="form-msg ok" style={ok}>Thanks – that helps a lot.</p>}
                <form action={bind(giveFeedback)} style={{ marginTop: 16 }}>
                  <fieldset className="field">
                    <legend>Did you meet?</legend>
                    <div className="choices">
                      {[['yes', 'Yes'], ['not_yet', 'Not yet'], ['no', 'No']].map(([k, l]) => (
                        <label key={k} className="choice"><input type="radio" name="met" value={k} required defaultChecked={v.myFeedback?.met === k} /> {l}</label>
                      ))}
                    </div>
                  </fieldset>
                  <fieldset className="field">
                    <legend>Would you see them again?</legend>
                    <div className="choices">
                      {[['yes', 'Yes'], ['maybe', 'Maybe'], ['no', 'No']].map(([k, l]) => (
                        <label key={k} className="choice"><input type="radio" name="again" value={k} defaultChecked={v.myFeedback?.again === k} /> {l}</label>
                      ))}
                    </div>
                  </fieldset>
                  <label className="field">
                    <span>Anything else? (private, optional)</span>
                    <textarea name="note" maxLength={500} />
                  </label>
                  <label className="field">
                    <span>Did anything feel off or make you uncomfortable? (optional)</span>
                    <textarea name="off" maxLength={2000} placeholder="Only the Filum team sees this. We take every report seriously." />
                  </label>
                  <button className="btn btn-sm" type="submit">{v.myFeedback ? 'Update feedback' : 'Send feedback'}</button>
                </form>
              </section>
            )}
          </>
        )}

        <section className="acc-section" id="report" style={{ borderTop: 0, paddingTop: 0 }}>
          <details open={thanks === 'report'}>
            <summary className="linkbtn" style={{ listStyle: 'none', fontSize: 14 }}>Need to report something right now?</summary>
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
