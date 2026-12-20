import { getTranslations, setRequestLocale } from "next-intl/server";
import { pageMetadata } from "@/lib/seo";
import { HomeHero } from "@/components/home/HomeHero";
import { HomeMotion } from "@/components/home/HomeMotion";
import { PageMotion } from "@/components/site/SiteMotion";
import { Destaque } from "@/components/site/Destaque";
import { Education, Exhibitions, Guardian, Research, Visit, VisitBar } from "@/components/home/HomeSections";

type Props = {
  params: Promise<{ locale: string }>;
};

/** Descrição para o Google (texto aprovado em 20/12/2026; o hero não muda). */
export async function generateMetadata({ params }: Props) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "HomePage" });
  return pageMetadata({ locale, path: "", description: t("meta.description") });
}

export default async function HomePage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);

  return (
    <>
      <HomeHero />
      <VisitBar />
      <Exhibitions />
      <Visit />
      <Education />
      <Research />
      <Guardian />
      <Destaque />
      <PageMotion />
      <HomeMotion />
    </>
  );
}
