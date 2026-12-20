import type { Metadata } from "next";
import { routing } from "@/i18n/routing";
import { siteUrl } from "@/lib/bilheteira/site-url";
import { SCHEDULE, easterSunday } from "@/lib/museum-hours";

/**
 * SEO comum: URL pública, metadados por página (canonical, hreflang, Open Graph,
 * Twitter) e dados estruturados (JSON-LD).
 *
 * O domínio nunca está escrito no código: vem de SITE_URL (ou NEXT_PUBLIC_SITE_URL),
 * e na Vercel do domínio do deployment. Tem de estar definido no build de produção,
 * porque as páginas estáticas guardam os metadados gerados nesse momento.
 */

export const SITE_NAME = "Museu da Lourinhã";

/** Imagem por omissão para partilhas (Open Graph / Twitter). */
export const DEFAULT_SHARE_IMAGE = { url: "/img/fachada-museu.jpg", width: 1800, height: 1203 };

const OG_LOCALE: Record<string, string> = { pt: "pt_PT", en: "en_GB" };

/** URL pública do site, sem barra final. */
export function publicSiteUrl(): string {
  const env = process.env.SITE_URL || process.env.NEXT_PUBLIC_SITE_URL;
  return env ? env.replace(/\/$/, "") : siteUrl();
}

/** Só a produção é indexável; previews da Vercel e desenvolvimento local ficam noindex. */
export function isIndexable(): boolean {
  if (process.env.VERCEL_ENV) return process.env.VERCEL_ENV === "production";
  return process.env.NODE_ENV === "production";
}

/** URL absoluto de uma página: `path` sem locale (ex.: "/museu", "" para a homepage). */
export function absUrl(locale: string, path = ""): string {
  return `${publicSiteUrl()}/${locale}${path}`;
}

