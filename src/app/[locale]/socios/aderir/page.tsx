import { getTranslations, setRequestLocale } from "next-intl/server";
import { hasLocale } from "next-intl";
import { notFound } from "next/navigation";
import { routing } from "@/i18n/routing";
import { Link } from "@/i18n/navigation";
import { ROUTES } from "@/data/navigation";
import { NOINDEX } from "@/lib/seo";
import { PageHero } from "@/components/site/PageHero";
import { JoinForm } from "@/components/socios/JoinForm";
import { ONLINE_TIERS, TIER_PRICE, currentYear } from "@/lib/socios/tiers";
import { formatPrice } from "@/lib/bilheteira/catalog";

type Props = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ modalidade?: string }>;
};

export async function generateMetadata({ params }: Props) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "SociosPage.join" });
  return { ...NOINDEX, title: t("meta") };
}

/** Inscrição online (modalidades com valor fixo; Mecenas trata-se com o Museu). */
export default async function AderirPage({ params, searchParams }: Props) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const { modalidade } = await searchParams;
  const t = await getTranslations("SociosPage");
  const tiers = ONLINE_TIERS.map((v) => ({ value: v, label: t(`dash.tiers.${v}`), price: formatPrice(TIER_PRICE[v]!, locale) }));
  const initial = (ONLINE_TIERS as readonly string[]).includes(modalidade ?? "") ? modalidade! : "individual";

  return (
    <>
      <PageHero crumb={t("join.crumb")} parent={{ href: ROUTES.guardioes, label: t("eyebrow") }} eyebrow={t("eyebrow")} title={t("join.title")} lead={t("join.lead")} art="/img/ic-pegada-lima.png" artSmall />
      <section className="sec">
        <div className="container">
          <JoinForm initialTier={initial} locale={locale} tiers={tiers} year={currentYear()} />
          <p className="socio-foot">
            {t("join.already")} <Link href="/socios">{t("join.login")}</Link>
          </p>
        </div>
      </section>
    </>
  );
}
