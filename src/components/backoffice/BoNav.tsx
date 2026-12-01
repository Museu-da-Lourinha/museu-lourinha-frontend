"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export function BoNav({ links }: { links: { href: string; label: string }[] }) {
  const path = usePathname();
  return (
    <nav className="bo-nav">
      {links.map((l) => {
        const on = l.href === "/backoffice" ? path === l.href : path.startsWith(l.href);
        return (
          <Link key={l.href} aria-current={on ? "page" : undefined} className={on ? "on" : undefined} href={l.href}>
            {l.label}
          </Link>
        );
      })}
    </nav>
  );
}
