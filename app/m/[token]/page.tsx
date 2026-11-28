import { notFound } from 'next/navigation';
import AppShell from '@/components/AppShell';
import { supabaseAdmin } from '@/lib/supabase/server';
import { readToken } from '@/lib/match-token';
import { DECLINE_REASONS } from '@/lib/decline';
import { batchLabel, batchMap } from '@/lib/batch';
import { FilumMark } from '@/components/FilumMark';
import TearForm from '@/components/TearForm';
import { deadline, giveFeedback, report, respond } from '../actions';

export const dynamic = 'force-dynamic';
export const metadata = { robots: { index: false } };

type View = {
  week: string; batch: number; score: number; status: string; reasons: string[]; starter: string | null;
  them: { first_name: string; age: number; university: string | null } | null;
  myAnswer: string | null; theirContact: string | null; expired: boolean;
  myFeedback: { met?: string; again?: string } | null;
  respondedAt: string | null;
};

/** Sample data for /m/preview (the admin's test email). Nothing is saved there. */
function previewView(state?: string): View {
  const status = state === 'declined' ? 'declined' : state === 'date' ? 'confirmed' : 'proposed';
  return {
    week: new Date().toISOString().slice(0, 10), batch: 1, score: 78, status,
    reasons: ['Honesty is in both of your top 3 values.', 'You’re both into music & concerts and film & series.', 'Two introverts – you’ll get each other’s social battery.'],
    starter: 'Ask about their favourite music moment this year.',
    them: { first_name: 'Alex', age: 24, university: 'LMU München' },
    myAnswer: state === 'waiting' || state === 'date' ? 'yes' : null, theirContact: status === 'confirmed' ? '@alex.muc' : null, expired: false, myFeedback: null, respondedAt: new Date().toISOString(),
  };
}

const ok = { textAlign: 'left' as const, margin: '16px 0 0' };

