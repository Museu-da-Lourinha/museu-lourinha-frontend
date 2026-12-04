/* eslint-disable @next/next/no-img-element */
import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";

type Props = {
  /** Texto do último elemento das breadcrumbs (a página atual). */
  crumb: string;
  /** Página-mãe nas breadcrumbs (ex.: Bilheteira numa página de produto). */
  parent?: { href: string; label: string };
  eyebrow: string;
  title: ReactNode;
  lead?: ReactNode;
  /** Ilustração da marca (img/ic-*.png). */
  art?: string;
  /** Texto alternativo da ilustração (vazio = decorativa). */
  artAlt?: string;
  /** Classe de área (a-arq, a-etn, a-jar) para mudar a cor de fundo. */
  area?: string;
  /** Ilustração mais pequena (para desenhos altos, que de outro modo ocupam o hero todo). */
  artSmall?: boolean;
};

/** Cabeçalho das páginas interiores (.phero), como no protótipo. */
export function PageHero({ crumb, parent, eyebrow, title, lead, art, artAlt = "", area, artSmall }: Props) {
  const t = useTranslations("Site");
  return (
    <section className={`phero${area ? ` ${area}` : ""}`}>
      <div className="container">
        <div className="phero-tx">
        <div className="crumbs">
          <Link href="/">{t("home")}</Link>
          <span>/</span>
          {parent && (
            <>
              <Link href={parent.href}>{parent.label}</Link>
              <span>/</span>
            </>
          )}
          <span>{crumb}</span>
        </div>
        <div className="eyebrow">{eyebrow}</div>
        <h1>{title}</h1>
        {lead && <p className="lead">{lead}</p>}
        </div>
        {art && <img alt={artAlt} className={artSmall ? "art sm" : "art"} src={art} />}
      </div>
    </section>
  );
}
