'use client';

import { useActionState } from 'react';
import { saveLongAnswers, type ProfileState } from '@/app/actions';

const QUESTIONS: { key: string; label: string; placeholder: string; options?: string[] }[] = [
  { key: 'values', label: 'What matters most to you?', placeholder: 'Honesty, family, ambition, kindness…' },
  { key: 'hobbies', label: 'What do you love doing?', placeholder: 'Climbing, jazz bars, cooking for friends…' },
  { key: 'weekend', label: 'Your typical weekend', placeholder: 'Isar with friends, then a long dinner…' },
  { key: 'type', label: 'Your type, in your own words', placeholder: 'Funny, curious, a bit chaotic…' },
  { key: 'dealbreakers', label: 'Dealbreakers', placeholder: 'Rudeness to waiters, no sense of humour…' },
  { key: 'smoking', label: 'Smoking', placeholder: '', options: ['Never', 'Sometimes', 'Yes'] },
  { key: 'going_out', label: 'How often do you go out?', placeholder: '', options: ['Rarely', 'Sometimes', 'Every weekend'] },
  { key: 'first_date', label: 'Your ideal first date', placeholder: 'Coffee and a walk through the Englischer Garten…' },
];

export default function LongForm({ initial }: { initial: Record<string, string> }) {
  const [state, action, pending] = useActionState<ProfileState, FormData>(saveLongAnswers, {});
  return (
    <form action={action}>
      {QUESTIONS.map((q) =>
        q.options ? (
          <label key={q.key} className="field">
            <span>{q.label}</span>
            <select name={q.key} defaultValue={initial[q.key] || ''}>
              <option value="">–</option>
              {q.options.map((o) => <option key={o} value={o}>{o}</option>)}
            </select>
          </label>
        ) : (
          <label key={q.key} className="field">
            <span>{q.label}</span>
            <textarea name={q.key} maxLength={1000} placeholder={q.placeholder} defaultValue={initial[q.key] || ''} />
          </label>
        ),
      )}
      {state.error && <p className="form-msg err" role="alert" style={{ textAlign: 'left', margin: '0 0 16px' }}>{state.error}</p>}
      <button className="btn" type="submit" disabled={pending}>{pending ? 'Saving…' : 'Save answers'}</button>
    </form>
  );
}
