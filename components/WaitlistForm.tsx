'use client';

import { useActionState, useEffect, useState } from 'react';
import { joinWaitlist, type JoinState } from '@/app/actions';
import { EXAMPLE_EMAILS } from '@/lib/domains';

/** Placeholder that types example student emails letter by letter. */
function useTypedPlaceholder(list: string[]) {
  const [s, setS] = useState({ mi: 0, ci: 0, hold: 0 });
  useEffect(() => {
    const t = setInterval(() => {
      setS((st) => {
        const full = list[st.mi].length;
        if (st.ci < full) return { ...st, ci: st.ci + 1 };
        if (st.hold < 5) return { ...st, hold: st.hold + 1 };
        return { mi: (st.mi + 1) % list.length, ci: 0, hold: 0 };
      });
    }, 80);
    return () => clearInterval(t);
  }, [list]);
  return list[s.mi].slice(0, s.ci) + (s.hold ? '' : '|');
}

export default function WaitlistForm() {
  const [state, action, pending] = useActionState<JoinState, FormData>(joinWaitlist, { status: 'idle' });
  const placeholder = useTypedPlaceholder(EXAMPLE_EMAILS);
  const needInvite = state.status === 'needInvite';

  if (state.status === 'sent') {
    return (
      <div role="status">
        <p className="form-msg ok">Check your inbox at {state.email} – click the link to finish signing up.</p>
        <p className="form-msg">
          Nothing there after a few minutes? Check your <b>spam or junk folder</b> and mark the email as “not spam”, so the next one lands in your inbox.
        </p>
      </div>
    );
  }

  return (
    <>
      <form action={action} className="join-form">
        <label htmlFor="email" className="sr-only">Student email</label>
        <input id="email" name="email" type="email" required autoComplete="email" className="input" placeholder={placeholder} defaultValue={state.email} />
        {needInvite && (
          <>
            <label htmlFor="invite" className="sr-only">Invite code</label>
            <input id="invite" name="invite" type="text" required className="input" placeholder="Invite code, e.g. 7KQ2PX" style={{ textTransform: 'uppercase' }} />
          </>
        )}
        <button className="btn" type="submit" disabled={pending}>
          {pending ? 'Sending…' : 'Join'}
        </button>
      </form>
      {state.message && (
        <p className={`form-msg ${state.status === 'error' ? 'err' : ''}`} role="alert">
          {state.message}
        </p>
      )}
      {needInvite && !state.message && (
        <p className="form-msg" role="status">
          That’s not a student email we know. Got an invite code from a friend? Enter it above.
        </p>
      )}
      {!needInvite && (
        <p className="form-msg">
          No student email? Ask a friend who’s in for one of their <span style={{ color: 'var(--petrol)', fontWeight: 600 }}>two invites</span>.
        </p>
      )}
    </>
  );
}
