import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin();

const STRAPI_URL = new URL(
  process.env.NEXT_PUBLIC_STRAPI_URL || "http://localhost:1337"
);

/** Loja online ligada (site v2). Igual a SITE_V2 em src/lib/features.ts. */
const SHOP_OPEN = process.env.NEXT_PUBLIC_BILHETEIRA === "propria";

/**
 * Redirects permanentes do site WordPress atual (museulourinha.org) para as rotas novas.
 * Cada linha é [caminho antigo, rota nova], ambos sem idioma ("" = página inicial).
 * Geram-se duas versões: o caminho em português (sem prefixo) vai para /pt, e o mesmo
 * caminho com /en (TranslatePress) vai para /en. A primeira regra que corresponde ganha,
 * por isso as mais específicas vêm primeiro.
 * Conteúdo que o site novo não tem (notícias, arquivo, eventos, CIID…) vai para a página
 * mais próxima ou para a inicial, para não se perderem as visitas nem os links de fora.
 */
const OLD_SITE: [string, string][] = [
  ["/home", ""],
  ["/home-2", ""],
  ["/homepage", ""],
  // Museu
  ["/museu/o-museu", "/museu#sobre-nos"],
  ["/museu/a-equipa", "/museu#equipa"],
  ["/team/:path*", "/museu#equipa"],
  ["/team_designation/:path*", "/museu#equipa"],
  ["/museu/voluntariado", "/apoiar#ser-voluntario"],
  ["/museu/doacoes-de-pecas", "/apoiar"],
  ["/museu/colaboracoes", "/geal#colaboracoes"],
  ["/informacoes/emprego", "/museu"],
  // Investigação
  ["/museu/investigacao/:path*", "/investigacao-cientifica"],
  ["/laboratorio-de-preparacao-e-conservacao", "/investigacao-cientifica#laboratorio"],
  ["/laboratorio-de-processamento-de-imagem", "/investigacao-cientifica#laboratorio"],
  ["/ciid-concurso-de-ilustracao/:path*", "/investigacao-cientifica#projectos-de-investigacao"],
  ["/aviso-de-abertura-de-candidaturas-para-o-piihm", "/investigacao-cientifica"],
  ["/documentos-piihm", "/investigacao-cientifica"],
  ["/piihm-2019", "/investigacao-cientifica"],
  // GEAL
  ["/geal/o-geal/estatutos", "/geal#estatutos"],
  ["/geal/o-geal/:path*", "/geal"],
  ["/geal/orgaos-sociais/mesa-da-assembleia-geral/:path*", "/geal#assembleia-geral"],
  ["/geal/orgaos-sociais/:path*", "/geal#orgaos-sociais"],
  ["/geal/conselho-cientifico", "/geal#orgaos-sociais"],
  ["/fundadores-do-geal", "/geal#historia-fundadores"],
  // Exposições
  ["/exposicoes/atlantico/arqueologia/:path*", "/exposicoes#arqueologia"],
  ["/exposicoes/atlantico/paleontologia/:path*", "/exposicoes#paleontologia"],
  ["/exposicoes/dinossauros-da-lourinha", "/exposicoes#paleontologia"],
  ["/exposicoes/etnografia/:path*", "/exposicoes#etnografia"],
  ["/exposicoes/:path+", "/exposicoes"],
  ["/exposicao-o-coleccionismo-uma-pequena-homenagem-aos-doadores-do-museu-da-lourinha", "/exposicoes"],
  // Visitar
  ["/informacoes/visita/escolas", "/visitar#visitas-escolares"],
  ["/informacoes/visita/onde-estamos", "/visitar#onde-estamos"],
  ["/informacoes/visita/horario", "/visitar#horario"],
  ["/informacoes/visita/visitas-guiadas", "/visitar#planear-visita"],
  ["/informacoes/visita/precario", "/bilheteira"],
  ["/informacoes/visita/:path*", "/visitar"],
  ["/visitas-com-sabores", "/visitar"],
  ["/informacoes/contactos", "/visitar#onde-estamos"],
  ["/contacts", "/visitar#onde-estamos"],
  ["/informacoes/arquivo/:path*", ""],
  ["/informacoes", "/visitar"],
  // Textos legais (o URL da app está publicado nas lojas de aplicações)
  ["/politica-de-privacidade-rgpd/app-politica-de-privacidade", "/politica-de-privacidade-app"],
  ["/politica-de-privacidade-rgpd", "/politica-de-privacidade"],
  ["/cookie-policy", "/politica-de-cookies"],
  // Loja (escondida enquanto o site v2 não estiver ligado)
  ["/loja/:path*", SHOP_OPEN ? "/loja-online" : ""],
  ["/category/loja", SHOP_OPEN ? "/loja-online" : ""],
  ["/category/lojanovidades", SHOP_OPEN ? "/loja-online" : ""],
  ["/category/lojapromocoes", SHOP_OPEN ? "/loja-online" : ""],
  // Notícias, categorias e páginas técnicas do WordPress
  ["/category/lista-dinosauros-pt/:path*", "/exposicoes#paleontologia"],
  ["/category/paleontologia", "/exposicoes#paleontologia"],
  ["/category/arqueologia", "/exposicoes#arqueologia"],
  ["/category/ciid", "/investigacao-cientifica#projectos-de-investigacao"],
  ["/category/:path*", ""],
  ["/noticias", ""],
  ["/events/:path*", ""],
  ["/site-map", ""],
  ["/mapa_website", ""],
  ["/test-speed", ""],
  // Notícias datadas (/2017/04/05/titulo/)
  ["/:year(\\d{4})/:path*", ""],
];

/** Rotas de versões anteriores deste projeto Next.js (já com idioma). */
const OLD_APP_REDIRECTS: [string, string][] = [
  ["/:locale(pt|en)/sobre-nos", "/:locale/museu"],
  ["/:locale(pt|en)/sobre", "/:locale/museu"],
  ["/:locale(pt|en)/visita", "/:locale/visitar"],
  ["/:locale(pt|en)/educacao", "/:locale/visitar#visitas-escolares"],
  ["/:locale(pt|en)/contactos", "/:locale/visitar#onde-estamos"],
  ["/:locale(pt|en)/guardiao-do-museu", "/:locale/guardioes"],
  ["/:locale(pt|en)/loja", SHOP_OPEN ? "/:locale/loja-online" : "/:locale"],
  ["/:locale(pt|en)/investigacao", "/:locale/investigacao-cientifica"],
];

const REDIRECTS: [string, string][] = [
  ...OLD_SITE.flatMap(([source, dest]): [string, string][] => [
    [source, `/pt${dest}`],
    [`/en${source}`, `/en${dest}`],
  ]),
  ...OLD_APP_REDIRECTS,
];

/**
 * Atalhos do alojamento antigo (cPanel) que a equipa usa: museulourinha.org/webmail e /cpanel.
 * Depois da passagem do domínio para o Vercel seguem para os subdomínios que continuam no
 * servidor do email. Temporários (302): o destino muda quando o email mudar de servidor.
 */
const MAIL_SHORTCUTS = [
  { source: "/webmail", destination: "https://webmail.museulourinha.org/", permanent: false },
  { source: "/cpanel", destination: "https://cpanel.museulourinha.org/", permanent: false },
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
  redirects: async () => [
    ...MAIL_SHORTCUTS,
    ...REDIRECTS.map(([source, destination]) => ({ source, destination, permanent: true })),
  ],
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