export default async function MatchPage({ params, searchParams }: {
  params: Promise<{ token: string }>;
  searchParams: Promise<{ thanks?: string; answer?: string; state?: string; report?: string; done?: string }>;
}) {
  const { token } = await params;
  const { thanks, answer, state, report: showReport, done } = await searchParams;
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
      week: m.week, batch: (await batchMap()).get(m.week) || 1, score: m.score, status: m.status, reasons: m.reasons, starter: m.starter,
      them: them ? { ...them, university: them.verified_via === 'invite' ? null : them.university } : null,
      myAnswer: m[`${t.side}_response`], theirContact: m[`${other}_contact`],
      expired: m.status === 'proposed' && Date.now() > (await deadline(m.week)),
      myFeedback: m[`${t.side}_feedback`],
      respondedAt: m[`${t.side}_responded_at`] ?? null,
    };
  }
  const bind = (fn: (token: string, fd: FormData) => Promise<void>) => fn.bind(null, token);
  const canAnswer = v.status === 'proposed' && !v.expired;
  const open = canAnswer && (!v.myAnswer || answer === 'no');
  const date = v.status === 'confirmed' || v.status === 'met';
  const base = `/m/${token}`;

  const batchN = batchLabel(v.batch);
  const showEnd = v.them && !answer && v.myAnswer === 'yes' && ((canAnswer) || (done && (v.status === 'confirmed' || v.status === 'met')));
  if (showEnd) {
    const isDate = v.status === 'confirmed' || v.status === 'met';
    const when = new Date(v.respondedAt || Date.now()).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Berlin' }).toUpperCase().replace(',', ' ·');
    return (
      <AppShell>
        <div className="end">
          {preview && <p className="mp-preview" style={{ textAlign: 'left' }}>Preview – nothing is saved. <a href="/m/preview">Start over</a> · <a href="/m/preview?state=date&done=1">If they said yes too</a></p>}
          <div className="end-stub">
            <FilumMark size={48} variant="dark" />
            <span className="t">FILUM<b>BATCH {batchN}</b></span>
            <span className="end-stamp">YES · {when}</span>
          </div>
          {isDate ? (
            <>
              <h1>It’s <span className="serif-i" style={{ color: 'var(--red)' }}>a date.</span></h1>
              <p className="lead">{v.them!.first_name} said yes too – the two halves found each other. {v.theirContact ? 'Reach them here:' : 'They didn’t leave a contact, but yours has been shared – expect a message.'}</p>
              {v.theirContact && <p className="mp-contact">{v.theirContact}</p>}
              <p className="end-plato">Find a time this week or next. Meet somewhere public and tell a friend where you’ll be.</p>
              <div className="end-actions">
                <a className="btn" href={base}>Open my match</a>
                <a className="btn-text" href="/account">To my profile</a>
              </div>
            </>
          ) : (
            <>
              <h1>Your half is <span className="serif-i" style={{ color: 'var(--red)' }}>torn off.</span></h1>
              <p className="lead">{v.them!.first_name} has the other half. If they say yes too, the two halves meet – and you’ll both get each other’s contact. We’ll email you either way.</p>
              <p className="end-plato"><small>PLATO, SYMPOSIUM</small>Two halves, looking for each other – just like Plato said.</p>
              <div className="end-actions">
                <a className="btn btn-outline" href="/account">To my profile</a>
                <a className="btn-text" href={`${base}?answer=no`}>Changed your mind? Not this time</a>
              </div>
            </>
          )}
        </div>
      </AppShell>
    );
  }
  // Said yes → the stub was torn off; the ticket stays without it.
  const torn = v.myAnswer === 'yes' && answer !== 'no';
  const drop = new Date(v.week + 'T12:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }).toUpperCase();
  const batch = batchLabel(v.batch);

  return (
    <AppShell>
      <div className="mp">
        {preview && (
          <p className="mp-preview">Preview with sample data – nothing is saved. <a href="/m/preview">Start over</a> · <a href="/m/preview?state=date">Date view</a></p>
        )}
        <p className="eyebrow">Your match · Batch {batch}</p>

        <div className={`mp-ticket${torn ? ' torn' : ''}`}>
          <div className="ticket-main">
            <div className="ticket-top">
              <span className="admit">ADMIT TWO</span>
              <span className="ticket-no">BATCH {batch}</span>
            </div>
            {!v.them ? (
              <p className="mp-name">Account <span className="serif-i">deleted.</span></p>
            ) : (
              <>
                <p className="mp-name">{v.them.first_name}, <span className="serif-i" style={{ color: 'var(--red)' }}>{v.them.age}.</span></p>
                {v.them.university && <p className="mp-uni">{v.them.university}</p>}
                <ul className="mp-reasons">{v.reasons.map((r) => <li key={r}>{r}</li>)}</ul>
                {v.starter && (
                  <div className="mp-starter"><small>Something to ask</small><p>{v.starter}</p></div>
                )}
              </>
            )}
            <div className="ticket-details" style={{ marginTop: v.them ? 0 : 32 }}>
              <span>DROP<br /><b>THU · {drop}</b></span>
              <span>MATCH<br /><b>{v.score}%</b></span>
              <span>PLACE<br /><b>MUNICH</b></span>
            </div>
          </div>
          {!torn && (
            <div className="ticket-stub">
              <FilumMark size={56} variant="dark" />
              <span>FILUM · BATCH {batch}</span>
            </div>
          )}
        </div>

        {v.them && (
          <div className="mp-panel">
            {open && answer !== 'yes' && answer !== 'no' && (
              <>
                <h2>Want to meet <span className="serif-i">{v.them.first_name}?</span></h2>
                <p className="sub">Answer by Saturday, 8 pm. Yes means you’d like to meet – the date can be any time in the next two weeks. {v.them.first_name} only finds out you said yes if they say yes too.</p>
                <div className="mp-actions">
                  <a className="btn" href={`${base}?answer=yes`}>Yes, I’m in</a>
                  <a className="btn btn-outline" href={`${base}?answer=no`}>Not this time</a>
                </div>
              </>
            )}
            {open && answer === 'yes' && (
              <TearForm action={bind(respond)}>
                <input type="hidden" name="answer" value="yes" />
                <h2>Great – <span className="serif-i">one last thing.</span></h2>
                <p className="sub">Shared only if you both say yes. Leave it empty and we share your email instead.</p>
                <label className="field">
                  <span>How can {v.them.first_name} reach you? (optional)</span>
                  <input type="text" name="contact" maxLength={80} placeholder="Instagram @handle or phone number" />
                </label>
                <div className="mp-actions">
                  <button className="btn" type="submit">I’m in</button>
                  <a className="btn-text" href={`${base}?answer=no`}>Changed your mind?</a>
                </div>
              </TearForm>
            )}
            {open && answer === 'no' && (
              <form action={bind(respond)}>
                <input type="hidden" name="answer" value="no" />
                <h2>No problem. <span className="serif-i">Mind telling us why?</span></h2>
                <p className="sub">{v.them.first_name} never sees this – it helps us pick your next match.</p>
                <p className="mp-note"><b>Just busy this week?</b> Say yes anyway – you plan the date together, and it can be next week too.</p>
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
                <div className="mp-actions">
                  <button className="btn" type="submit">Not this time</button>
                  <a className="btn btn-outline" href={`${base}?answer=yes`}>Yes, I’m in after all</a>
                </div>
              </form>
            )}
            {v.status === 'proposed' && !v.expired && v.myAnswer === 'yes' && (
              <div className="mp-state">
                <p className="eyebrow">You said yes</p>
                <p style={{ margin: 0 }}>Now it’s {v.them.first_name}’s turn. We’ll email you as soon as they answer.</p>
              </div>
            )}
            {v.expired && (
              <div className="mp-state"><p className="eyebrow">Expired</p><p style={{ margin: 0 }}>This match ran out of time. New match next Thursday at 7 pm.</p></div>
            )}
            {v.status === 'declined' && (
              <div className="mp-state">
                <p className="eyebrow">Not this time</p>
                <p style={{ margin: 0 }}>No hard feelings – new match next Thursday at 7 pm. Busy for a while? You can pause matching on your profile.</p>
              </div>
            )}
            {date && (
              <div className="mp-state">
                <p className="eyebrow">It’s a date</p>
                <h2 style={{ margin: 0 }}>You both <span className="serif-i">said yes.</span></h2>
                {v.theirContact
                  ? <><p style={{ margin: '16px 0 0' }}>Reach {v.them.first_name} here:</p><span className="mp-contact">{v.theirContact}</span></>
                  : <p style={{ margin: '16px 0 0' }}>{v.them.first_name} didn’t leave a contact, but yours has been shared – expect a message.</p>}
                <p style={{ margin: '16px 0 0', color: 'var(--ink-soft)', fontSize: 15 }}>Find a time this week or next – you’ll skip next Thursday’s drop so there’s room for this date. Meet somewhere public and tell a friend where you’ll be.</p>
              </div>
            )}
          </div>
        )}

        {date && v.them && (
          <div className="mp-panel" id="feedback">
            <h2>After the date: <span className="serif-i">how was it?</span></h2>
            {thanks === 'feedback' ? <p className="form-msg ok" style={ok}>Thanks – that helps a lot.</p> : <p className="sub">Private – only the Filum team sees this.</p>}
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
                <span>Anything else? (optional)</span>
                <textarea name="note" maxLength={500} />
              </label>
              <label className="field">
                <span>Did anything feel off or make you uncomfortable? (optional)</span>
                <textarea name="off" maxLength={2000} placeholder="We take every report seriously." />
              </label>
              <button className="btn" type="submit">{v.myFeedback ? 'Update feedback' : 'Send feedback'}</button>
            </form>
          </div>
        )}

        <div className="mp-foot">
          <a className="btn btn-outline" href="/account">To my profile</a>
          <a className="btn-text" href={`${base}?report=1#report`}>Report a problem</a>
        </div>
        {(showReport || thanks === 'report') && (
          <div className="mp-report" id="report">
            {thanks === 'report' ? (
              <><h3>Thanks for telling us.</h3><p style={{ margin: 0 }}>We’ll look into it and get back to you by email.</p></>
            ) : (
              <form action={bind(report)}>
                <h3>Report a problem</h3>
                <p className="sub" style={{ margin: '0 0 16px', color: 'var(--ink-soft)' }}>Only the Filum team sees this. We read every report.</p>
                <label className="field">
                  <span>What happened?</span>
                  <textarea name="message" required maxLength={2000} />
                </label>
                <div className="mp-actions">
                  <button className="btn" type="submit">Send report</button>
                  <a className="btn-text" href={base}>Cancel</a>
                </div>
              </form>
            )}
          </div>
        )}
      </div>
    </AppShell>
  );
}
