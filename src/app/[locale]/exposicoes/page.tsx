/* eslint-disable @next/next/no-img-element */
import { getTranslations, setRequestLocale } from "next-intl/server";
import { hasLocale } from "next-intl";
import { notFound } from "next/navigation";
import { routing } from "@/i18n/routing";
import { ROUTES } from "@/data/navigation";
import { PageHero } from "@/components/site/PageHero";
import { SubNav } from "@/components/site/SubNav";
import { NextPage } from "@/components/site/NextPage";
import { PageMotion } from "@/components/site/SiteMotion";
import { BreadcrumbJsonLd } from "@/components/site/JsonLd";
import { excerpt, pageMetadata } from "@/lib/seo";

type Props = {
  params: Promise<{ locale: string }>;
};

/** Um bloco por área; `rev` inverte a ordem imagem/texto (alternado, como no protótipo). */
const BLOCKS = [
  { key: "pal", id: "paleontologia", area: "a-pal", rev: false, img: "/img/pal-torvosaurus.jpg",
    ills: ["/img/ic-pegada-azulao.png", "/img/ic-sauropode-azulao.png", "/img/ic-amonite-azulao.png"], big: "/img/ic-trex-azulao.png" },
  { key: "arq", id: "arqueologia", area: "a-arq", rev: true, img: "/img/arq-craneos.jpg",
    ills: ["/img/ic-biface-grena.png", "/img/ic-cranio-grena.png", "/img/ic-concha-grena.png"], big: "/img/ic-cranio-grena.png" },
  { key: "etn", id: "etnografia", area: "a-etn", rev: false, img: "/img/assets/exposicoes/slide-1-etnografia.png",
    ills: ["/img/ic-bilha-laranja.png", "/img/ic-roda-fiar-laranja.png", "/img/ic-anfora-laranja.png"], big: "/img/ic-roda-fiar-laranja.png" },
  { key: "jar", id: "jardim-jurassico", area: "a-jar", rev: true, img: "/img/assets/exposicoes/slide-4-jardim.jpg",
    ills: ["/img/ic-ginkgo-floresta.png", "/img/ic-feto-floresta.png"], big: "/img/ic-feto-floresta.png" },
];

export async function generateMetadata({ params }: Props) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "ExposicoesPage" });
  return pageMetadata({ locale, path: "/exposicoes", title: t("meta"), description: excerpt(t("lead")) });
}

export default async function ExposicoesPage({ params }: Props) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const t = await getTranslations("ExposicoesPage");

  return (
    <>
      <PageHero crumb={t("crumb")} eyebrow={t("eyebrow")} title={t("title")} lead={t("lead")} art="/img/ic-sauropode-lima.png" />
      <SubNav label={t("subnav.label")} items={BLOCKS.map(({ id }) => ({ id, label: t(`subnav.${id}`) }))} />

      {BLOCKS.map((b) => (
        <section key={b.key} className={`expo-block ${b.area}${b.rev ? " rev" : ""}`} id={b.id}>
          <div className="in">
            <div className="ph curtain">
              <img alt={t(`blocks.${b.key}.alt`)} data-par="" src={b.img} />
            </div>
            <div className="tx">
              <span className="tag reveal">{t(`blocks.${b.key}.tag`)}</span>
              <h2 className="reveal">{t(`blocks.${b.key}.title`)}</h2>
              <div className="reveal">
                <p className="lead">{t(`blocks.${b.key}.lead`)}</p>
                {t.has(`blocks.${b.key}.list`) && (
                  <ul className="expo-list">
                    {(t.raw(`blocks.${b.key}.list`) as string[]).map((li) => (
                      <li key={li}>{li}</li>
                    ))}
                  </ul>
                )}
                {(t.raw(`blocks.${b.key}.text`) as string[]).map((p) => (
                  <p key={p}>{p}</p>
                ))}
              </div>
              <div className="ills reveal">
                {b.ills.map((src) => (
                  <img key={src} alt="" src={src} />
                ))}
              </div>
              <img alt="" className="big-ill" src={b.big} />
            </div>
          </div>
        </section>
      ))}

      <NextPage href={ROUTES.visitar} small={t("next.small")} label={t("next.label")} />
      <BreadcrumbJsonLd locale={locale} items={[{ name: t("crumb"), path: "/exposicoes" }]} />
      <PageMotion />
    </>
  );
}
