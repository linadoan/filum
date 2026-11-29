'use client';

import { useActionState } from 'react';
import { saveProfile, updateProfile, type ProfileState } from '@/app/actions';
import { HEARD_FROM } from '@/lib/sources';

export type Basics = { first_name: string; age: number; gender: string; interested_in: string[]; looking_for: string; languages?: string[] | null };

/** Short questionnaire. Without `initial` it creates the profile; with `initial` it edits it. */
export default function ProfileForm({ initial }: { initial?: Basics }) {
  const edit = !!initial;
  const [state, action, pending] = useActionState<ProfileState, FormData>(edit ? updateProfile : saveProfile, {});
  return (
    <form action={action}>
      <label className="field">
        <span>First name</span>
        <input type="text" name="first_name" required maxLength={60} autoComplete="given-name" defaultValue={initial?.first_name} />
      </label>
      <label className="field">
        <span>Age</span>
        <input type="number" name="age" required min={18} max={35} inputMode="numeric" defaultValue={initial?.age} />
      </label>
      <fieldset className="field">
        <legend>I am</legend>
        <div className="choices">
          {[['woman', 'a woman'], ['man', 'a man'], ['non-binary', 'non-binary']].map(([v, l]) => (
            <label key={v} className="choice"><input type="radio" name="gender" value={v} required defaultChecked={initial?.gender === v} /> {l}</label>
          ))}
        </div>
      </fieldset>
      <fieldset className="field">
        <legend>I want to date</legend>
        <div className="choices">
          {[['woman', 'women'], ['man', 'men'], ['non-binary', 'non-binary people']].map(([v, l]) => (
            <label key={v} className="choice"><input type="checkbox" name="interested_in" value={v} defaultChecked={initial?.interested_in.includes(v)} /> {l}</label>
          ))}
        </div>
      </fieldset>
      <fieldset className="field">
        <legend>I’m looking for</legend>
        <div className="choices">
          {[['relationship', 'a relationship'], ['open', 'open to anything'], ['casual', 'something casual']].map(([v, l]) => (
            <label key={v} className="choice"><input type="radio" name="looking_for" value={v} required defaultChecked={initial?.looking_for === v} /> {l}</label>
          ))}
        </div>
      </fieldset>
      <fieldset className="field">
        <legend>I’m comfortable dating in</legend>
        <div className="choices">
          {[['en', 'English'], ['de', 'German']].map(([v, l]) => (
            <label key={v} className="choice"><input type="checkbox" name="languages" value={v} defaultChecked={initial?.languages?.includes(v)} /> {l}</label>
          ))}
        </div>
      </fieldset>
      {!edit && (
        <label className="field">
          <span>How did you hear about Filum?</span>
          <select name="heard_from" defaultValue="">
            <option value="" disabled>Choose one</option>
            {HEARD_FROM.map((h) => <option key={h} value={h}>{h}</option>)}
          </select>
        </label>
      )}
      {!edit && (
      <label className="check">
        <input type="checkbox" name="consent" required />
        <span>
          I agree that Filum uses my answers – including who I want to date – to find matches for me. I can withdraw this at any time by
          emailing hello@findfilum.com. See the <a href="/privacy">privacy policy</a>.
        </span>
      </label>
      )}
      {state.error && <p className="form-msg err" role="alert" style={{ textAlign: 'left', margin: '0 0 16px' }}>{state.error}</p>}
      <button className="btn" type="submit" disabled={pending}>{pending ? 'Saving…' : edit ? 'Save changes' : 'Save & get my invites'}</button>
    </form>
  );
}
