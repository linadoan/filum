'use client';

import { useEffect, useState, type FormEvent } from 'react';
import type { JoinState } from '@/lib/join';
import { EXAMPLE_EMAILS } from '@/lib/domains';
import { SOURCE_PATH } from '@/lib/sources';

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
  const [state, setState] = useState<JoinState>({ status: 'idle' });
  const [invited, setInvited] = useState('');
  const [login, setLogin] = useState(false);
  // findfilum.com/#login (nav link) opens the form in login mode.
  useEffect(() => {
    const check = () => { if (window.location.hash === '#login') { setLogin(true); setState({ status: 'idle' }); } };
    check(); window.addEventListener('hashchange', check);
    return () => window.removeEventListener('hashchange', check);
  }, []);
  // Invite link (findfilum.com/?invite=CODE): prefill the code and bring the form into view.
  useEffect(() => {
    const code = (new URLSearchParams(window.location.search).get('invite') || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12);
    if (!code) return;
    setInvited(code);
    const t = setTimeout(() => document.getElementById('waitlist')?.scrollIntoView({ behavior: 'smooth' }), 3200);
    return () => clearTimeout(t);
  }, []);
  const [pending, setPending] = useState(false);
  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setPending(true);
    try {
      const fd = new FormData(e.currentTarget);
      const q = new URLSearchParams(window.location.search);
      const path = SOURCE_PATH.test(window.location.pathname) ? window.location.pathname.replace(/\//g, '') : '';
      fd.set('src', q.get('src') || q.get('utm_source') || path);
      if (login) fd.set('mode', 'login');
      const res = await fetch('/api/join', { method: 'POST', body: fd });
      setState(res.ok ? await res.json() : { status: 'error', message: 'Something went wrong. Please try again.' });
    } catch {
      setState({ status: 'error', message: 'No connection. Please try again.' });
    } finally {
      setPending(false);
    }
  }
  const placeholder = useTypedPlaceholder(EXAMPLE_EMAILS);
  const needInvite = !login && (state.status === 'needInvite' || !!invited);

  if (state.status === 'sent') {
    return (
      <div role="status">
        <p className="form-msg ok">Check your inbox at {state.email} – tap the link, or enter the code from the email here:</p>
        <CodeForm email={state.email || ''} />
        <p className="form-msg">
          Nothing there after a few minutes? Check your <b>spam or junk folder</b> and mark the email as “not spam”, so the next one lands in your inbox.
        </p>
      </div>
    );
  }

  return (
    <>
      <form onSubmit={onSubmit} className="join-form">
        <label htmlFor="email" className="sr-only">Student email</label>
        <input id="email" name="email" type="email" required autoComplete="email" className="input" placeholder={login ? 'Your email' : placeholder} defaultValue={state.email} />
        {needInvite && (
          <>
            <label htmlFor="invite" className="sr-only">Invite code</label>
            <input id="invite" name="invite" type="text" required={state.status === 'needInvite'} className="input" placeholder="Invite code, e.g. 7KQ2PX" defaultValue={invited} style={{ textTransform: 'uppercase' }} />
          </>
        )}
        <button className="btn" type="submit" disabled={pending}>
          {pending ? 'Sending…' : login ? 'Log in' : 'Join'}
        </button>
      </form>
      {state.message && (
        <p className={`form-msg ${state.status === 'error' ? 'err' : ''}`} role="alert">
          {state.message}
        </p>
      )}
      {needInvite && !state.message && (
        <p className="form-msg" role="status">
          {invited && state.status !== 'needInvite'
            ? <>A friend invited you – your code is already filled in. Just add your email.</>
            : 'That’s not a student email we know. Got an invite code from a friend? Enter it above.'}
        </p>
      )}
      {!needInvite && !login && (
        <p className="form-msg">
          No student email? Ask a friend who’s in for one of their <span style={{ color: 'var(--petrol)', fontWeight: 600 }}>two invites</span>.
        </p>
      )}
      {login && <p className="form-msg">We’ll email you a login link and a code.</p>}
      <div style={{ marginTop: 24 }}>
        <button type="button" className="btn btn-sm btn-outline" onClick={() => { setLogin(!login); setState({ status: 'idle' }); }}>
          {login ? 'New here? Join the waitlist' : 'Already joined? Log in'}
        </button>
      </div>
    </>
  );
}

function CodeForm({ email }: { email: string }) {
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setMsg('');
    const code = new FormData(e.currentTarget).get('code');
    try {
      const res = await fetch('/api/verify', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, code }) });
      const r = await res.json();
      if (r.ok) window.location.href = '/onboarding';
      else setMsg(r.message);
    } catch {
      setMsg('No connection. Please try again.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <form onSubmit={onSubmit} className="join-form" style={{ marginTop: 16 }}>
        <label htmlFor="code" className="sr-only">Code</label>
        <input id="code" name="code" className="input" inputMode="numeric" autoComplete="one-time-code" placeholder="Code from the email" required maxLength={10} style={{ letterSpacing: '.3em', textAlign: 'center' }} />
        <button className="btn" type="submit" disabled={busy}>{busy ? 'Checking…' : 'Sign in'}</button>
      </form>
      {msg && <p className="form-msg err" role="alert">{msg}</p>}
    </>
  );
}