/** Texto corrido para meta description: sem HTML, até ~160 caracteres, cortado numa frase ou palavra. */
export function excerpt(...parts: (string | undefined)[]): string {
  const max = 160;
  const text = parts
    .filter(Boolean)
    .join(" ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim();
  if (text.length <= max) return text;
  const cut = text.slice(0, max);
  const sentence = Math.max(cut.lastIndexOf(". "), cut.lastIndexOf("! "), cut.lastIndexOf("? "));
  if (sentence >= 80) return cut.slice(0, sentence + 1);
  return cut.slice(0, cut.lastIndexOf(" ")).replace(/[,;:·–—-]$/, "") + "…";
}

type PageMeta = {
  locale: string;
  /** Caminho sem locale: "" (homepage), "/museu", "/bilheteira/visita-livre"… */
  path: string;
  /** Título da página (o layout acrescenta " | Museu da Lourinhã"). */
  title?: string;
  description?: string;
  image?: { url: string; width?: number; height?: number; alt?: string };
  /** Páginas privadas ou sem valor de pesquisa (encomendas, pesquisa interna…). */
  noindex?: boolean;
};

/** Metadados completos de uma página pública, iguais em estrutura nas duas línguas. */
export function pageMetadata({ locale, path, title, description, image, noindex }: PageMeta): Metadata {
  const url = absUrl(locale, path);
  const fullTitle = title ? `${title} | ${SITE_NAME}` : SITE_NAME;
  const img = image ?? { ...DEFAULT_SHARE_IMAGE, alt: SITE_NAME };
  const languages: Record<string, string> = Object.fromEntries(routing.locales.map((l) => [l, absUrl(l, path)]));
  languages["x-default"] = absUrl(routing.defaultLocale, path);

  return {
    ...(title ? { title } : { title: { absolute: SITE_NAME } }),
    ...(description ? { description } : {}),
    alternates: { canonical: url, languages },
    openGraph: {
      type: "website",
      siteName: SITE_NAME,
      title: fullTitle,
      ...(description ? { description } : {}),
      url,
      locale: OG_LOCALE[locale] ?? OG_LOCALE.pt,
      alternateLocale: routing.locales.filter((l) => l !== locale).map((l) => OG_LOCALE[l]),
      images: [img],
    },
    twitter: {
      card: "summary_large_image",
      title: fullTitle,
      ...(description ? { description } : {}),
      images: [img.url],
    },
    ...(noindex || !isIndexable() ? { robots: { index: false, follow: true } } : {}),
  };
}

/** Metadados de páginas que nunca se indexam (encomendas, pagamentos de teste, confirmações). */
export const NOINDEX: Metadata = { robots: { index: false, follow: false } };

// ---------------------------------------------------------------------------
// JSON-LD
// ---------------------------------------------------------------------------

const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

const hhmm = (x: number) => `${String(Math.floor(x)).padStart(2, "0")}:${String(Math.round((x % 1) * 60)).padStart(2, "0")}`;
const ymd = (y: number, m: number, d: number) => `${y}-${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;

/**
 * Horário em schema.org, a partir de SCHEDULE (o mesmo do "Aberto agora"):
 * setembro–junho de terça a domingo, julho–agosto todos os dias, e os dias de fecho
 * (1 jan, 1 mai, 25 dez, domingo de Páscoa). schema.org não tem "todos os anos", por isso
 * sai o ano corrente e o seguinte (as páginas estáticas continuam válidas até ao próximo build).
 */
export function openingHours(from = new Date().getFullYear()) {
  const years = [from, from + 1].map(yearHours);
  return {
    openingHoursSpecification: years.flatMap((y) => y.openingHoursSpecification),
    specialOpeningHoursSpecification: years.flatMap((y) => y.specialOpeningHoursSpecification),
  };
}

function yearHours(year: number) {
  const [sumFrom, sumTo] = [SCHEDULE.summer.months[0], SCHEDULE.summer.months[SCHEDULE.summer.months.length - 1]];
  const regularDays = DAYS.filter((_, i) => i !== SCHEDULE.regular.closedWeekday);
  const slots = (pm: readonly [number, number], days: string[], validFrom: string, validThrough: string) =>
    [SCHEDULE.am, pm].map(([o, c]) => ({
      "@type": "OpeningHoursSpecification",
      dayOfWeek: days,
      opens: hhmm(o),
      closes: hhmm(c),
      validFrom,
      validThrough,
    }));
  const lastDay = (m: number) => new Date(Date.UTC(year, m + 1, 0)).getUTCDate();

  const regular = [
    ...slots(SCHEDULE.regular.pm, regularDays, ymd(year, 0, 1), ymd(year, sumFrom - 1, lastDay(sumFrom - 1))),
    ...slots(SCHEDULE.regular.pm, regularDays, ymd(year, sumTo + 1, 1), ymd(year, 11, 31)),
  ];
  const summer = slots(SCHEDULE.summer.pm, DAYS, ymd(year, sumFrom, 1), ymd(year, sumTo, lastDay(sumTo)));

  const [em, ed] = easterSunday(year);
  const closed = [...SCHEDULE.holidays, [em, ed] as const].map(([m, d]) => {
    const date = ymd(year, m, d);
    return { "@type": "OpeningHoursSpecification", opens: "00:00", closes: "00:00", validFrom: date, validThrough: date };
  });

  return { openingHoursSpecification: [...regular, ...summer], specialOpeningHoursSpecification: closed };
}

/** Grafo do Museu (Organization + Museum/TouristAttraction + WebSite), igual em todas as páginas. */
export function siteJsonLd(locale: string, description?: string) {
  const base = publicSiteUrl();
  const sameAs = ["https://facebook.com/museudalourinha", "https://instagram.com/museulourinha"];
  const address = {
    "@type": "PostalAddress",
    streetAddress: "Rua João Luís de Moura, 95",
    postalCode: "2530-158",
    addressLocality: "Lourinhã",
    addressRegion: "Lisboa",
    addressCountry: "PT",
  };
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": `${base}/#organization`,
        name: SITE_NAME,
        url: `${base}/${locale}`,
        logo: `${base}/img/logo-azulao.png`,
        email: "geral@museulourinha.org",
        telephone: "+351261414003",
        address,
        sameAs,
        parentOrganization: {
          "@type": "Organization",
          name: "GEAL — Grupo de Etnologia e Arqueologia da Lourinhã",
          url: `${base}/${locale}/geal`,
        },
      },
      {
        "@type": ["Museum", "TouristAttraction"],
        "@id": `${base}/#museum`,
        name: SITE_NAME,
        ...(description ? { description } : {}),
        url: `${base}/${locale}`,
        image: `${base}${DEFAULT_SHARE_IMAGE.url}`,
        logo: `${base}/img/logo-azulao.png`,
        telephone: "+351261414003",
        email: "geral@museulourinha.org",
        address,
        geo: { "@type": "GeoCoordinates", latitude: 39.24196, longitude: -9.31326 },
        hasMap: "https://www.google.com/maps/search/?api=1&query=Museu+da+Lourinh%C3%A3",
        publicAccess: true,
        sameAs,
        ...openingHours(),
      },
      {
        "@type": "WebSite",
        "@id": `${base}/#website`,
        name: SITE_NAME,
        url: `${base}/${locale}`,
        inLanguage: locale === "en" ? "en" : "pt-PT",
        publisher: { "@id": `${base}/#organization` },
      },
    ],
  };
}

/** BreadcrumbList igual às breadcrumbs visíveis do `.phero` (Início / … / página). */
export function breadcrumbJsonLd(locale: string, homeLabel: string, items: { name: string; path: string }[]) {
  const all = [{ name: homeLabel, path: "" }, ...items];
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: all.map((it, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: it.name,
      item: absUrl(locale, it.path),
    })),
  };
}

/** Escapa `<` para o JSON não poder fechar a tag <script>. */
export function jsonLdHtml(data: unknown): { __html: string } {
  return { __html: JSON.stringify(data).replace(/</g, "\\u003c") };
}
