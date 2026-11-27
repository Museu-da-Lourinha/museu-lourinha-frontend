import { getTranslations, setRequestLocale } from "next-intl/server";
import { hasLocale } from "next-intl";
import { notFound } from "next/navigation";
import { routing } from "@/i18n/routing";
import { PageShell } from "@/components/PageShell";
import { Section } from "@/components/Section";

type Props = {
  params: Promise<{ locale: string }>;
};

export async function generateMetadata({ params }: Props) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Site.nav.apoiar" });
  return { title: t("label") };
}

/** Provisório: a página será portada do protótipo (apoiar.html). */
export default async function ApoiarPage({ params }: Props) {
  const { locale } = await params;

  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }

  setRequestLocale(locale);
  const t = await getTranslations("Site.nav.apoiar");

  return (
    <PageShell eyebrow={t("label")} title={t("label")}>
      <Section id="apoie-a-sua-maneira" title={t("apoieSuaManeira")} />
      <Section id="ser-voluntario" title={t("serVoluntario")} />
    </PageShell>
  );
}
