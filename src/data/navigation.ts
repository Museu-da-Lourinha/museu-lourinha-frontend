/**
 * Estrutura da navegação principal (desktop e menu móvel).
 * Os textos estão em messages/{locale}.json → Site.nav (chave = `key`).
 * Os hrefs não levam o prefixo de idioma: o Link do next-intl acrescenta-o.
 */

export const ROUTES = {
  home: "/",
  museu: "/museu",
  exposicoes: "/exposicoes",
  geal: "/geal",
  visitar: "/visitar",
  bilheteira: "/bilheteira",
  investigacao: "/investigacao-cientifica",
  guardioes: "/guardioes",
  apoiar: "/apoiar",
  loja: "/loja-online",
} as const;

export type NavChild = { key: string; href: string };
export type NavGroup = { key: string; href: string; children: NavChild[] };

export const NAV: NavGroup[] = [
  {
    key: "museu",
    href: ROUTES.museu,
    children: [
      { key: "sobreNos", href: `${ROUTES.museu}#sobre-nos` },
      { key: "missao", href: `${ROUTES.museu}#missao` },
      { key: "exposicoes", href: ROUTES.exposicoes },
      { key: "equipa", href: `${ROUTES.museu}#equipa` },
    ],
  },
  {
    key: "geal",
    href: ROUTES.geal,
    children: [
      { key: "historiaFundadores", href: `${ROUTES.geal}#historia-fundadores` },
      { key: "areasAtuacao", href: `${ROUTES.geal}#areas-de-atuacao` },
      { key: "estatutos", href: `${ROUTES.geal}#estatutos` },
      { key: "orgaosSociais", href: `${ROUTES.geal}#orgaos-sociais` },
      { key: "assembleiaGeral", href: `${ROUTES.geal}#assembleia-geral` },
    ],
  },
  {
    key: "visitar",
    href: ROUTES.visitar,
    children: [
      { key: "planearVisita", href: `${ROUTES.visitar}#planear-visita` },
      { key: "bilheteira", href: ROUTES.bilheteira },
      { key: "visitasEscolares", href: `${ROUTES.visitar}#visitas-escolares` },
      { key: "ondeEstamos", href: `${ROUTES.visitar}#onde-estamos` },
      { key: "mapaMuseu", href: `${ROUTES.visitar}#mapa-do-museu` },
      { key: "acessibilidade", href: `${ROUTES.visitar}#acessibilidade` },
      { key: "horario", href: `${ROUTES.visitar}#horario` },
    ],
  },
  {
    key: "investigacao",
    href: ROUTES.investigacao,
    children: [
      { key: "investigacao", href: `${ROUTES.investigacao}#investigacao` },
      { key: "equipaInvestigacao", href: `${ROUTES.investigacao}#equipa-de-investigacao` },
      { key: "projetos", href: `${ROUTES.investigacao}#projectos-de-investigacao` },
      { key: "producaoCientifica", href: `${ROUTES.investigacao}#artigos-cientificos` },
      { key: "laboratorio", href: `${ROUTES.investigacao}#laboratorio` },
      { key: "colecoes", href: `${ROUTES.investigacao}#coleccoes` },
    ],
  },
  {
    key: "guardioes",
    href: ROUTES.guardioes,
    children: [
      { key: "serGuardiao", href: `${ROUTES.guardioes}#ser-guardiao` },
      { key: "formasApoio", href: `${ROUTES.guardioes}#formas-de-apoio` },
      { key: "junteSe", href: `${ROUTES.guardioes}#junte-se-aos-guardioes` },
    ],
  },
  {
    key: "apoiar",
    href: ROUTES.apoiar,
    children: [
      { key: "apoieSuaManeira", href: `${ROUTES.apoiar}#apoie-a-sua-maneira` },
      { key: "serVoluntario", href: `${ROUTES.apoiar}#ser-voluntario` },
    ],
  },
];
