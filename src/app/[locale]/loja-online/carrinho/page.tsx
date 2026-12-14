import { getTranslations, setRequestLocale } from "next-intl/server";
import { hasLocale } from "next-intl";
import { notFound } from "next/navigation";
import { routing } from "@/i18n/routing";
import { Link } from "@/i18n/navigation";
import { ROUTES } from "@/data/navigation";
import { NOINDEX } from "@/lib/seo";
import { ShopBar } from "@/components/loja/ShopBar";
import { ShopNotes } from "@/components/loja/ShopState";
import { Checkout } from "@/components/loja/Checkout";
import { shopAccess } from "@/lib/shop/store.server";
import { countryOptions } from "@/lib/shop/countries";
import { invoicingEnabled } from "@/lib/bilheteira/invoice.server";

type Props = { params: Promise<{ locale: string }> };

export const dynamic = "force-dynamic";
export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Loja.checkout" });
  return { ...NOINDEX, title: `${t("title")} · ${(await getTranslations({ locale, namespace: "LojaPage" }))("meta")}` };
}

/** Loja online: carrinho e checkout. */
export default async function CarrinhoPage({ params }: Props) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const access = await shopAccess();
  if (!access.visible) notFound();
  const t = await getTranslations("Loja.checkout");
  const lp = await getTranslations("LojaPage");
  const site = await getTranslations("Site");
  return (
    <>
      <div className="pdp-top" />
      <ShopBar />
      <section className="sec shop a-pal">
        <div className="container">
          <nav aria-label="Breadcrumb" className="crumbs dark">
            <Link href="/">{site("home")}</Link>
            <span>/</span>
            <Link href={ROUTES.loja}>{lp("crumb")}</Link>
            <span>/</span>
            <span>{t("title")}</span>
          </nav>
          <ShopNotes access={access} />
          <h1 className="h2 co-title">{t("title")}</h1>
          <Checkout countries={countryOptions(locale)} invoiceAuto={invoicingEnabled()} />
        </div>
      </section>
    </>
  );
}
