"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

/** Volta a pedir a página de x em x segundos (encomenda à espera da confirmação). */
export function AutoRefresh({ every = 5000, max = 36 }: { every?: number; max?: number }) {
  const router = useRouter();
  useEffect(() => {
    let n = 0;
    const id = window.setInterval(() => {
      if (++n > max) return window.clearInterval(id);
      router.refresh();
    }, every);
    return () => window.clearInterval(id);
  }, [router, every, max]);
  return null;
}
