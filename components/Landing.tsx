'use client';

import { useEffect, useRef, useState } from 'react';
import { FigureHalf, FilumMark, LOOP_BACK, LOOP_FRONT } from './FilumMark';
import WaitlistForm from './WaitlistForm';
import { PageThread, SmoothScroll, useHeadingReveal } from './Motion';
import RotatingText from './bits/RotatingText';
import ScrollVelocity from './bits/ScrollVelocity';
import { FAQ, SITE } from '@/lib/site';

const HERO = 'Somewhere out there is your other half.'.split(' ');
const STORY =
  'Once, Plato tells us, humans were round and whole – with four hands, four legs and two faces. They were so strong that the gods feared them. So Zeus split each of them in two. Ever since, every half has been searching for the other. Filum is the red thread that brings you back together.'.split(
    ' ',
  );
const STORY_ACCENT = STORY.indexOf('Filum');

const TICKETS = [
  {
    no: '01',
    h1: 'Real dates, ',
    h2: 'not endless chats.',
    body: 'No small talk, no “hey” that goes nowhere. We match you, find a time that works for both and suggest the spot. You just show up.',
    details: [['DAY', 'THURSDAY'], ['TIME', '7 PM'], ['PLACE', 'MUNICH']],
    bg: '#F8F3EA',
  },
  {
    no: '02',
    h1: 'One match a week, ',
    h2: 'picked for you.',
    body: 'Chosen for your values, your humour and what you’re looking for – not for how fast you swipe.',
    details: [['MATCHES', '1 / WEEK'], ['DROP', 'THU 7 PM'], ['SWIPES', '0']],
    bg: '#F6F0E5',
  },
  {
    no: '03',
    h1: 'Verified, ',
    h2: 'no randoms.',
    body: 'Sign up with a student email from any Munich university or art school – or get invited by a friend who’s already in. No bots, no fakes.',
    details: [['ENTRY', 'STUDENT EMAIL'], ['CAMPUS', 'ALL OF MUNICH'], ['INVITES', '2 EACH']],
    bg: '#F4EDE1',
  },
  {
    no: '04',
    h1: 'Completely ',
    h2: 'free.',
    body: 'No subscriptions, no paywalls, no premium tiers. Built by students, for students – and it stays that way.',
    details: [['PRICE', '€0'], ['SUBSCRIPTION', 'NONE'], ['PAYWALLS', 'NONE']],
    bg: '#F2EADC',
  },
];
const TILT = [-2.2, 1.6, -1.1, 2.3];
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));

