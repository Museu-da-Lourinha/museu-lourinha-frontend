"use client";

/* eslint-disable @next/next/no-img-element */
import { useId, useState } from "react";
import { cssFrom } from "@/lib/css";
import type { TeamCardData } from "./types";

/** Cartão de investigador com bio expansível ("Ler mais" / "Ler menos"). */
export function TeamCard({ card }: { card: TeamCardData }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <div className={`${card.cls}${open ? " open" : ""}`}>
      <div className="frame">
        <img alt={card.img.alt} src={card.img.src} style={cssFrom(card.img.style)} />
      </div>
      <div className="bd">
        <span className="n">{card.role}</span>
        <h4 id={`${id}-n`}>{card.name}</h4>
        <span className="aff" dangerouslySetInnerHTML={{ __html: card.aff }} />
        <div className="bio" id={`${id}-b`} dangerouslySetInnerHTML={{ __html: card.bio }} />
        {/* "Ler mais" + o nome da pessoa, para os leitores de ecrã. */}
        <button
          type="button"
          className="more"
          aria-expanded={open}
          aria-controls={`${id}-b`}
          aria-describedby={`${id}-n`}
          onClick={() => setOpen((o) => !o)}
        >
          <span className="t1">{card.more[0]}</span>
          <span className="t2">{card.more[1]}</span>
          <span className="ar" aria-hidden="true">↓</span>
        </button>
      </div>
    </div>
  );
}
