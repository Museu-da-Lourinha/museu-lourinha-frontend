"use client";

import { useEffect, useState } from "react";

/** OBSERVAR · INTERPRETAR · … — acendem um de cada vez, a cada 1,1 s. */
export function Verbs({ words }: { words: string[] }) {
  const [active, setActive] = useState(-1);
  useEffect(() => {
    const id = window.setInterval(() => setActive((i) => (i + 1) % words.length), 1100);
    return () => window.clearInterval(id);
  }, [words.length]);
  return (
    <div className="verbs" id="verbs">
      {words.map((w, k) => (
        <span key={w} className={k === active ? "on" : undefined}>
          {w}
        </span>
      ))}
    </div>
  );
}
