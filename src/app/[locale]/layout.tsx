import type { Metadata } from "next";
import { NextIntlClientProvider } from "next-intl";
import { getMessages, getTranslations, setRequestLocale } from "next-intl/server";
import { hasLocale } from "next-intl";
import { notFound } from "next/navigation";
import { routing } from "@/i18n/routing";
import { SiteHeader } from "@/components/site/SiteHeader";
import { SiteFooter } from "@/components/site/SiteFooter";
import { SiteMotion } from "@/components/site/SiteMotion";
import { Lightbox } from "@/components/site/Lightbox";
import { JsonLd } from "@/components/site/JsonLd";
import { shopIsOpen } from "@/lib/shop/store.server";
import { SITE_V2 } from "@/lib/features";
import { DEFAULT_SHARE_IMAGE, SITE_NAME, isIndexable, publicSiteUrl, siteJsonLd } from "@/lib/seo";

type Props = {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
};

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

/**
 * Metadados base de todas as páginas. Canonical e hreflang são definidos por cada
 * página (pageMetadata em src/lib/seo.ts), para nunca herdarem os da homepage.
 */
export async function generateMetadata({ params }: Omit<Props, "children">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "HomePage" });
  const description = t("meta.description");
  return {
    title: { default: SITE_NAME, template: `%s | ${SITE_NAME}` },
    description,
    metadataBase: new URL(publicSiteUrl()),
    applicationName: SITE_NAME,
    openGraph: {
      type: "website",
      siteName: SITE_NAME,
      locale: locale === "en" ? "en_GB" : "pt_PT",
      images: [{ ...DEFAULT_SHARE_IMAGE, alt: SITE_NAME }],
    },
    twitter: { card: "summary_large_image", images: [DEFAULT_SHARE_IMAGE.url] },
    ...(isIndexable() ? {} : { robots: { index: false, follow: false } }),
  };
}

export default async function LocaleLayout({ children, params }: Props) {
  const { locale } = await params;

  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }

  setRequestLocale(locale);
  const messages = await getMessages();
  const tHome = await getTranslations({ locale, namespace: "HomePage" });
  const shopOpen = SITE_V2 && (await shopIsOpen());

  return (
    <NextIntlClientProvider messages={messages}>
      <JsonLd data={siteJsonLd(locale, tHome("meta.description"))} />
      <SiteHeader shopOpen={shopOpen} />
      <main id="main" tabIndex={-1}>{children}</main>
      <SiteFooter shopOpen={shopOpen} />
      <Lightbox />
      <SiteMotion />
    </NextIntlClientProvider>
  );
}
