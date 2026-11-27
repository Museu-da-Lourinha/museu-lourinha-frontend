import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { Link } from "@/i18n/navigation";
import { ROUTES } from "@/data/navigation";

type Props = {
  params: Promise<{ locale: string }>;
};

/** Página de confirmação do formulário de visitas escolares (só PT, como no protótipo). */
export async function generateMetadata({ params }: Props) {
  const { locale } = await params;
  if (locale !== "pt") return {};
  const t = await getTranslations({ locale, namespace: "ObrigadoPage" });
  return { title: t("meta"), robots: { index: false, follow: false } };
}

export default async function ObrigadoPage({ params }: Props) {
  const { locale } = await params;
  if (locale !== "pt") notFound();
  setRequestLocale(locale);
  const t = await getTranslations("ObrigadoPage");

  return (
    <section className="sec" style={{ minHeight: "70vh", display: "flex", alignItems: "center" }}>
      <div className="container" style={{ textAlign: "center", maxWidth: 640 }}>
        <div className="eyebrow" style={{ color: "var(--azulao)" }}>
          {t("eyebrow")}
        </div>
        <h1 className="h2" style={{ margin: "10px 0 20px" }}>
          {t("title")}
        </h1>
        <p style={{ fontSize: 18, color: "var(--muted)", marginBottom: 34 }}>{t("text")}</p>
        <Link className="btn btn-az" href={`${ROUTES.visitar}#visitas-escolares`}>
          {t("cta")}
        </Link>
      </div>
    </section>
  );
}
