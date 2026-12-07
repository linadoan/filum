import type { Metadata } from 'next';
import Landing from '@/components/Landing';
import { SITE_URL, homeJsonLd } from '@/lib/site';
import { supabaseAdmin, supabaseServer } from '@/lib/supabase/server';
import { isTeam } from '@/lib/team';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = { alternates: { canonical: `${SITE_URL}/` } };

// Escape '<' so the JSON can never close the script tag.
const jsonLd = JSON.stringify(homeJsonLd()).replace(/</g, '\\u003c');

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
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd }} />
      <Landing member={member} waiting={waiting} />
    </>
  );
}
