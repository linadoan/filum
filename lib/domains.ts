/**
 * Student email domains of Munich universities and art schools.
 * Keep in sync with public.allowed_domains in supabase/migrations/0001_init.sql.
 * Subdomains are accepted too (e.g. anything@xyz.tum.de).
 */
export const STUDENT_DOMAINS: Record<string, string> = {
  'campus.lmu.de': 'LMU',
  'tum.de': 'TUM',
  'mytum.de': 'TUM',
  'hm.edu': 'HM',
  'stud.mwn.de': 'Akademie der Bildenden Künste / Kunsthochschulen',
  'stud.hmtm.de': 'Hochschule für Musik und Theater',
  'campus.hff-muc.de': 'HFF München',
  'stud.lrz-muenchen.de': 'Kunsthochschulen (alt)',
  'unibw.de': 'Universität der Bundeswehr München',
  'findfilum.com': 'Filum team',
};

/** Example addresses shown in the waitlist field (typed letter by letter). */
export const EXAMPLE_EMAILS = [
  'name@campus.lmu.de',
  'name@tum.de',
  'name@hm.edu',
  'name@stud.mwn.de',
  'name@stud.hmtm.de',
  'name@campus.hff-muc.de',
];

export function emailDomain(email: string): string {
  return (email.split('@')[1] || '').trim().toLowerCase();
}

/** Returns the institution label for a student email, or null. */
export function studentInstitution(email: string): string | null {
  const domain = emailDomain(email);
  if (!domain) return null;
  for (const [d, label] of Object.entries(STUDENT_DOMAINS)) {
    if (domain === d || domain.endsWith('.' + d)) return label;
  }
  return null;
}

export const isStudentEmail = (email: string) => studentInstitution(email) !== null;
