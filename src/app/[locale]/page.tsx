import { setRequestLocale } from "next-intl/server";
import { HomeHero } from "@/components/home/HomeHero";
import { HomeMotion } from "@/components/home/HomeMotion";
import { PageMotion } from "@/components/site/SiteMotion";
import { Destaque } from "@/components/site/Destaque";
import { Education, Exhibitions, Geal, Guardian, Research, Visit, VisitBar } from "@/components/home/HomeSections";

type Props = {
  params: Promise<{ locale: string }>;
};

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
