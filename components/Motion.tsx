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

/** Centripetal Catmull-Rom → cubic Béziers: no cusps or kinks, even with uneven point spacing. */
function smoothPath(pts: [number, number][]) {
  const dist = (a: [number, number], b: [number, number]) => Math.max(1e-3, Math.hypot(b[0] - a[0], b[1] - a[1]));
  let d = `M${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2;
    const d1 = Math.sqrt(dist(p0, p1)), d2 = Math.sqrt(dist(p1, p2)), d3 = Math.sqrt(dist(p2, p3));
    const c1 = [0, 1].map((k) => (d1 * d1 * p2[k] - d2 * d2 * p0[k] + (2 * d1 * d1 + 3 * d1 * d2 + d2 * d2) * p1[k]) / (3 * d1 * (d1 + d2)));
    const c2 = [0, 1].map((k) => (d3 * d3 * p1[k] - d2 * d2 * p3[k] + (2 * d3 * d3 + 3 * d3 * d2 + d2 * d2) * p2[k]) / (3 * d3 * (d3 + d2)));
    d += ` C${c1[0].toFixed(1)} ${c1[1].toFixed(1)}, ${c2[0].toFixed(1)} ${c2[1].toFixed(1)}, ${p2[0].toFixed(1)} ${p2[1].toFixed(1)}`;
  }
  return d;
}

/**
 * A round loop like a thread lying on paper (a looped cycloid): the line arrives level at y,
 * curls once (up when dir = -1, down when dir = 1) and leaves level again. Dense points keep it round.
 */
function loop(cx: number, y: number, size = 1, dir: 1 | -1 = -1, leftward = false): [number, number][] {
  const R = 34 * size, D = 78 * size, sx = leftward ? -1 : 1, out: [number, number][] = [];
  for (let k = 0; k <= 24; k++) {
    const t = -Math.PI + (k * 2 * Math.PI) / 24;
    out.push([cx + sx * (R * t - D * Math.sin(t)), y + dir * (D * Math.cos(t) + D)]);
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
      if (h2) { const r = document.createRange(); r.selectNodeContents(h2); const rs = [...r.getClientRects()]; const top = Math.min(...rs.map((x) => x.top)); const right = Math.max(...rs.map((x) => x.right)); wh = rs.length ? new DOMRect(0, top, right, 0) : h2.getBoundingClientRect(); }
      const base = el.getBoundingClientRect();
      const wr = wh ? wh.right - base.left : W * 0.7, wy = wh ? wh.top - base.top + 40 : 0;
      const hero = top('.hero'), story = top('#story'), ben = top('#benefits'), how = top('#how'), wait = top('#waitlist');
      const pts: [number, number][] = [
        [W + 60, hero + 40],
        [W * 0.93, hero + 220],
        [W * 0.88, hero + 400],
        ...loop(W * 0.76, hero + 430, 1.1, -1, true),
        [W * 0.52, hero + 520],
        [W * 0.22, story - 30],
        [W * 0.05, story + 220],
        [W * 0.04, ben + 240],
        [W * 0.04, (ben + how) / 2],
        [W * 0.07, how - 200],
        [W * 0.24, how - 70],
        ...loop(W * 0.45, how - 70, 0.9),
        [W * 0.72, how - 40],
        [W * 0.95, how + 220],
        [W * 0.965, wait - 160],
        [W * 0.94, wait + 40],
        ...loop(Math.min(W * 0.86, wr + 150), wy, 0.8, -1, true),
        [wr + 30, wy + 30],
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
      trigger: el, start: 'top top', end: 'bottom bottom', scrub: 1.2, invalidateOnRefresh: true,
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