export default function Landing({ member = null, waiting = null }: { member?: { name: string | null } | null; waiting?: number | null }) {
  const cta = member ? { href: member.name ? '/account' : '/onboarding', label: member.name ? 'My profile' : 'Finish sign-up' } : null;
  const [introOn, setIntroOn] = useState(true);
  const [prog, setProg] = useState(0); // story progress 0..1
  const [ben, setBen] = useState({ top: 0, f: 0 }); // ticket index + progress within step
  const storyRef = useRef<HTMLElement>(null);
  const benRef = useRef<HTMLElement>(null);
  const stickyRef = useRef<HTMLDivElement>(null);
  const dotRef = useRef<HTMLDivElement>(null);
  const trailRef = useRef<SVGPolylineElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  useHeadingReveal(rootRef);

  // Intro: show once, then remove from the DOM
  useEffect(() => {
    const t = setTimeout(() => setIntroOn(false), 4100);
    return () => clearTimeout(t);
  }, []);

  // Custom cursor with a red thread (direct DOM updates, no re-render)
  useEffect(() => {
    if (!window.matchMedia('(pointer: fine)').matches) return;
    document.body.classList.add('has-cursor');
    let tx = -100, ty = -100, x = -100, y = -100, raf = 0;
    const pts: [number, number][] = [];
    const move = (e: MouseEvent) => { tx = e.clientX; ty = e.clientY; };
    const loop = () => {
      const dx = tx - x, dy = ty - y;
      const moving = Math.abs(dx) > 0.2 || Math.abs(dy) > 0.2;
      if (moving || pts.length > 1) {
        x += dx * 0.35; y += dy * 0.35;
        if (moving) { pts.push([x, y]); if (pts.length > 26) pts.shift(); } else pts.shift();
        if (dotRef.current) dotRef.current.style.transform = `translate(${x}px, ${y}px)`;
        if (trailRef.current) trailRef.current.setAttribute('points', pts.map((p) => p.join(',')).join(' '));
      }
      raf = requestAnimationFrame(loop);
    };
    window.addEventListener('mousemove', move);
    raf = requestAnimationFrame(loop);
    return () => {
      window.removeEventListener('mousemove', move);
      cancelAnimationFrame(raf);
      document.body.classList.remove('has-cursor');
    };
  }, []);

  // Scroll-driven story + ticket stack (throttled to one update per frame, only when values change)
  useEffect(() => {
    let raf = 0;
    let last = { prog: -1, top: -1, f: -1 };
    const measure = () => {
      raf = 0;
      const vh = window.innerHeight || 800;
      let p = last.prog;
      if (storyRef.current) {
        const r = storyRef.current.getBoundingClientRect();
        p = Math.round(clamp((vh * 0.8 - r.top) / (r.height * 0.75)) * 200) / 200;
      }
      let top = last.top, f = last.f;
      if (benRef.current && stickyRef.current) {
        const b = benRef.current.getBoundingClientRect();
        const el = stickyRef.current;
        const stick = parseFloat(getComputedStyle(el).top) || 0;
        const bp = clamp((stick - b.top) / Math.max(1, b.height - el.offsetHeight));
        top = Math.min(3, Math.floor(bp * 4));
        f = Math.round(clamp(bp * 4 - top) * 50) / 50;
      }
      if (p !== last.prog) setProg(p);
      if (top !== last.top || f !== last.f) setBen({ top, f });
      last = { prog: p, top, f };
    };
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(measure); };
    measure();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, []);

  // Story figure transforms
  const d = (1 - prog) * 70;
  const rot = (1 - prog) * 28;
  const loopBack = clamp(1 - (prog - 0.35) / 0.3) * 100;
  const loopFront = clamp(1 - (prog - 0.65) / 0.3) * 100;

  const cardStyle = (i: number): React.CSSProperties => {
    if (i < ben.top) return { transform: 'translate(-30%, -120%) rotate(-14deg)', opacity: 0, zIndex: 4 - i };
    const k = i - ben.top;
    return { transform: `translateY(${k * 12}px) scale(${1 - k * 0.03}) rotate(${TILT[i]}deg)`, opacity: 1, zIndex: 4 - i };
  };
  const stubStyle = (i: number): React.CSSProperties => {
    const a = i === ben.top ? clamp((ben.f - 0.1) / 0.6) : 0;
    return {
      transform: `translate(${a * 28}px, ${a * 140}px) rotate(${a * 18}deg)`,
      opacity: a > 0.75 ? Math.max(0, 1 - (a - 0.75) * 4) : 1,
    };
  };

  return (
    <div className="root" ref={rootRef} style={{ position: 'relative' }}>
      <SmoothScroll />
      <PageThread />
      {/* Cursor */}
      <svg aria-hidden="true" className="overlay-svg" style={{ zIndex: 60, mixBlendMode: 'normal' }}>
        <polyline ref={trailRef} fill="none" stroke="#A3202E" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <div ref={dotRef} aria-hidden="true" className="cursor-dot" style={{ transform: 'translate(-100px,-100px)' }} />

      {/* Intro */}
      {introOn && (
        <div className="intro">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/intro.webp" alt="Filum" />
        </div>
      )}

      {/* Nav */}
      <header className="wrap nav">
        <a href="#" className="brand" aria-label="Filum home">
          <FilumMark size={32} />
          <span className="wordmark">FILUM</span>
        </a>
        <nav className="nav-links">
          <a href="#story">The story</a>
          <a href="#benefits">Why Filum</a>
          <a href="#how">How it works</a>
          <a href="#faq">FAQ</a>
          {!member && <a href="#login" onClick={() => document.getElementById('waitlist')?.scrollIntoView({ behavior: 'smooth' })}>Log in</a>}
          <a className="btn btn-sm" href={cta?.href || '#waitlist'}>{cta?.label || 'Join waitlist'}</a>
        </nav>
      </header>

      {/* Hero */}
      <section className="hero">
        <div className="wrap" style={{ position: 'relative', zIndex: 2, width: '100%', paddingTop: 48, paddingBottom: 96 }}>
          {waiting ? <p className="eyebrow" style={{ marginBottom: 32 }}>{waiting} students waiting for Batch N01</p> : null}
          <h1 className="display" style={{ maxWidth: 1000 }}>
            {HERO.map((t, i) => (
              <span key={i}>
                <span className={`fw ${i >= 5 ? 'serif-i' : ''}`} style={{ animationDelay: `${(3.0 + i * 0.07).toFixed(2)}s` }}>
                  {t}
                </span>{' '}
              </span>
            ))}
          </h1>
          <p className="lead" style={{ margin: '32px 0 0', maxWidth: 560 }}>
            Real dates with fellow students. No{' '}
            <RotatingText
              texts={['swiping.', 'small talk.', 'ghosting.', 'endless chats.']}
              mainClassName="rot"
              splitBy="characters"
              staggerDuration={0.012}
              staggerFrom="last"
              rotationInterval={2400}
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '-120%' }}
              transition={{ type: 'spring', damping: 32, stiffness: 520 }}
            />
            <br />One match every Thursday, picked for you.
          </p>
          <div className="hero-ctas" style={{ marginTop: 48, display: 'flex', gap: 16, flexWrap: 'wrap', alignItems: 'center' }}>
            <a className="btn" href={cta?.href || '#waitlist'}>{cta?.label || 'Join the waitlist'}</a>
            <a className="link-line" href="#story">Read the story</a>
          </div>
        </div>
      </section>

      {/* Story */}
      <section id="story" ref={storyRef} className="wrap story">
        <div className="story-figure">
          <p className="eyebrow" style={{ marginBottom: 24 }}>Plato, Symposium · c. 385 BC</p>
          <svg role="img" aria-label="Two figures move together into a whole circle as you scroll, and a red thread wraps around them" viewBox="0 0 300 300" style={{ width: '100%', maxWidth: 380, height: 'auto', overflow: 'visible' }}>
            <path transform="rotate(-24 150 150)" d={LOOP_BACK} pathLength={100} strokeDasharray={100} strokeDashoffset={loopBack} fill="none" stroke="#A3202E" strokeWidth={6} strokeLinecap="round" />
            <FigureHalf fill="#6B0F1A" transform={`translate(${-d} 0) rotate(${-rot} 150 150)`} />
            <FigureHalf fill="#6B0F1A" transform={`translate(${d} 0) rotate(${180 - rot} 150 150)`} />
            <path transform="rotate(-24 150 150)" d={LOOP_FRONT} pathLength={100} strokeDasharray={100} strokeDashoffset={loopFront} fill="none" stroke="#A3202E" strokeWidth={6} strokeLinecap="round" />
          </svg>
        </div>
        <div className="story-text">
          <figure style={{ margin: '0 0 64px' }}>
            <blockquote lang="grc" className="quote">„τοῦ ὅλου οὖν τῇ ἐπιθυμίᾳ καὶ διώξει ἔρως ὄνομα.“</blockquote>
            <figcaption style={{ marginTop: 16, fontSize: 14, lineHeight: '20px', color: 'var(--ink-soft)' }}>
              The desire and pursuit of the whole is called love. <span style={{ opacity: 0.7 }}>— Plato, Symposium 192e</span>
            </figcaption>
          </figure>
          <p className="story-p">
            {STORY.map((t, i) => (
              <span key={i}>
                <span
                  style={{
                    opacity: clamp(prog * STORY.length * 1.1 - i, 0.12, 1),
                    fontStyle: i >= STORY_ACCENT ? 'italic' : 'normal',
                    color: i >= STORY_ACCENT ? 'var(--red)' : 'var(--ink)',
                  }}
                >
                  {t}
                </span>{' '}
              </span>
            ))}
          </p>
        </div>
      </section>

      {/* Marquee */}
      <section className="marquee" aria-label="One match every Thursday. No swiping. Real dates in Munich.">
        <ScrollVelocity
          texts={[<span key="m">One match every Thursday<i className="sep" aria-hidden="true" />No swiping<i className="sep" aria-hidden="true" />Real dates in Munich<i className="sep" aria-hidden="true" /></span>]}
          velocity={40}
          numCopies={4}
        />
      </section>

      {/* Benefits – ticket stack */}
      <section id="benefits" ref={benRef} className="benefits">
        <div ref={stickyRef} className="wrap benefits-sticky">
          <div className="benefits-head" style={{ flex: '1 1 320px' }}>
            <h2 className="h2 reveal">Less swiping. <span className="serif-i">More dating.</span></h2>
            <p style={{ margin: '32px 0 0', fontSize: 14, lineHeight: '20px', color: 'var(--ink-soft)' }}>
              Scroll to see the next ticket · <span style={{ fontFamily: 'var(--f-display)', fontSize: 12 }}>0{ben.top + 1} / 04</span>
            </p>
          </div>
          <div className="ticket-stack">
            {TICKETS.map((t, i) => (
              <div key={t.no} className="ticket" style={cardStyle(i)} aria-hidden={i !== ben.top}>
                <div className="ticket-main" style={{ backgroundColor: t.bg }}>
                  <div className="ticket-top">
                    <span className="admit">ADMIT TWO</span>
                    <span className="ticket-no">Nº {t.no} / 04</span>
                  </div>
                  <p className="ticket-title">
                    {t.h1}
                    <span className="serif-i">{t.h2}</span>
                  </p>
                  <p className="ticket-body">{t.body}</p>
                  <div className="ticket-details">
                    {t.details.map(([k, v]) => (
                      <span key={k}>
                        {k}
                        <br />
                        <b>{v}</b>
                      </span>
                    ))}
                  </div>
                </div>
                <div className="ticket-stub" style={stubStyle(i)}>
                  <FilumMark size={56} variant="dark" />
                  <span>FILUM · DATE Nº {t.no}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* What Filum is + who it's for */}
      <section id="about" className="wrap about">
        <div className="about-col">
          <h2 className="h2 reveal">What Filum <span className="serif-i">is.</span></h2>
          <p>
            Filum is a matchmaking service for students in Munich, built by students for students. Instead of an app full of profiles to swipe
            through, you get one match a week, picked for you – and a real date. The name is the red thread from Plato’s Symposium that brings two
            halves back together.
          </p>
        </div>
        <div className="about-col">
          <h2 className="h2 reveal">Who it’s <span className="serif-i">for.</span></h2>
          <p>
            Filum is for students at any university or art school in Munich. You sign up with your student email, so everyone you meet is
            verified – no bots, no fakes. Not a student? Every member can invite two friends. You choose the languages you’re comfortable dating
            in, English or German, and we only match you with someone you share one with.
          </p>
        </div>
      </section>

      {/* How it works */}
      <section id="how" className="how">
        <div className="wrap" style={{ position: 'relative', paddingTop: 128, paddingBottom: 128 }}>
          <h2 className="h2 reveal" style={{ marginBottom: 64 }}>
            Four steps to <span style={{ fontFamily: 'var(--f-serif)', fontStyle: 'italic', letterSpacing: 0 }}>your date.</span>
          </h2>
          <div className="steps">
            {[
              ['01', 'Sign up', 'Join with your student email from any Munich university or art school – or with an invite from a friend who’s already in.'],
              ['02', 'Tell us about you', 'A four-minute questionnaire. Share more, get better matches.'],
              ['03', 'The Thursday drop', 'Every Thursday at 7 pm you get one match – and why you two might click. Then you both say yes or no.'],
              ['04', 'Go on a date', 'Share when you’re free, we suggest the place and time. No chatting first, just meet.'],
            ].map(([n, h, p]) => (
              <div key={n} className="step">
                <div className="step-no">{n}</div>
                <h3 className="h3">{h}</h3>
                <p style={{ margin: 0, opacity: 0.85 }}>{p}</p>
              </div>
            ))}
          </div>
          <p className="how-note" style={{ margin: '96px 0 0', maxWidth: 680, fontFamily: 'var(--f-serif)', fontStyle: 'italic', fontSize: 28, lineHeight: '36px' }}>
            Filum is open to every student in Munich – just sign up with your student email. Not studying? Every member can invite two friends.
          </p>
        </div>
      </section>

      {/* Why real dates */}
      <section id="why" className="wrap why">
        <h2 className="h2 reveal">Why real dates, <span className="serif-i">not another app.</span></h2>
        <div className="why-grid">
          <p>No swiping, no small talk, no ghosting, no endless chats – the things that make dating apps tiring are exactly what Filum leaves out.</p>
          <p>One match a week means one person who gets your full attention, chosen for your values, your humour and what you’re looking for – not for how fast you swipe.</p>
          <p>Matches are suggested by an algorithm that compares your answers. You always decide yourself whether you want to meet someone.</p>
          <p>And when you both say yes, there’s no chat to keep alive: we suggest a place and time, and you meet in person in Munich.</p>
        </div>
      </section>

      {/* FAQ – same list as the FAQPage JSON-LD */}
      <section id="faq" className="wrap faq">
        <h2 className="h2 reveal">Questions, <span className="serif-i">answered.</span></h2>
        <div className="faq-list">
          {FAQ.map(({ q, a }) => (
            <details key={q} className="faq-item">
              <summary>{q}</summary>
              <p>{a}</p>
            </details>
          ))}
        </div>
      </section>

      {/* Waitlist */}
      <section id="waitlist" className="wrap waitlist">
        <h2 className="h2 reveal" style={{ maxWidth: 880, margin: '0 auto' }}>
          Your other half is <span className="serif-i">already waiting.</span>
        </h2>
        {member ? (
          <>
            <p className="lead" style={{ margin: '24px auto 32px', maxWidth: 480 }}>
              {member.name ? <>You’re in, {member.name}. Next drop: Thursday, 7 pm.</> : 'You’re almost in – just a few questions left.'}
            </p>
            <a className="btn" href={cta!.href}>{cta!.label}</a>
          </>
        ) : (
          <>
            <p className="lead" style={{ margin: '24px auto 0', maxWidth: 480 }}>
              {waiting ? <><b>{waiting} students</b> are already in. </> : 'Sign up and be part of the first drop. '}<span style={{ color: 'var(--petrol)', fontWeight: 600 }}>It’s free.</span>
            </p>
            <WaitlistForm />
          </>
        )}
      </section>

      {/* Contact */}
      <section id="contact" className="wrap contact">
        <h2 className="h3">Get in touch</h2>
        <p>
          Questions about Filum, your account or your data? Write to us at <a href={`mailto:${SITE.email}`}>{SITE.email}</a> or find us on
          Instagram at <a href={SITE.sameAs[0]}>{SITE.instagram}</a>. Filum is a free, privately run project from students for students in Munich.
        </p>
      </section>

      {/* Footer */}
      <footer style={{ position: 'relative', zIndex: 2 }}>
        <div className="wrap"><div className="footer-bar">
          <span>© {new Date().getFullYear()} Filum · Munich</span>
          <div style={{ display: 'flex', gap: 24, flexWrap: 'wrap' }}>
            <a href="/account">My account</a>
            <a href="https://instagram.com/findfilum">Instagram</a>
            <a href="/impressum">Impressum</a>
            <a href="/privacy">Privacy</a>
          </div>
        </div></div>
        <div className="footer-word" aria-hidden="true">FILUM</div>
      </footer>
    </div>
  );
}
