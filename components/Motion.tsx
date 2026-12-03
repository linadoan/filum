'use client';

import { useEffect, useRef } from 'react';
import Lenis from 'lenis';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import { useGSAP } from '@gsap/react';

gsap.registerPlugin(ScrollTrigger, SplitText, useGSAP);

const reduced = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Smooth wheel scrolling on desktop (Lenis), driven by GSAP's ticker so ScrollTrigger stays in sync. Touch scrolls natively. */
export function SmoothScroll() {
  useEffect(() => {
    if (reduced() || !window.matchMedia('(pointer: fine)').matches) return;
    const lenis = new Lenis({ lerp: 0.12, anchors: { offset: -24 } });
    lenis.on('scroll', ScrollTrigger.update);
    const tick = (t: number) => lenis.raf(t * 1000);
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);
    return () => { gsap.ticker.remove(tick); lenis.destroy(); };
  }, []);
  return null;
}

/** Catmull-Rom through points → smooth cubic path. */
function smoothPath(pts: [number, number][]) {
  let d = `M${pts[0][0].toFixed(0)} ${pts[0][1].toFixed(0)}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2;
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C${c1[0].toFixed(0)} ${c1[1].toFixed(0)}, ${c2[0].toFixed(0)} ${c2[1].toFixed(0)}, ${p2[0].toFixed(0)} ${p2[1].toFixed(0)}`;
  }
  return d;
}

/** A round loop the thread makes around a point (like the carousels' thread). */
function loop(cx: number, cy: number, r: number): [number, number][] {
  const out: [number, number][] = [];
  for (let k = 0; k <= 8; k++) {
    const a = Math.PI / 2 - (k * 2 * Math.PI) / 8;
    out.push([cx + r * Math.cos(a) + k * 3, cy - r + r * Math.sin(a) * -1]);
  }
  return out;
}

/**
 * The red thread (filum = thread): one line that draws itself down the landing page as you scroll,
 * from the hero, along the margins of each section, ending in a loop at the waitlist. Desktop only.
 */
export function PageThread() {
  const svg = useRef<SVGSVGElement>(null);
  const path = useRef<SVGPathElement>(null);

  useGSAP(() => {
    const s = svg.current, p = path.current, el = s?.parentElement;
    if (!el || !s || !p) return;
    const build = () => {
      const W = el.clientWidth, H = el.scrollHeight;
      const top = (id: string) => {
        const n = el.querySelector<HTMLElement>(id);
        return n ? n.getBoundingClientRect().top - el.getBoundingClientRect().top : 0;
      };
      const h2 = el.querySelector<HTMLElement>('#waitlist h2');
      let wh: DOMRect | undefined;
      if (h2) { const r = document.createRange(); r.selectNodeContents(h2); wh = r.getClientRects()[0] || h2.getBoundingClientRect(); }
      const base = el.getBoundingClientRect();
      const wx = wh ? wh.left - base.left : W * 0.3, wy = wh ? wh.top - base.top + wh.height : 0;
      const hero = top('.hero'), story = top('#story'), ben = top('#benefits'), how = top('#how'), wait = top('#waitlist');
      const pts: [number, number][] = [
        [W + 40, hero + 140],
        [W * 0.84, hero + 230],
        [W * 0.7, hero + 430],
        ...loop(W * 0.78, hero + 560, 64),
        [W * 0.95, story - 40],
        [W * 0.97, story + 220],
        [W * 0.6, story + 120],
        [W * 0.04, story + 60],
        [W * 0.03, ben - 80],
        [W * 0.05, (ben + how) / 2],
        [W * 0.03, how - 60],
        [W * 0.5, how - 20],
        [W * 0.97, how + 40],
        [W * 0.97, wait - 40],
        [W * 0.62, wait + 20],
        [wx - 220, wy - 20],
        ...loop(wx - 120, wy + 30, 40),
        [wx - 60, wy + 90],
        [wx + 10, wy + 100],
      ];
      s.setAttribute('viewBox', `0 0 ${W} ${H}`);
      s.style.height = `${H}px`;
      p.setAttribute('d', smoothPath(pts));
    };
    build();
    const len = () => p.getTotalLength();
    if (reduced()) return;
    // A short first stretch draws itself in the hero after the intro; the rest follows the scroll.
    const state = { base: 0, prog: 0 };
    const paint = () => { const L = len(); p.style.strokeDasharray = `${L}`; p.style.strokeDashoffset = `${L * (1 - (state.base + (1 - state.base) * state.prog))}`; };
    paint();
    const intro = gsap.to(state, { base: 0.09, duration: 1.6, delay: 3.3, ease: 'power2.inOut', onUpdate: paint });
    const st = ScrollTrigger.create({
      trigger: el, start: 'top top', end: 'bottom bottom', scrub: 0.6, invalidateOnRefresh: true,
      onUpdate: (self) => { state.prog = self.progress; paint(); },
    });
    const onRefresh = () => { build(); paint(); };
    ScrollTrigger.addEventListener('refreshInit', onRefresh);
    return () => { st.kill(); intro.kill(); ScrollTrigger.removeEventListener('refreshInit', onRefresh); };
  }, { scope: svg });

  return (
    <svg ref={svg} className="page-thread" aria-hidden="true">
      <path ref={path} fill="none" stroke="#A3202E" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** Section headings come in word by word as they scroll into view (once). Visible by default without JS. */
export function useHeadingReveal(root: React.RefObject<HTMLElement | null>, selector = '.reveal') {
  useGSAP(() => {
    if (reduced()) return;
    root.current?.querySelectorAll<HTMLElement>(selector).forEach((h) => {
      const split = SplitText.create(h, { type: 'words' });
      gsap.from(split.words, {
        y: 24, opacity: 0, duration: 0.8, ease: 'power3.out', stagger: 0.06,
        scrollTrigger: { trigger: h, start: 'top 85%', once: true },
      });
    });
  }, { scope: root });
}
