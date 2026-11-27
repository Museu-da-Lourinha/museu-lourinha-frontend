import { Link } from "@/i18n/navigation";

/** Bloco "Seguinte" no fim de cada página interior (.next). */
export function NextPage({ href, small, label }: { href: string; small: string; label: string }) {
  return (
    <section className="next">
      <Link href={href}>
        <span>
          <small>{small}</small>
          <b>{label}</b>
        </span>
        <span className="ar">→</span>
      </Link>
    </section>
  );
}
