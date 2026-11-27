"use client";

/* eslint-disable @next/next/no-img-element */
import { useState } from "react";
import { cssFrom } from "@/lib/css";
import type { TeamCardData } from "./types";

/** Cartão de investigador com bio expansível ("Ler mais" / "Ler menos"). */
export function TeamCard({ card }: { card: TeamCardData }) {
  const [open, setOpen] = useState(false);
  return (
    <div className={`${card.cls}${open ? " open" : ""}`}>
      <div className="frame">
        <img alt={card.img.alt} src={card.img.src} style={cssFrom(card.img.style)} />
      </div>
      <div className="bd">
        <span className="n">{card.role}</span>
        <h4>{card.name}</h4>
        <span className="aff" dangerouslySetInnerHTML={{ __html: card.aff }} />
        <div className="bio" dangerouslySetInnerHTML={{ __html: card.bio }} />
        <button type="button" className="more" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
          <span className="t1">{card.more[0]}</span>
          <span className="t2">{card.more[1]}</span>
          <span className="ar">↓</span>
        </button>
      </div>
    </div>
  );
}
