'use client';

import { useActionState, useState } from 'react';
import { saveLongAnswers, type ProfileState } from '@/app/actions';
import { CORE_STATEMENTS, DIMENSIONS, ESSENTIALS, EXTRA_STATEMENTS, IMPORTANCE, LIKERT, impKey, type Question, type Statement } from '@/lib/questions';

type Answers = Record<string, string | string[]>;

function Scale({ s, initial }: { s: Statement; initial: Answers }) {
  return (
    <fieldset className="field likert">
      <legend>{s.text}</legend>
      <div className="likert-row">
        <span className="likert-end">Disagree</span>
        {LIKERT.map((label, i) => (
          <label key={label} className="likert-dot" title={label}>
            <input type="radio" name={s.key} value={String(i + 1)} defaultChecked={initial[s.key] === String(i + 1)} aria-label={label} required={s.core} />
            <span />
          </label>
        ))}
        <span className="likert-end">Agree</span>
      </div>
    </fieldset>
  );
}

export default function LongForm({ initial }: { initial: Answers }) {
  const [state, action, pending] = useActionState<ProfileState, FormData>(saveLongAnswers, {});
  const [picked, setPicked] = useState<Record<string, string[]>>(() => {
    const p: Record<string, string[]> = {};
    ESSENTIALS.forEach((q) => {
      if (q.type === 'multi') p[q.key] = Array.isArray(initial[q.key]) ? (initial[q.key] as string[]).filter((v) => q.options!.includes(v)) : [];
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

  const field = (q: Question) => (
    <fieldset key={q.key} className="field">
      <legend>
        {q.label}
        {q.hint && <em className="q-hint"> · {q.hint}</em>}
      </legend>

      {q.type === 'single' && (
        <div className="chips">
          {q.options!.map((o) => (
            <label key={o} className="chip">
              <input type="radio" name={q.key} value={o} defaultChecked={initial[q.key] === o} required={q.required} />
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
          <select name="age_min" aria-label="Minimum age" defaultValue={range[0] || ''} required={q.required}>
            <option value="">from</option>
            {q.options!.map((a) => <option key={a} value={a}>{a}</option>)}
          </select>
          <span>to</span>
          <select name="age_max" aria-label="Maximum age" defaultValue={range[1] || ''} required={q.required}>
            <option value="">to</option>
            {q.options!.map((a) => <option key={a} value={a}>{a}</option>)}
          </select>
        </div>
      )}
    </fieldset>
  );

  return (
    <form action={action}>
      <h2 className="h3 q-section">The essentials</h2>
      {ESSENTIALS.map(field)}
      <p className="q-intro">How much do you agree?</p>
      {CORE_STATEMENTS.map((s) => <Scale key={s.key} s={s} initial={initial} />)}

      <details className="q-more" open={EXTRA_STATEMENTS.some((s) => initial[s.key])}>
        <summary>
          <span className="h3">Go deeper</span> <em className="q-hint">· optional, about 4 minutes – better matches</em>
        </summary>
        {EXTRA_STATEMENTS.map((s) => <Scale key={s.key} s={s} initial={initial} />)}
        <p className="q-intro">How much should each of these count when we match you?</p>
        {DIMENSIONS.map((d) => (
          <fieldset key={d.key} className="field">
            <legend>{d.label}</legend>
            <div className="chips">
              {IMPORTANCE.map((label, i) => (
                <label key={label} className="chip">
                  <input type="radio" name={impKey(d.key)} value={String(i + 1)} defaultChecked={initial[impKey(d.key)] === String(i + 1)} />
                  <span>{label}</span>
                </label>
              ))}
            </div>
          </fieldset>
        ))}
      </details>

      {state.error && <p className="form-msg err" role="alert" style={{ textAlign: 'left', margin: '0 0 16px' }}>{state.error}</p>}
      <button className="btn" type="submit" disabled={pending}>{pending ? 'Saving…' : 'Save answers'}</button>
    </form>
  );
}
