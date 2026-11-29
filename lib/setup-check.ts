import 'server-only';
import { supabaseAdmin } from '@/lib/supabase/server';

type Check = { name: string; ok: boolean; fix?: string };

/** Probes every migration by selecting its columns (limit 0). Missing → shows the file to run. */
export async function setupChecks(): Promise<Check[]> {
  const db = supabaseAdmin();
  const probe = async (name: string, table: string, cols: string, fix: string): Promise<Check> => {
    const { error } = await db.from(table).select(cols).limit(0);
    return { name, ok: !error, fix: error ? `${fix} (${error.message})` : undefined };
  };
  const checks = await Promise.all([
    probe('Access for admin role (0008)', 'profiles', 'id', 'supabase/migrations/0008_service_role_grants.sql'),
    probe('Matches table (0004)', 'matches', 'id, week, score, reasons, starter, status', '0004_matches.sql'),
    probe('Match emails (0005)', 'matches', 'emailed_at', '0005_match_emails.sql'),
    probe('Tracking + pause (0006)', 'profiles', 'source, heard_from, paused', '0006_account.sql'),
    probe('Yes/no, contact, feedback (0007)', 'matches', 'a_response, b_response, a_contact, a_feedback, confirmed_emailed_at, feedback_emailed_at', '0007_confirm_feedback.sql'),
    probe('Reports (0007)', 'reports', 'id, message, handled', '0007_confirm_feedback.sql'),
    probe('Reasons for no (0009)', 'matches', 'a_decline, b_decline', '0009_decline_reasons.sql'),
    probe('Time of answer (0010)', 'matches', 'a_responded_at, b_responded_at', '0010_responded_at.sql'),
    probe('Reminders + no-match notes (0011)', 'drop_unmatched', 'week, user_id, emailed_at', '0011_drop_mails.sql'),
    probe('Reminder ids (0011)', 'matches', 'a_reminder_id, b_reminder_id', '0011_drop_mails.sql'),
    probe('Languages (0012)', 'profiles', 'languages', '0012_languages.sql'),
  ]);
  checks.push(
    { name: 'RESEND_API_KEY set in Vercel', ok: !!process.env.RESEND_API_KEY, fix: 'Vercel → Settings → Environment Variables, then redeploy' },
    { name: 'ADMIN_EMAILS set', ok: !!process.env.ADMIN_EMAILS, fix: 'Vercel → Settings → Environment Variables' },
  );
  return checks;
}
