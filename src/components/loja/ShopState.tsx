/* eslint-disable @next/next/no-img-element */
import { getLocale, getTranslations } from "next-intl/server";
import { ROUTES } from "@/data/navigation";
import { PageHero } from "@/components/site/PageHero";
import { NextPage } from "@/components/site/NextPage";
import { PageMotion } from "@/components/site/SiteMotion";
import { BreadcrumbJsonLd } from "@/components/site/JsonLd";
import { loadStore, type ShopSettings } from "@/lib/shop/store.server";
import { tx, txOrNull } from "@/lib/shop/store";

/** Faixa no topo: pré-visualização (loja fechada, só a equipa vê) e o aviso escrito no backoffice. */
export async function ShopNotes({
  access,
}: {
  access: ShopSettings & { preview: boolean };
}) {
  const t = await getTranslations("Loja");
  const locale = await getLocale();
  const notice = txOrNull(access.notice, locale);
  if (!access.preview && !notice) return null;
  return (
    <>
      {access.preview && <p className="shopnote preview">{t("preview")}</p>}
      {notice && <p className="shopnote">{notice}</p>}
    </>
  );
}

/** Loja fechada ao público: as categorias (do backoffice) e "em breve". */
export async function ShopClosed() {
  const t = await getTranslations("LojaPage");
  const locale = await getLocale();
  const { categories } = await loadStore();
  return (
    <>
      <PageHero
        art="/img/ic-concha-grena.png"
        crumb={t("crumb")}
        eyebrow={t("eyebrow")}
        lead={t("lead")}
        title={t("title")}
      />
      <section className="sec" id="introducao">
        <div className="container">
          <div className="shopnote reveal">{t("note")}</div>
          <div className="cats stagger">
            {categories.map((c) => (
              <div key={c.id} className="cat reveal">
                {c.icon && <img alt="" src={c.icon} />}
                <h3>{tx(c.name, locale)}</h3>
                <div className="items">
                  {c.subs.map((s) => (
                    <span key={s.id}>{tx(s.name, locale)}</span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
      <NextPage
        href={ROUTES.visitar}
        label={t("next.label")}
        small={t("next.small")}
      />
      <BreadcrumbJsonLd
        items={[{ name: t("crumb"), path: "/loja-online" }]}
        locale={locale}
      />
      <PageMotion />
    </>
  );
}
