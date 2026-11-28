import 'server-only';
import { headers } from 'next/headers';
import { cleanSource } from '@/lib/sources';
import { supabaseAdmin, supabaseServer } from '@/lib/supabase/server';
import { isStudentEmail } from '@/lib/domains';

export type JoinState = { status: 'idle' | 'sent' | 'needInvite' | 'error'; message?: string; email?: string };

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

async function siteUrl() {
  if (process.env.NEXT_PUBLIC_SITE_URL) return process.env.NEXT_PUBLIC_SITE_URL;
  const h = await headers();
  const host = h.get('x-forwarded-host') || h.get('host');
  const proto = h.get('x-forwarded-proto') || 'https';
  return `${proto}://${host}`;
}

/** Waitlist sign-up: student email → magic link. Other email → needs an invite code first. */
export async function joinWaitlist(formData: FormData): Promise<JoinState> {
  try {
    return await join(formData);
  } catch (e) {
    console.error('[joinWaitlist]', e);
    return { status: 'error', message: 'Something went wrong on our side. Please try again in a moment.' };
  }
}

async function join(formData: FormData): Promise<JoinState> {
  const email = String(formData.get('email') || '').trim().toLowerCase();
  const invite = String(formData.get('invite') || '').trim().toUpperCase();
  if (!EMAIL_RE.test(email)) return { status: 'error', message: 'Please enter a valid email address.' };

  const supabase = await supabaseServer();
  const student = isStudentEmail(email);
  let member = false;
  if (!student) {
    const { data } = await supabaseAdmin().from('profiles').select('id').eq('email', email).maybeSingle();
    member = !!data;
  }

  if (formData.get('mode') === 'login' && !student && !member) {
    return { status: 'error', email, message: 'We couldn’t find an account with this email. New here? Join the waitlist instead.' };
  }

  if (!student && !member) {
    if (!invite) return { status: 'needInvite', email };
    const { data: valid, error } = await supabase.rpc('check_invite', { p_code: invite });
    if (error) {
      console.error('[joinWaitlist] check_invite', error.code, error.message);
      return { status: 'error', email, message: 'Something went wrong. Please try again.' };
    }
    if (!valid) return { status: 'needInvite', email, message: 'This invite code is not valid or has already been used.' };
  }

  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: {
      emailRedirectTo: `${await siteUrl()}/auth/callback?next=/onboarding`,
      shouldCreateUser: true,
      data: { ...(student || member ? {} : { invite_code: invite }), source: cleanSource(String(formData.get('src') || '')) },
    },
  });
  if (error) {
    console.error('[joinWaitlist] signInWithOtp', error.status, error.code, error.message);
    return { status: 'error', email, message: 'We could not send the email. Please try again in a minute.' };
  }
  return { status: 'sent', email };
}

