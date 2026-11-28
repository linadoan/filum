import Landing from '@/components/Landing';
import { supabaseAdmin, supabaseServer } from '@/lib/supabase/server';
import { isTeam } from '@/lib/team';

export const dynamic = 'force-dynamic';

export default async function Home() {
  const supabase = await supabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  let member: { name: string | null } | null = null;
  if (user) {
    const { data } = await supabase.from('profiles').select('first_name').eq('id', user.id).maybeSingle();
    member = { name: data?.first_name ?? null };
  }
  // Social proof: only shown once it's a number worth showing.
  let waiting: number | null = null;
  try {
    const { data } = await supabaseAdmin().from('profiles').select('email');
    const n = (data || []).filter((p) => !isTeam(p.email)).length;
    waiting = n >= 30 ? n : null;
  } catch { /* counter is optional */ }
  return <Landing member={member} waiting={waiting} />;
}
