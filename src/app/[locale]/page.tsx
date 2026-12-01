import { getTranslations, setRequestLocale } from "next-intl/server";
import { excerpt, pageMetadata } from "@/lib/seo";
import { HomeHero } from "@/components/home/HomeHero";
import { HomeMotion } from "@/components/home/HomeMotion";
import { PageMotion } from "@/components/site/SiteMotion";
import { Destaque } from "@/components/site/Destaque";
import { Education, Exhibitions, Geal, Guardian, Research, Visit, VisitBar } from "@/components/home/HomeSections";

type Props = {
  params: Promise<{ locale: string }>;
};

/** Descrição a partir do texto do hero (copy do Museu). */
export async function generateMetadata({ params }: Props) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "HomePage" });
  return pageMetadata({ locale, path: "", description: excerpt(t("hero.title"), t("hero.p1"), t("hero.p2")) });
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
      <Geal />
      <Destaque />
      <PageMotion />
      <HomeMotion />
    </>
  );
}
