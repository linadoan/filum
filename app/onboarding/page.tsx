import { redirect } from 'next/navigation';
import AppShell from '@/components/AppShell';
import ProfileForm from '@/components/ProfileForm';
import { supabaseServer } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

export default async function Onboarding({ searchParams }: { searchParams: Promise<{ long?: string }> }) {
  const { long } = await searchParams;
  const supabase = await supabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/#waitlist');

  const { data: profile, error: profileError } = await supabase.from('profiles').select('id').eq('id', user.id).maybeSingle();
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

  redirect(long === 'done' ? '/account?long=done' : '/account');
}
