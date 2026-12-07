import { notFound, redirect } from 'next/navigation';
import { hasEssentials } from '@/lib/questions';
import AppShell from '@/components/AppShell';
import { supabaseAdmin, supabaseServer } from '@/lib/supabase/server';
import { isTeam } from '@/lib/team';
import { setupChecks } from '@/lib/setup-check';
import { broadcastCount, computeMatches, deleteDrop, dropTimes, markReportHandled, saveDrop, sendBroadcast, sendFeedbackEmails, sendMatchEmails, sendTestEmail } from './matching';

export const dynamic = 'force-dynamic';
export const maxDuration = 300; // sending a drop can take a few minutes

type Row = { email: string; gender: string; university: string | null; verified_via: string; long_answers: unknown; created_at: string; source?: string | null; heard_from?: string | null; paused?: boolean };

export default async function Admin() {
  const supabase = await supabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/#waitlist');
  const admins = (process.env.ADMIN_EMAILS || '').split(',').map((e) => e.trim().toLowerCase()).filter(Boolean);
  if (!user.email || !admins.includes(user.email.toLowerCase())) notFound();

  const { data, error } = await supabaseAdmin()
    .from('profiles')
    .select('*')
    .order('created_at', { ascending: false });
  const all = (data || []) as Row[];
  const rows = all.filter((r) => !isTeam(r.email));
  const team = all.length - rows.length;

  const total = rows.length;
  const pct = (n: number) => (total ? Math.round((n / total) * 100) : 0);
  const women = rows.filter((r) => r.gender === 'woman').length;
  const invited = rows.filter((r) => r.verified_via === 'invite').length;
  const withLong = rows.filter((r) => hasEssentials(r.long_answers as Record<string, unknown> | null)).length;
  const lastWeek = rows.filter((r) => Date.now() - new Date(r.created_at).getTime() < 7 * 864e5).length;

  const byUni = new Map<string, number>();
  rows.forEach((r) => {
    const k = r.verified_via === 'invite' ? 'Invited' : r.university || 'Other';
    byUni.set(k, (byUni.get(k) || 0) + 1);
  });

  let matching: Awaited<ReturnType<typeof computeMatches>> | null = null;
  let matchErr = '';
  try { matching = await computeMatches(); } catch (e) { matchErr = (e as Error).message; }
  let unsent = 0;
  type Saved = { id: string; week: string; user_a: string; user_b: string; score: number; status: string; a_response: string | null; b_response: string | null; a_feedback: { met?: string; again?: string } | null; b_feedback: { met?: string; again?: string } | null; emailed_at: string | null; feedback_emailed_at: string | null };
  const { data: savedRows } = await supabaseAdmin().from('matches').select('*').order('week', { ascending: false });
  const saved = (savedRows || []) as Saved[];
  if (matching?.alreadySaved) unsent = saved.filter((m) => m.week === matching!.week && !m.emailed_at).length;
  const thisWeek = saved.filter((m) => m.week === matching?.week);
  const feedbackDue = saved.filter((m) => ['confirmed', 'met'].includes(m.status) && m.week < (matching?.week || '') && !m.feedback_emailed_at).length;
  const weeks = [...new Set(saved.map((m) => m.week))];
  const { data: reportRows } = await supabaseAdmin().from('reports').select('*').order('created_at', { ascending: false });
  const reports = (reportRows || []) as { id: string; match_id: string; reporter: string; reported: string; message: string; handled: boolean; created_at: string }[];
  const name = (id: string) => (matching?.names[id] || id.slice(0, 8));
  const times = matching ? await dropTimes(matching.week) : null;
  const fmt = (iso: string) => new Date(iso).toLocaleString('de-DE', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Berlin' });
  let unmatchedOpen = 0;
  if (matching?.alreadySaved) {
    const { count } = await supabaseAdmin().from('drop_unmatched').select('user_id', { count: 'exact', head: true }).eq('week', matching.week).is('emailed_at', null);
    unmatchedOpen = count || 0;
  }
  const [audAll, audNoLong] = await Promise.all([broadcastCount('all'), broadcastCount('no_long')]);
  const checks = await setupChecks().catch(() => []);
  const failing = checks.filter((c) => !c.ok);
  const ans = (v: string | null) => (v === 'yes' ? '✓' : v === 'no' ? '✗' : '…');

  const count = (key: (r: Row) => string) => {
    const m = new Map<string, number>();
    rows.forEach((r) => m.set(key(r), (m.get(key(r)) || 0) + 1));
    return [...m.entries()].sort((a, b) => b[1] - a[1]);
  };
  const bySource = count((r) => r.source || '(no link)');
  const byHeard = count((r) => r.heard_from || '(not answered)');
  const paused = rows.filter((r) => r.paused).length;

  return (
    <AppShell>
      <p className="eyebrow">Admin</p>
      <h1 className="h2" style={{ fontSize: 40, lineHeight: '48px' }}>Waitlist</h1>
      {error && <p className="form-msg err">Could not load data: {error.message}</p>}
      <details className="match-card" open={failing.length > 0} style={{ marginBottom: 32 }}>
        <summary style={{ cursor: 'pointer', fontWeight: 600 }}>
          Setup check: {failing.length === 0 ? 'all good ✓' : `${failing.length} to fix`}
        </summary>
        <ul style={{ margin: '16px 0 0', paddingLeft: 20 }}>
          {checks.map((c) => (
            <li key={c.name} style={{ marginBottom: 6, color: c.ok ? 'var(--petrol)' : 'var(--red-light)' }}>
              {c.ok ? '✓' : '✗'} {c.name}{!c.ok && c.fix ? <span style={{ color: 'var(--ink-soft)' }}> – run {c.fix}</span> : null}
            </li>
          ))}
        </ul>
        {failing.length > 0 && <p style={{ margin: '12px 0 0', fontSize: 14, color: 'var(--ink-soft)' }}>The SQL files are in the GitHub repo under supabase/migrations – open one, copy everything, run it in the Supabase SQL Editor. Running a file twice does no harm.</p>}
      </details>
      <div className="stats">
        <div className="stat"><b>{total}</b>Sign-ups</div>
        <div className="stat"><b>{lastWeek}</b>Last 7 days</div>
        <div className="stat"><b>{pct(women)}%</b>Women (goal ≥ 35–40%)</div>
        <div className="stat"><b>{pct(withLong)}%</b>Questionnaire done</div>
        <div className="stat"><b>{invited}</b>Joined via invite</div>
      </div>
      <h2 className="h3">Where they came from</h2>
      <p style={{ margin: '0 0 16px', color: 'var(--ink-soft)' }}>
        Links: findfilum.com/insta, /tiktok, /whatsapp, /jodel, /story, /bio, /flyer-lmu (any /flyer-…), /r-anything – or ?src=… (the page they signed up on counts). Self-reported: “How did you hear about us?”. {paused} paused. {team} team account(s) left out of all numbers and matching.
      </p>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 24, marginBottom: 32 }}>
        <table className="data">
          <thead><tr><th>Link (?src=)</th><th>Sign-ups</th></tr></thead>
          <tbody>{bySource.map(([k, n]) => <tr key={k}><td>{k}</td><td>{n} · {pct(n)}%</td></tr>)}</tbody>
        </table>
        <table className="data">
          <thead><tr><th>Heard from</th><th>Sign-ups</th></tr></thead>
          <tbody>{byHeard.map(([k, n]) => <tr key={k}><td>{k}</td><td>{n} · {pct(n)}%</td></tr>)}</tbody>
        </table>
      </div>
      <h2 className="h3">By university</h2>
      <table className="data">
        <thead><tr><th>University</th><th>Sign-ups</th><th>Share</th></tr></thead>
        <tbody>
          {[...byUni.entries()].sort((a, b) => b[1] - a[1]).map(([k, n]) => (
            <tr key={k}><td>{k}</td><td>{n}</td><td>{pct(n)}%</td></tr>
          ))}
        </tbody>
      </table>

      <h2 className="h3" style={{ marginTop: 48 }}>Matching preview</h2>
      {matchErr && <p className="form-msg err">Matching failed: {matchErr} (migration 0004 run?)</p>}
      {matching && (
        <>
          <p>
            Batch N{String((weeks.indexOf(matching.week) >= 0 ? [...weeks].sort().indexOf(matching.week) : weeks.length) + 1).padStart(2, '0')} · drop on <b>{matching.week}</b> · {matching.result.pairs.length} pairs · {matching.result.unmatched.length} unmatched ·{' '}
            {matching.result.candidateEdges} possible pairs after filters · {matching.resting} skipping this drop (date from last week)
          </p>
          {matching.alreadySaved > 0 ? (
            <>
              <p className="form-msg">Saved: {matching.alreadySaved} pairs for this week · {matching.alreadySaved - unsent} emailed. The preview below shows what a re-run would give.</p>
              {(unsent > 0 || unmatchedOpen > 0) && times && (
                <form action={sendMatchEmails}>
                  <p style={{ margin: '0 0 12px', color: 'var(--ink-soft)', fontSize: 14 }}>
                    Matches + “no match” notes go out <b>{new Date(times.dropAt).getTime() > Date.now() ? fmt(times.dropAt) : 'right away'}</b>, reminder for non-answerers {fmt(times.reminderAt)} (cancelled when they answer). Best pressed between Tue 18:00 and Thu 19:00 (Mon 19:00–Tue 18:00 works, but without the Friday reminder).
                  </p>
                  <label className="check" style={{ marginTop: 8 }}><input type="checkbox" name="now" /><span>Send right now instead (for testing – no Friday reminder)</span></label>
                  <button className="btn" type="submit">Schedule drop emails ({unsent * 2} matched · {unmatchedOpen} without match)</button>
                </form>
              )}
            </>
          ) : (
            matching.result.pairs.length > 0 && (
              <form action={saveDrop}>
                <button className="btn" type="submit">Save as this week’s drop</button>
              </form>
            )
          )}
          <form action={sendTestEmail} style={{ margin: '12px 0' }}>
            <button className="btn btn-sm" type="submit">Send test email to me</button>
          </form>
          <table className="data">
            <thead><tr><th>Pair</th><th>Score</th><th>Why</th><th>Starter</th></tr></thead>
            <tbody>
              {matching.result.pairs.map((p) => (
                <tr key={p.a + p.b}>
                  <td>{matching!.names[p.a]} × {matching!.names[p.b]}</td>
                  <td>{p.score}</td>
                  <td>{p.reasons.join(' ')}</td>
                  <td>{p.starter}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {matching.result.unmatched.length > 0 && (
            <p>Unmatched: {matching.result.unmatched.map((id) => matching!.names[id]).join(' · ')}</p>
          )}
        </>
      )}

      {thisWeek.length > 0 && (
        <>
          <h2 className="h3" style={{ marginTop: 48 }}>This week’s answers</h2>
          <p>{thisWeek.filter((m) => m.status === 'confirmed' || m.status === 'met').length} dates · {thisWeek.filter((m) => m.status === 'declined').length} declined · {thisWeek.filter((m) => m.status === 'proposed').length} waiting</p>
          <table className="data">
            <thead><tr><th>Pair</th><th>Answers</th><th>Status</th></tr></thead>
            <tbody>{thisWeek.map((m) => <tr key={m.id}><td>{name(m.user_a)} × {name(m.user_b)}</td><td>{ans(m.a_response)} {ans(m.b_response)}</td><td>{m.status}</td></tr>)}</tbody>
          </table>
          <details style={{ marginTop: 16 }}>
            <summary className="btn-text">Delete this week’s drop (after a test)</summary>
            <form action={deleteDrop} style={{ marginTop: 12 }}>
              <label className="check"><input type="checkbox" name="confirm" /><span>Delete all {thisWeek.length} pairs of this week, their answers and feedback. Emails already sent can’t be taken back.</span></label>
              <button className="btn btn-sm btn-outline" type="submit">Delete drop</button>
            </form>
          </details>
        </>
      )}

      {(() => {
        const declines = saved.flatMap((m) => [(m as unknown as { a_decline?: { reasons?: string[] } }).a_decline, (m as unknown as { b_decline?: { reasons?: string[] } }).b_decline]).filter(Boolean);
        const tally = new Map<string, number>();
        declines.forEach((d) => (d!.reasons || []).forEach((r) => tally.set(r, (tally.get(r) || 0) + 1)));
        return declines.length > 0 && (
          <>
            <h2 className="h3" style={{ marginTop: 48 }}>Why people said no</h2>
            <table className="data">
              <thead><tr><th>Reason</th><th>Times</th></tr></thead>
              <tbody>{[...tally.entries()].sort((x, y) => y[1] - x[1]).map(([r, n]) => <tr key={r}><td>{r}</td><td>{n}</td></tr>)}</tbody>
            </table>
          </>
        );
      })()}

      <h2 className="h3" style={{ marginTop: 48 }}>Past weeks</h2>
      {feedbackDue > 0 && (
        <form action={sendFeedbackEmails} style={{ margin: '12px 0' }}>
          <button className="btn btn-sm" type="submit">Send “How was it?” emails ({feedbackDue} dates)</button>
        </form>
      )}
      <table className="data">
        <thead><tr><th>Batch</th><th>Week</th><th>Pairs</th><th>Both yes</th><th>Met</th><th>Want to see again</th></tr></thead>
        <tbody>
          {weeks.map((w) => {
            const ms = saved.filter((m) => m.week === w);
            const fbs = ms.flatMap((m) => [m.a_feedback, m.b_feedback]).filter(Boolean);
            return (
              <tr key={w}>
                <td>N{String([...weeks].sort().indexOf(w) + 1).padStart(2, '0')}</td><td>{w}</td><td>{ms.length}</td>
                <td>{ms.filter((m) => ['confirmed', 'met'].includes(m.status)).length}</td>
                <td>{ms.filter((m) => m.status === 'met').length}</td>
                <td>{fbs.filter((f) => f!.again === 'yes').length} of {fbs.length} answers</td>
              </tr>
            );
          })}
        </tbody>
      </table>

      <h2 className="h3" style={{ marginTop: 48 }}>Reports ({reports.filter((r) => !r.handled).length} open)</h2>
      {reports.length === 0 && <p style={{ color: 'var(--ink-soft)' }}>None.</p>}
      {reports.map((r) => (
        <div key={r.id} className="match-card" style={{ opacity: r.handled ? 0.5 : 1 }}>
          <p style={{ margin: 0, fontSize: 14, color: 'var(--ink-soft)' }}>
            {new Date(r.created_at).toLocaleString('de-DE')} · {name(r.reporter)} reported {name(r.reported)}
          </p>
          <p style={{ whiteSpace: 'pre-wrap' }}>{r.message}</p>
          {!r.handled && (
            <form action={markReportHandled}><input type="hidden" name="id" value={r.id} /><button className="linkbtn" type="submit">Mark handled</button></form>
          )}
        </div>
      ))}

      <h2 className="h3" style={{ marginTop: 48 }}>Email to members</h2>
      <p style={{ color: 'var(--ink-soft)', margin: '0 0 16px' }}>Goes out right away. Send a test to yourself first.</p>
      <form action={sendBroadcast} style={{ maxWidth: 640 }}>
        <label className="field"><span>Subject</span><input type="text" name="subject" required maxLength={120} placeholder="The Valentine’s Drop is on" /></label>
        <label className="field"><span>Text (empty line = new paragraph; “Hi Name,” is added)</span><textarea name="body" required rows={8} /></label>
        <fieldset className="field">
          <legend>To</legend>
          <div className="choices">
            <label className="choice"><input type="radio" name="audience" value="all" defaultChecked /> All members ({audAll})</label>
            <label className="choice"><input type="radio" name="audience" value="no_long" /> Without the new questionnaire ({audNoLong})</label>
          </div>
        </fieldset>
        <label className="check"><input type="checkbox" name="cta" defaultChecked /><span>Add a button (to the profile, or to the questionnaire for the second group)</span></label>
        <label className="check"><input type="checkbox" name="confirm" /><span>I checked the test – send it to everyone selected.</span></label>
        <div className="mp-actions">
          <button className="btn btn-outline" type="submit" name="intent" value="test">Send test to me</button>
          <button className="btn" type="submit" name="intent" value="send">Send to everyone selected</button>
        </div>
      </form>
    </AppShell>
  );
}
