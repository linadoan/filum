'use client';

import { useActionState, useState } from 'react';
import { saveLongAnswers, type ProfileState } from '@/app/actions';
import { LONG_QUESTIONS } from '@/lib/questions';

type Answers = Record<string, string | string[]>;

export default function LongForm({ initial }: { initial: Answers }) {
  const [state, action, pending] = useActionState<ProfileState, FormData>(saveLongAnswers, {});
  const [picked, setPicked] = useState<Record<string, string[]>>(() => {
    const p: Record<string, string[]> = {};
    LONG_QUESTIONS.forEach((q) => {
      if (q.type === 'multi') p[q.key] = Array.isArray(initial[q.key]) ? (initial[q.key] as string[]) : [];
    });
    return p;
  });
  const range = (initial.age_range as string[] | undefined) || [];

  const toggle = (key: string, value: string, max: number) =>
    setPicked((p) => {
      const cur = p[key] || [];
      if (cur.includes(value)) return { ...p, [key]: cur.filter((v) => v !== value) };
      if (cur.length >= max) return p;
      return { ...p, [key]: [...cur, value] };
    });

  return (
    <form action={action}>
      {LONG_QUESTIONS.map((q) => (
        <fieldset key={q.key} className="field">
          <legend>
            {q.label}
            {q.hint && <em className="q-hint"> · {q.hint}</em>}
          </legend>

          {q.type === 'single' && (
            <div className="chips">
              {q.options!.map((o) => (
                <label key={o} className="chip">
                  <input type="radio" name={q.key} value={o} defaultChecked={initial[q.key] === o} />
                  <span>{o}</span>
                </label>
              ))}
            </div>
          )}

          {q.type === 'multi' && (
            <div className="chips">
              {q.options!.map((o) => {
                const on = picked[q.key]?.includes(o);
                const full = !on && (picked[q.key]?.length || 0) >= (q.max || 99);
                return (
                  <label key={o} className={`chip ${full ? 'chip-off' : ''}`}>
                    <input type="checkbox" name={q.key} value={o} checked={!!on} disabled={full} onChange={() => toggle(q.key, o, q.max || 99)} />
                    <span>{o}</span>
                  </label>
                );
              })}
            </div>
          )}

          {q.type === 'range' && (
            <div className="range-row">
              <select name="age_min" aria-label="Minimum age" defaultValue={range[0] || ''}>
                <option value="">from</option>
                {q.options!.map((a) => <option key={a} value={a}>{a}</option>)}
              </select>
              <span>to</span>
              <select name="age_max" aria-label="Maximum age" defaultValue={range[1] || ''}>
                <option value="">to</option>
                {q.options!.map((a) => <option key={a} value={a}>{a}</option>)}
              </select>
            </div>
          )}

          {q.type === 'text' && (
            <input type="text" name={q.key} maxLength={280} defaultValue={(initial[q.key] as string) || ''} className="text-in" />
          )}
        </fieldset>
      ))}
      {state.error && <p className="form-msg err" role="alert" style={{ textAlign: 'left', margin: '0 0 16px' }}>{state.error}</p>}
      <button className="btn" type="submit" disabled={pending}>{pending ? 'Saving…' : 'Save answers'}</button>
    </form>
  );
}
