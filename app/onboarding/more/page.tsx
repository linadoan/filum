import { redirect } from 'next/navigation';
import AppShell from '@/components/AppShell';
import LongForm from '@/components/LongForm';
import { supabaseServer } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

export default async function More() {
  const supabase = await supabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/#waitlist');
  const { data: profile } = await supabase.from('profiles').select('long_answers').eq('id', user.id).maybeSingle();
  if (!profile) redirect('/onboarding');

  return (
    <AppShell>
      <div className="card">
        <a href="/account" className="back">← My profile</a>
        <p className="eyebrow">Step 2 of 2</p>
        <h1 className="h2" style={{ fontSize: 40, lineHeight: '48px', marginBottom: 16 }}>
          A little <span className="serif-i">more about you.</span>
        </h1>
        <p className="lead" style={{ margin: '0 0 32px' }}>The essentials take about four minutes – that’s what we match you on. Want even better matches? Go deeper at the end.</p>
        <LongForm initial={(profile.long_answers as Record<string, string | string[]>) || {}} />
      </div>
    </AppShell>
  );
}
