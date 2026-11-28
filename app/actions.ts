'use server';

import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { supabaseServer } from '@/lib/supabase/server';
import { isStudentEmail, studentInstitution } from '@/lib/domains';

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
export async function joinWaitlist(prev: JoinState, formData: FormData): Promise<JoinState> {
  try {
    return await join(prev, formData);
  } catch (e) {
    console.error('[joinWaitlist]', e);
    return { status: 'error', message: 'Something went wrong on our side. Please try again in a moment.' };
  }
}

async function join(_prev: JoinState, formData: FormData): Promise<JoinState> {
  const email = String(formData.get('email') || '').trim().toLowerCase();
  const invite = String(formData.get('invite') || '').trim().toUpperCase();
  if (!EMAIL_RE.test(email)) return { status: 'error', message: 'Please enter a valid email address.' };

  const supabase = await supabaseServer();
  const student = isStudentEmail(email);

  if (!student) {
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
      data: student ? {} : { invite_code: invite },
    },
  });
  if (error) {
    console.error('[joinWaitlist] signInWithOtp', error.status, error.code, error.message);
    return { status: 'error', email, message: 'We could not send the email. Please try again in a minute.' };
  }
  return { status: 'sent', email };
}

export type ProfileState = { error?: string };

const GENDERS = ['woman', 'man', 'non-binary'];
const LOOKING = ['relationship', 'open', 'casual'];

/** Short questionnaire (required). Creates the profile and the member's invite codes. */
export async function saveProfile(_prev: ProfileState, formData: FormData): Promise<ProfileState> {
  const supabase = await supabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user?.email) redirect('/');

  const firstName = String(formData.get('first_name') || '').trim();
  const age = Number(formData.get('age'));
  const gender = String(formData.get('gender') || '');
  const interestedIn = formData.getAll('interested_in').map(String).filter((g) => GENDERS.includes(g));
  const lookingFor = String(formData.get('looking_for') || '');
  const consent = formData.get('consent') === 'on';

  if (!firstName || firstName.length > 60) return { error: 'Please enter your first name.' };
  if (!Number.isInteger(age) || age < 18 || age > 35) return { error: 'Filum is for people aged 18 to 35.' };
  if (!GENDERS.includes(gender)) return { error: 'Please choose your gender.' };
  if (interestedIn.length === 0) return { error: 'Please choose who you want to date.' };
  if (!LOOKING.includes(lookingFor)) return { error: 'Please tell us what you are looking for.' };
  if (!consent) return { error: 'We need your consent to use these answers for matching.' };

  const institution = studentInstitution(user.email);
  let verifiedVia: 'student_email' | 'invite' = 'student_email';
  if (!institution) {
    const code = String(user.user_metadata?.invite_code || '');
    const { data: ok } = await supabase.rpc('redeem_invite', { p_code: code });
    if (!ok) return { error: 'Your invite code could not be redeemed. Ask your friend for a new one.' };
    verifiedVia = 'invite';
  }

  const { error } = await supabase.from('profiles').insert({
    id: user.id,
    email: user.email,
    first_name: firstName,
    age,
    gender,
    interested_in: interestedIn,
    looking_for: lookingFor,
    university: institution,
    verified_via: verifiedVia,
    sensitive_consent_at: new Date().toISOString(),
  });
  if (error && error.code !== '23505') return { error: 'Saving failed. Please try again.' };

  await supabase.rpc('ensure_my_invites');
  redirect('/onboarding');
}

/** Long questionnaire (optional). */
export async function saveLongAnswers(_prev: ProfileState, formData: FormData): Promise<ProfileState> {
  const supabase = await supabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/');

  const keys = ['values', 'hobbies', 'weekend', 'type', 'dealbreakers', 'smoking', 'going_out', 'first_date'];
  const answers: Record<string, string> = {};
  for (const k of keys) {
    const v = String(formData.get(k) || '').trim().slice(0, 1000);
    if (v) answers[k] = v;
  }
  const { error } = await supabase
    .from('profiles')
    .update({ long_answers: answers, updated_at: new Date().toISOString() })
    .eq('id', user.id);
  if (error) return { error: 'Saving failed. Please try again.' };
  redirect('/onboarding?long=done');
}

export async function signOut() {
  const supabase = await supabaseServer();
  await supabase.auth.signOut();
  redirect('/');
}
