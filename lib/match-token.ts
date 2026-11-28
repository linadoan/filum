import 'server-only';
import { createHmac, timingSafeEqual } from 'node:crypto';

// Personal link per member and match: /m/<matchId>.<side>.<sig>. No login needed, can't be guessed.
const key = () => process.env.MATCH_LINK_SECRET || process.env.SUPABASE_SECRET_KEY || '';
const sig = (s: string) => createHmac('sha256', key()).update(s).digest('base64url').slice(0, 22);

export type Side = 'a' | 'b';

export function matchToken(matchId: string, side: Side) {
  return `${matchId}.${side}.${sig(`${matchId}.${side}`)}`;
}

export function readToken(token: string): { matchId: string; side: Side } | null {
  const [matchId, side, s] = decodeURIComponent(token).split('.');
  if (!matchId || (side !== 'a' && side !== 'b') || !s || !key()) return null;
  const want = Buffer.from(sig(`${matchId}.${side}`)), got = Buffer.from(s);
  return want.length === got.length && timingSafeEqual(want, got) ? { matchId, side } : null;
}

export const matchUrl = (matchId: string, side: Side) =>
  `${process.env.NEXT_PUBLIC_SITE_URL || 'https://findfilum.com'}/m/${matchToken(matchId, side)}`;
