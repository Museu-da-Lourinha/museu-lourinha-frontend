import { getTranslations, setRequestLocale } from "next-intl/server";
import { hasLocale } from "next-intl";
import { notFound } from "next/navigation";
import { routing } from "@/i18n/routing";
import { PageHero } from "@/components/site/PageHero";
import { PageMotion } from "@/components/site/SiteMotion";
import { pageMetadata } from "@/lib/seo";
import { LEGAL_PATHS, LEGAL_PT, type LegalDoc } from "@/data/legal";

type Props = { params: Promise<{ locale: string }> };

export function legalMetadata(doc: LegalDoc) {
  return async function generateMetadata({ params }: Props) {
    const { locale } = await params;
    const t = await getTranslations({ locale, namespace: "LegalPage" });
    return pageMetadata({ locale, path: LEGAL_PATHS[doc], title: t(`${doc}.title`) });
  };
}

/** Página de texto legal: cabeçalho do site e o texto do Museu (só em português). */
export function legalPage(doc: LegalDoc) {
  return async function LegalPage({ params }: Props) {
    const { locale } = await params;
    if (!hasLocale(routing.locales, locale)) notFound();
    setRequestLocale(locale);
    const t = await getTranslations("LegalPage");

    return (
      <>
        <PageHero crumb={t(`${doc}.title`)} eyebrow={t("eyebrow")} title={t(`${doc}.title`)} />
        <section className="sec">
          <div className="container">
            {locale !== "pt" && (
              <p className="legal-note">
                {t("ptOnly")}
              </p>
            )}
            <div className="prose legal-text" lang="pt" dangerouslySetInnerHTML={{ __html: LEGAL_PT[doc] }} />
          </div>
        </section>
        <PageMotion />
      </>
    );
  };
}
