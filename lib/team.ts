import 'server-only';

/** Admins and @findfilum.com accounts: left out of stats and matching so they don't skew anything. */
export function isTeam(email: string | null | undefined) {
  const e = (email || '').toLowerCase();
  const admins = (process.env.ADMIN_EMAILS || '').split(',').map((x) => x.trim().toLowerCase()).filter(Boolean);
  return admins.includes(e) || e.endsWith('@findfilum.com');
}
