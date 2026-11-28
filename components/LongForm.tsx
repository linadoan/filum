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
  const [ranks, setRanks] = useState<Record<string, { order: string[]; touched: boolean }>>(() => {
    const r: Record<string, { order: string[]; touched: boolean }> = {};
    LONG_QUESTIONS.forEach((q) => {
      if (q.type !== 'rank') return;
      const saved = initial[q.key];
      const ok = Array.isArray(saved) && saved.length === q.options!.length;
      r[q.key] = { order: ok ? (saved as string[]) : [...q.options!], touched: ok };
    });
    return r;
  });
  const move = (key: string, i: number, dir: -1 | 1) =>
    setRanks((r) => {
      const order = [...r[key].order];
      const j = i + dir;
      if (j < 0 || j >= order.length) return r;
      [order[i], order[j]] = [order[j], order[i]];
      return { ...r, [key]: { order, touched: true } };
    });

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
                const pos = (picked[q.key] || []).indexOf(o) + 1;
                return (
                  <label key={o} className={`chip ${full ? 'chip-off' : ''}`}>
                    <input type="checkbox" name={q.ranked ? undefined : q.key} value={o} checked={!!on} disabled={full} onChange={() => toggle(q.key, o, q.max || 99)} />
                    <span>{q.ranked && on && <b className="chip-no">{pos}</b>}{o}</span>
                  </label>
                );
              })}
              {q.ranked && (picked[q.key] || []).map((v) => <input key={v} type="hidden" name={q.key} value={v} />)}
            </div>
          )}

          {q.type === 'rank' && (
            <>
              <ol className="rank">
                {ranks[q.key].order.map((o, i, arr) => (
                  <li key={o}>
                    <b className="rank-no">{i + 1}</b>
                    <span className="rank-label">{o}</span>
                    <button type="button" className="rank-btn" onClick={() => move(q.key, i, -1)} disabled={i === 0} aria-label={`Move ${o} up`}>↑</button>
                    <button type="button" className="rank-btn" onClick={() => move(q.key, i, 1)} disabled={i === arr.length - 1} aria-label={`Move ${o} down`}>↓</button>
                  </li>
                ))}
              </ol>
              {ranks[q.key].touched && ranks[q.key].order.map((v) => <input key={v} type="hidden" name={q.key} value={v} />)}
              {!ranks[q.key].touched && <p className="rank-note">Not ranked yet – use the arrows, or skip.</p>}
            </>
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
