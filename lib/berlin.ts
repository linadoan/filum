/** ISO timestamp for a wall-clock time in Munich (handles summer/winter time). */
export function berlinTime(date: string, hhmm: string): string {
  const guess = new Date(`${date}T${hhmm}:00Z`);
  const off = new Intl.DateTimeFormat('en-US', { timeZone: 'Europe/Berlin', timeZoneName: 'shortOffset' })
    .formatToParts(guess).find((p) => p.type === 'timeZoneName')?.value || 'GMT+1';
  const h = Number(off.replace('GMT', '') || 0);
  return new Date(guess.getTime() - h * 3600e3).toISOString();
}

export const addDays = (date: string, n: number) => new Date(new Date(date + 'T12:00:00Z').getTime() + n * 864e5).toISOString().slice(0, 10);
