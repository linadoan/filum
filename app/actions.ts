'use server';

import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { supabaseAdmin, supabaseServer } from '@/lib/supabase/server';
import { HEARD_FROM, cleanSource } from '@/lib/sources';
import { studentInstitution } from '@/lib/domains';
import { DIMENSIONS, ESSENTIALS, STATEMENTS, impKey } from '@/lib/questions';

export type ProfileState = { error?: string };

const GENDERS = ['woman', 'man', 'non-binary'];
const LOOKING = ['relationship', 'open', 'casual'];
const LANGS = ['en', 'de'];
const langsFrom = (fd: FormData) => [...new Set(fd.getAll('languages').map(String).filter((l) => LANGS.includes(l)))];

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
  const languages = langsFrom(formData);
  const consent = formData.get('consent') === 'on';

  if (!firstName || firstName.length > 60) return { error: 'Please enter your first name.' };
  if (!Number.isInteger(age) || age < 18 || age > 35) return { error: 'Filum is for people aged 18 to 35.' };
  if (!GENDERS.includes(gender)) return { error: 'Please choose your gender.' };
  if (interestedIn.length === 0) return { error: 'Please choose who you want to date.' };
  if (!LOOKING.includes(lookingFor)) return { error: 'Please tell us what you are looking for.' };
  if (languages.length === 0) return { error: 'Please choose at least one language you’re comfortable dating in.' };
  if (!consent) return { error: 'We need your consent to use these answers for matching.' };

  const institution = studentInstitution(user.email);
  let verifiedVia: 'student_email' | 'invite' = 'student_email';
  if (!institution) {
    const code = String(user.user_metadata?.invite_code || '');
    const { data: ok } = await supabase.rpc('redeem_invite', { p_code: code });
    if (!ok) return { error: 'Your invite code could not be redeemed. Ask your friend for a new one.' };
    verifiedVia = 'invite';
  }

  const heard = String(formData.get('heard_from') || '');
  const extra = { source: cleanSource(user.user_metadata?.source), heard_from: HEARD_FROM.includes(heard) ? heard : null, languages };
  const base = {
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
  };
  let { error } = await supabase.from('profiles').insert({ ...base, ...extra });
  // Tracking/language columns missing (migration 0006/0012 not run yet): save without them rather than block sign-up.
  if (error && (error.code === 'PGRST204' || error.code === '42703')) ({ error } = await supabase.from('profiles').insert(base));
  if (error && error.code !== '23505') {
    console.error('[saveProfile] insert', error.code, error.message, error.details);
    return { error: `Saving failed (${error.code || 'unknown'}). Please try again.` };
  }

  await supabase.rpc('ensure_my_invites');
  redirect('/onboarding/more');
}

/** Questionnaire: essentials (required) + go deeper (optional). */
export async function saveLongAnswers(_prev: ProfileState, formData: FormData): Promise<ProfileState> {
  const supabase = await supabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/');

  const answers: Record<string, string | string[]> = {};
  for (const q of ESSENTIALS) {
    if (q.type === 'single') {
      const v = String(formData.get(q.key) || '');
      if (q.options!.includes(v)) answers[q.key] = v;
    } else if (q.type === 'multi') {
      const vs = [...new Set(formData.getAll(q.key).map(String))].filter((v) => q.options!.includes(v)).slice(0, q.max || 99);
      if (q.min && vs.length < q.min) return { error: `${q.label} – please pick at least ${q.min}.` };
      if (vs.length) answers[q.key] = vs;
    } else if (q.type === 'range') {
      const a = Number(formData.get('age_min')), b = Number(formData.get('age_max'));
      if (a >= 18 && b <= 35 && a <= b) answers[q.key] = [String(a), String(b)];
    }
    if (q.required && !answers[q.key]) return { error: `Please answer: ${q.label}` };
  }
  for (const s of STATEMENTS) {
    const v = String(formData.get(s.key) || '');
    if (['1', '2', '3', '4', '5'].includes(v)) answers[s.key] = v;
    else if (s.core) return { error: `Please answer every statement in the essentials (missing: “${s.text}”).` };
  }
  for (const d of DIMENSIONS) {
    const v = String(formData.get(impKey(d.key)) || '');
    if (['1', '2', '3'].includes(v)) answers[impKey(d.key)] = v;
  }

  const { error } = await supabase
    .from('profiles')
    .update({ long_answers: answers, updated_at: new Date().toISOString() })
    .eq('id', user.id);
  if (error) {
    console.error('[saveLongAnswers] update', error.code, error.message);
    return { error: `Saving failed (${error.code || 'unknown'}). Please try again.` };
  }
  redirect('/account?long=done');
}

/** Edit the short questionnaire from the account page. */
export async function updateProfile(_prev: ProfileState, formData: FormData): Promise<ProfileState> {
  const supabase = await supabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/');
  const firstName = String(formData.get('first_name') || '').trim();
  const age = Number(formData.get('age'));
  const gender = String(formData.get('gender') || '');
  const interestedIn = formData.getAll('interested_in').map(String).filter((g) => GENDERS.includes(g));
  const lookingFor = String(formData.get('looking_for') || '');
  const languages = langsFrom(formData);
  if (!firstName || firstName.length > 60) return { error: 'Please enter your first name.' };
  if (!Number.isInteger(age) || age < 18 || age > 35) return { error: 'Filum is for people aged 18 to 35.' };
  if (!GENDERS.includes(gender)) return { error: 'Please choose your gender.' };
  if (interestedIn.length === 0) return { error: 'Please choose who you want to date.' };
  if (!LOOKING.includes(lookingFor)) return { error: 'Please tell us what you are looking for.' };
  if (languages.length === 0) return { error: 'Please choose at least one language you’re comfortable dating in.' };
  const fields = { first_name: firstName, age, gender, interested_in: interestedIn, looking_for: lookingFor, updated_at: new Date().toISOString() };
  let { error } = await supabase.from('profiles').update({ ...fields, languages }).eq('id', user.id);
  // Language column missing (migration 0012 not run yet): save the rest.
  if (error && (error.code === 'PGRST204' || error.code === '42703')) ({ error } = await supabase.from('profiles').update(fields).eq('id', user.id));
  if (error) {
    console.error('[updateProfile]', error.code, error.message);
    return { error: `Saving failed (${error.code || 'unknown'}). Please try again.` };
  }
  redirect('/account?saved=1');
}

/** Pause or resume weekly matching. */
export async function setPaused(formData: FormData) {
  const supabase = await supabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/');
  const { error } = await supabase.from('profiles').update({ paused: formData.get('paused') === 'true' }).eq('id', user.id);
  if (error) console.error('[setPaused]', error.code, error.message);
  revalidatePath('/account');
}

/** Delete the account and all its data (profile, invites, matches cascade). */
export async function deleteAccount(formData: FormData) {
  if (formData.get('confirm') !== 'on') redirect('/account');
  const supabase = await supabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/');
  const { error } = await supabaseAdmin().auth.admin.deleteUser(user.id);
  if (error) {
    console.error('[deleteAccount]', error.message);
    redirect('/account?error=delete');
  }
  await supabase.auth.signOut();
  redirect('/?deleted=1');
}

export async function signOut() {
  const supabase = await supabaseServer();
  await supabase.auth.signOut();
  redirect('/');
}
