import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin();

const STRAPI_URL = new URL(
  process.env.NEXT_PUBLIC_STRAPI_URL || "http://localhost:1337"
);

/**
 * Redirects permanentes de URLs antigos para as rotas novas:
 * - site WordPress atual (museulourinha.org), sem prefixo de idioma → versão PT;
 * - rotas de versões anteriores deste projeto Next.js.
 * Só entram os mapeamentos claros; o resto (notícias, CIID, peças da exposição…) dá 404.
 */
const OLD_SITE_REDIRECTS: [string, string][] = [
  ["/home", "/pt"],
  ["/home-2", "/pt"],
  ["/homepage", "/pt"],
  ["/museu/o-museu", "/pt/museu#sobre-nos"],
  ["/museu/a-equipa", "/pt/museu#equipa"],
  ["/museu/voluntariado", "/pt/apoiar#ser-voluntario"],
  ["/museu/doacoes-de-pecas", "/pt/apoiar"],
  ["/museu/investigacao/:path*", "/pt/investigacao-cientifica"],
  ["/laboratorio-de-preparacao-e-conservacao", "/pt/investigacao-cientifica#laboratorio"],
  ["/laboratorio-de-processamento-de-imagem", "/pt/investigacao-cientifica#laboratorio"],
  ["/geal/o-geal/estatutos", "/pt/geal#estatutos"],
  ["/geal/o-geal/:path*", "/pt/geal"],
  ["/geal/orgaos-sociais/mesa-da-assembleia-geral/:path*", "/pt/geal#assembleia-geral"],
  ["/geal/orgaos-sociais/:path*", "/pt/geal#orgaos-sociais"],
  ["/geal/conselho-cientifico", "/pt/geal#orgaos-sociais"],
  ["/fundadores-do-geal", "/pt/geal#historia-fundadores"],
  ["/exposicoes/:path+", "/pt/exposicoes"],
  ["/informacoes/visita/escolas", "/pt/visitar#visitas-escolares"],
  ["/informacoes/visita/onde-estamos", "/pt/visitar#onde-estamos"],
  ["/informacoes/visita/horario", "/pt/visitar#horario"],
  ["/informacoes/visita/visitas-guiadas", "/pt/visitar#planear-visita"],
  ["/informacoes/visita/precario", "/pt/bilheteira"],
  ["/informacoes/visita", "/pt/visitar"],
  ["/informacoes", "/pt/visitar"],
  ["/informacoes/contactos", "/pt/visitar#onde-estamos"],
  ["/contacts", "/pt/visitar#onde-estamos"],
  ["/loja/:path*", "/pt/loja-online"],
  // Rotas antigas deste projeto (com idioma).
  ["/:locale(pt|en)/sobre-nos", "/:locale/museu"],
  ["/:locale(pt|en)/sobre", "/:locale/museu"],
  ["/:locale(pt|en)/visita", "/:locale/visitar"],
  ["/:locale(pt|en)/educacao", "/:locale/visitar#visitas-escolares"],
  ["/:locale(pt|en)/contactos", "/:locale/visitar#onde-estamos"],
  ["/:locale(pt|en)/guardiao-do-museu", "/:locale/guardioes"],
  ["/:locale(pt|en)/loja", "/:locale/loja-online"],
  ["/:locale(pt|en)/investigacao", "/:locale/investigacao-cientifica"],
];

/** Páginas que nunca se indexam, mesmo que alguém as ligue de fora. */
const NOINDEX_PATHS = [
  "/backoffice/:path*",
  // /api/media serve as imagens do backoffice (podem ser imagens de partilha).
  "/api/:path((?!media/).*)",
  "/:locale/bilheteira/encomenda/:path*",
  "/:locale/bilheteira/pagamento-teste/:path*",
];

/**
 * CSP do backoffice (mesma origem que o site público, por isso tem de ser fechado):
 * só scripts, estilos, imagens e pedidos do próprio site. 'unsafe-inline' nos scripts
 * é necessário ao Next sem nonces; 'unsafe-eval' só em desenvolvimento (React Refresh).
 */
const BACKOFFICE_CSP = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${process.env.NODE_ENV === "development" ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https://*.public.blob.vercel-storage.com",
  "font-src 'self' data:",
  // Vercel Blob: carregamento direto de PDFs a partir do browser.
  "connect-src 'self' https://vercel.com https://*.blob.vercel-storage.com",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'",
].join("; ");

const nextConfig: NextConfig = {
  redirects: async () =>
    OLD_SITE_REDIRECTS.map(([source, destination]) => ({ source, destination, permanent: true })),
  experimental: {
    // Fotografias carregadas no backoffice (são reduzidas no servidor antes de guardar).
    serverActions: { bodySizeLimit: "12mb" },
  },
  images: {
    remotePatterns: [
      {
        protocol: STRAPI_URL.protocol.replace(":", "") as "http" | "https",
        hostname: STRAPI_URL.hostname,
        port: STRAPI_URL.port,
        pathname: "/uploads/**",
      },
    ],
  },
  headers: async () => [
    {
      source: "/(.*)",
      headers: [
        { key: "X-Frame-Options", value: "DENY" },
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
        // Mínimo para todo o site (não restringe scripts/estilos, que o site público vai buscar a CDNs).
        { key: "Content-Security-Policy", value: "frame-ancestors 'none'; base-uri 'self'; object-src 'none'" },
        {
          key: "Permissions-Policy",
          value: "camera=(), microphone=(), geolocation=()",
        },
      ],
    },
    ...NOINDEX_PATHS.map((source) => ({
      source,
      headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }],
    })),
    {
      // Backoffice: a câmara é usada no check-in (leitura de QR).
      source: "/backoffice/:path*",
      headers: [
        { key: "Permissions-Policy", value: "camera=(self), microphone=(), geolocation=()" },
        { key: "Content-Security-Policy", value: BACKOFFICE_CSP },
      ],
    },
  ],
};

export default withNextIntl(nextConfig);
