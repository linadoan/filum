import { NextResponse } from 'next/server';
import { supabaseServer } from '@/lib/supabase/server';

// Sign in with the code from the email – keeps the session in the browser where the email was typed
// (a link opened from the Gmail/Outlook app would land in their in-app browser instead).
export async function POST(request: Request) {
  const { email, code } = await request.json().catch(() => ({}));
  const token = String(code || '').replace(/\D/g, '');
  if (!email || token.length < 6) return NextResponse.json({ ok: false, message: 'Please enter the code from the email.' });
  const supabase = await supabaseServer();
  const { error } = await supabase.auth.verifyOtp({ email: String(email).trim().toLowerCase(), token, type: 'email' });
  if (error) {
    console.error('[verify]', error.code, error.message);
    return NextResponse.json({ ok: false, message: 'That code didn’t work. Check it or request a new email.' });
  }
  return NextResponse.json({ ok: true });
}
