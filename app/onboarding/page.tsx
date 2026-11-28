import { redirect } from 'next/navigation';
import AppShell from '@/components/AppShell';
import ProfileForm from '@/components/ProfileForm';
import { supabaseServer } from '@/lib/supabase/server';
import { signOut } from '@/app/actions';

export const dynamic = 'force-dynamic';

export default async function Onboarding({ searchParams }: { searchParams: Promise<{ long?: string }> }) {
  const { long } = await searchParams;
  const supabase = await supabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/#waitlist');

  const { data: profile, error: profileError } = await supabase.from('profiles').select('first_name, long_answers').eq('id', user.id).maybeSingle();
  if (profileError) console.error('[onboarding] select profile', profileError.code, profileError.message);

  if (!profile) {
    return (
      <AppShell>
        <div className="card">
          <p className="eyebrow">Step 1 of 2</p>
          <h1 className="h2" style={{ fontSize: 40, lineHeight: '48px', marginBottom: 32 }}>
            Tell us <span className="serif-i">about you.</span>
          </h1>
          <ProfileForm />
        </div>
      </AppShell>
    );
  }

  const { data: invites } = await supabase.rpc('ensure_my_invites');
  const hasLong = !!profile.long_answers && Object.keys(profile.long_answers as object).length > 0;

  return (
    <AppShell>
      <div className="card">
        <p className="eyebrow">You’re on the list</p>
        <h1 className="h2" style={{ fontSize: 40, lineHeight: '48px' }}>
          Welcome, <span className="serif-i">{profile.first_name}.</span>
        </h1>
        <p className="lead" style={{ marginTop: 16 }}>We’ll email you before the first Thursday drop.</p>

        {long === 'done' && <p className="form-msg ok" style={{ textAlign: 'left', margin: '16px 0 0' }}>Thanks – your extra answers are saved.</p>}

        <h2 className="h3" style={{ marginTop: 40 }}>Your two invites</h2>
        <p style={{ margin: 0, color: 'var(--ink-soft)' }}>Give these to friends without a student email. Each code works once.</p>
        <div className="codes">
          {(invites || []).map((i: { code: string; redeemed_by: string | null }) => (
            <span key={i.code} className={`code ${i.redeemed_by ? 'used' : ''}`}>{i.code}</span>
          ))}
        </div>

        <h2 className="h3" style={{ marginTop: 40 }}>Better matches?</h2>
        <p style={{ margin: '0 0 24px', color: 'var(--ink-soft)' }}>
          {hasLong ? 'You can update your extra answers any time.' : 'Two minutes of tapping, a much more accurate first match.'}
        </p>
        <a className="btn" href="/onboarding/more">{hasLong ? 'Edit my answers' : 'Answer a few more questions'}</a>

        <form action={signOut} style={{ marginTop: 40 }}>
          <button type="submit" style={{ background: 'none', border: 0, padding: 0, color: 'var(--ink-soft)', textDecoration: 'underline', font: 'inherit' }}>Sign out</button>
        </form>
      </div>
    </AppShell>
  );
}
