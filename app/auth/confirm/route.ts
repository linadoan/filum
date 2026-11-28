import { NextResponse, type NextRequest } from 'next/server';
import type { EmailOtpType } from '@supabase/supabase-js';
import { supabaseServer } from '@/lib/supabase/server';

// Email link target: verifies the token from the email directly.
// Works even if the link is opened in a different browser or app than the one used to sign up.
export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const tokenHash = searchParams.get('token_hash');
  const type = (searchParams.get('type') || 'email') as EmailOtpType;
  const next = searchParams.get('next') || '/onboarding';
  const safeNext = next.startsWith('/') ? next : '/onboarding';

  if (tokenHash) {
    const supabase = await supabaseServer();
    const { error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type });
    if (!error) return NextResponse.redirect(`${origin}${safeNext}`);
    console.error('[auth/confirm]', error.code, error.message);
  }
  return NextResponse.redirect(`${origin}/?auth=failed#waitlist`);
}
