"use client";

import { useEffect } from "react";
import { gsap, motionEnabled } from "@/lib/motion";

/** Movimento específico da homepage (porta 1:1 de home.js). */
export function HomeMotion() {
  useEffect(() => {
    if (!motionEnabled()) return;
    const ctx = gsap.context(() => {
      const scrub = (trigger: string) => ({ trigger, start: "top bottom", end: "bottom top", scrub: true });
      gsap.fromTo(".feature .ph img", { scale: 1.15, yPercent: -4 }, { scale: 1, yPercent: 4, ease: "none", scrollTrigger: scrub(".feature") });
      gsap.fromTo(".feature .deco", { rotate: -12, y: 60 }, { rotate: 6, y: -20, ease: "none", scrollTrigger: scrub(".feature") });
      gsap.fromTo(
        "#walker",
        { x: -360 },
        { x: () => window.innerWidth * 0.45, ease: "none", scrollTrigger: { trigger: ".edu", start: "top 80%", end: "bottom top", scrub: true } },
      );
      gsap.fromTo("#eduImg", { yPercent: -5 }, { yPercent: 5, ease: "none", scrollTrigger: scrub(".edu") });
      gsap.fromTo(".research .croc", { x: 120 }, { x: -200, ease: "none", scrollTrigger: scrub(".research") });
      if (document.querySelector("#gArt .mask")) {
        gsap.from("#gArt .mask", {
          scale: 0.75,
          rotate: (i: number) => [-14, 18, -10][i],
          opacity: 0,
          duration: 1.1,
          stagger: 0.15,
          ease: "back.out(1.15)",
          scrollTrigger: { trigger: "#gArt", start: "top 80%" },
        });
      }
      if (document.querySelector("#gArt .m1")) gsap.to("#gArt .m1", { y: -30, ease: "none", scrollTrigger: scrub(".guard") });
    });
    return () => ctx.revert();
  }, []);
  return null;
}
