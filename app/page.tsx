import Landing from '@/components/Landing';
import { supabaseServer } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

export default async function Home() {
  const supabase = await supabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  let member: { name: string | null } | null = null;
  if (user) {
    const { data } = await supabase.from('profiles').select('first_name').eq('id', user.id).maybeSingle();
    member = { name: data?.first_name ?? null };
  }
  return <Landing member={member} />;
}
