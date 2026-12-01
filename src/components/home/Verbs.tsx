"use client";

import { useEffect, useRef, useState } from "react";
import { motionEnabled } from "@/lib/motion";

/**
 * OBSERVAR · INTERPRETAR · … — quando a secção aparece no ecrã, acendem um de
 * cada vez (1,1 s) uma única vez e ficam todos acesos (decisão de acessibilidade:
 * nada a piscar sem parar). Com "reduzir movimento", aparecem logo todos acesos.
 */
const STEP = 1100;

export function Verbs({ words }: { words: string[] }) {
  // -1: ainda não começou · 0..n-1: o verbo aceso · n: todos acesos (fim).
  const [active, setActive] = useState(-1);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let timer: number | undefined;
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        io.disconnect();
        if (!motionEnabled()) return setActive(words.length);
        let i = 0;
        setActive(0);
        timer = window.setInterval(() => {
          i += 1;
          setActive(i);
          if (i >= words.length) window.clearInterval(timer);
        }, STEP);
      },
      { threshold: 0.6 },
    );
    io.observe(el);
    return () => {
      io.disconnect();
      window.clearInterval(timer);
    };
  }, [words.length]);

  const done = active >= words.length;
  return (
    <div className="verbs" id="verbs" ref={ref}>
      {words.map((w, k) => (
        <span key={w} className={done || k === active ? "on" : undefined}>
          {w}
        </span>
      ))}
    </div>
  );
}
