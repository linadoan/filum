import { redirect } from 'next/navigation';
import AppShell from '@/components/AppShell';
import ProfileForm, { type Basics } from '@/components/ProfileForm';
import { supabaseServer } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

export default async function EditBasics() {
  const supabase = await supabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/#waitlist');
  const { data: profile } = await supabase.from('profiles').select('first_name, age, gender, interested_in, looking_for').eq('id', user.id).maybeSingle();
  if (!profile) redirect('/onboarding');
  return (
    <AppShell>
      <div className="card">
        <a href="/account" className="back">← My profile</a>
        <h1 className="h2" style={{ fontSize: 40, lineHeight: '48px', marginBottom: 32 }}>Edit <span className="serif-i">the basics.</span></h1>
        <ProfileForm initial={profile as Basics} />
      </div>
    </AppShell>
  );
}
