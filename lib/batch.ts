import 'server-only';
import { supabaseAdmin } from '@/lib/supabase/server';

/** Batch Nº = position of a drop week among all drop weeks (first drop = 1). */
export async function batchMap(): Promise<Map<string, number>> {
  const { data } = await supabaseAdmin().from('matches').select('week');
  const weeks = [...new Set((data || []).map((r) => r.week as string))].sort();
  return new Map(weeks.map((w, i) => [w, i + 1]));
}

export const batchLabel = (n: number | undefined) => `Nº ${String(n || 1).padStart(2, '0')}`;
