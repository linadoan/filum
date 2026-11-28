import { notFound, redirect } from 'next/navigation';
import AppShell from '@/components/AppShell';
import { supabaseAdmin, supabaseServer } from '@/lib/supabase/server';
import { computeMatches, saveDrop, sendMatchEmails, sendTestEmail } from './matching';

export const dynamic = 'force-dynamic';

type Row = { gender: string; university: string | null; verified_via: string; long_answers: unknown; created_at: string; source?: string | null; heard_from?: string | null; paused?: boolean };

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
  const rows = (data || []) as Row[];

  const total = rows.length;
  const pct = (n: number) => (total ? Math.round((n / total) * 100) : 0);
  const women = rows.filter((r) => r.gender === 'woman').length;
  const invited = rows.filter((r) => r.verified_via === 'invite').length;
  const withLong = rows.filter((r) => r.long_answers && Object.keys(r.long_answers as object).length > 0).length;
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
  if (matching?.alreadySaved) {
    const { count } = await supabaseAdmin().from('matches').select('id', { count: 'exact', head: true }).eq('week', matching.week).is('emailed_at', null);
    unsent = count || 0;
  }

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
      <div className="stats">
        <div className="stat"><b>{total}</b>Sign-ups</div>
        <div className="stat"><b>{lastWeek}</b>Last 7 days</div>
        <div className="stat"><b>{pct(women)}%</b>Women (goal ≥ 35–40%)</div>
        <div className="stat"><b>{pct(withLong)}%</b>Long questionnaire</div>
        <div className="stat"><b>{invited}</b>Joined via invite</div>
      </div>
      <h2 className="h3">Where they came from</h2>
      <p style={{ margin: '0 0 16px', color: 'var(--ink-soft)' }}>
        Link: findfilum.com/?src=tiktok, ?src=insta, ?src=lmu-flyer … (first visit counts). Self-reported: “How did you hear about us?”. {paused} paused.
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
            Drop on <b>{matching.week}</b> · {matching.result.pairs.length} pairs · {matching.result.unmatched.length} unmatched ·{' '}
            {matching.result.candidateEdges} possible pairs after filters
          </p>
          {matching.alreadySaved > 0 ? (
            <>
              <p className="form-msg">Saved: {matching.alreadySaved} pairs for this week · {matching.alreadySaved - unsent} emailed. The preview below shows what a re-run would give.</p>
              {unsent > 0 && (
                <form action={sendMatchEmails}>
                  <button className="btn" type="submit">Send match emails ({unsent * 2} people)</button>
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
    </AppShell>
  );
}
