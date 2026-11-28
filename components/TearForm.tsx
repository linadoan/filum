'use client';

import { useRef, type FormEvent, type ReactNode } from 'react';

/** Plays the "tear off the stub" animation on the match ticket, then submits the form. */
export default function TearForm({ action, children }: { action: (fd: FormData) => void | Promise<void>; children: ReactNode }) {
  const ref = useRef<HTMLFormElement>(null);
  const go = useRef(false);
  function onSubmit(e: FormEvent<HTMLFormElement>) {
    if (go.current) return;
    e.preventDefault();
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    document.querySelector('.mp-ticket')?.classList.add('tearing');
    document.querySelector('.mp')?.classList.add('leaving');
    setTimeout(() => {
      go.current = true;
      ref.current?.requestSubmit();
    }, reduce ? 0 : 1300);
  }
  return <form ref={ref} action={action} onSubmit={onSubmit}>{children}</form>;
}
