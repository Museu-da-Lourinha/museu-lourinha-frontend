import { SITE_V2 } from "@/lib/features";

/**
 * Menu lateral do backoffice, por temas. Para uma área nova (ex.: Loja,
 * Guardiões, Conteúdos): acrescentar um grupo aqui e as páginas em
 * src/app/backoffice/(painel)/<tema>/.
 *
 * Cada item tem uma permissão (`perm`): quem não a tem não vê o item e a página
 * e as ações correspondentes ficam bloqueadas (requirePerm). As permissões de cada
 * pessoa escolhem-se em Utilizadores. `fullOnly`: só para quem tem acesso total.
 */
export type NavItem = { href: string; label: string; perm: string; fullOnly?: boolean };
/** `flat`: grupo de um só item, mostrado como link direto no topo do menu (como "Dashboard"). */
export type NavGroup = {
  key: string;
  label: string;
  items: NavItem[];
  flat?: boolean;
  /** Com `flat`: link direto no fim do menu, depois dos grupos. */
  bottom?: boolean;
  /** Só no site v2 (bilheteira própria, loja, sócios). Ver src/lib/features.ts. */
  v2?: boolean;
};

export const BACKOFFICE_NAV: NavGroup[] = [
  {
    key: "caixa",
    v2: true,
    label: "Caixa",
    items: [
      { href: "/backoffice/caixa", label: "Vender", perm: "caixa.vender" },
      { href: "/backoffice/caixa/sessao", label: "Abertura e fecho", perm: "caixa.sessao" },
      { href: "/backoffice/caixa/vendas", label: "Vendas da receção", perm: "caixa.vendas" },
      { href: "/backoffice/caixa/sessoes", label: "Histórico de caixa", perm: "caixa.sessoes" },
    ],
  },
  {
    key: "bilheteira",
    v2: true,
    label: "Bilheteira",
    items: [
      { href: "/backoffice/bilheteira", label: "Vendas", perm: "bilheteira.vendas" },
      { href: "/backoffice/bilheteira/checkin", label: "Check-in", perm: "bilheteira.checkin" },
      { href: "/backoffice/bilheteira/sessoes", label: "Sessões", perm: "bilheteira.sessoes" },
      { href: "/backoffice/bilheteira/encomendas", label: "Encomendas", perm: "bilheteira.encomendas" },
      { href: "/backoffice/bilheteira/catalogo", label: "Catálogo", perm: "bilheteira.catalogo" },
      { href: "/backoffice/bilheteira/fechos", label: "Datas fechadas", perm: "bilheteira.fechos" },
    ],
  },
  {
    key: "visitas-escolares",
    label: "Visitas",
    items: [{ href: "/backoffice/visitas-escolares", label: "Pedidos de marcação", perm: "visitas" }],
  },
  {
    key: "socios",
    v2: true,
    label: "Sócios",
    items: [
      { href: "/backoffice/socios", label: "Sócios", perm: "socios.lista" },
      { href: "/backoffice/socios/quotas", label: "Quotas", perm: "socios.quotas" },
      { href: "/backoffice/socios/importar", label: "Importar lista", perm: "socios.importar" },
    ],
  },
  {
    key: "loja",
    v2: true,
    label: "Loja Online",
    items: [
      { href: "/backoffice/loja/encomendas", label: "Encomendas", perm: "loja.encomendas" },
      { href: "/backoffice/loja/produtos", label: "Produtos", perm: "loja.produtos" },
      { href: "/backoffice/loja/stock", label: "Stock", perm: "loja.stock" },
      { href: "/backoffice/loja/categorias", label: "Categorias", perm: "loja.categorias" },
      { href: "/backoffice/loja/envios", label: "Envios (CTT)", perm: "loja.envios" },
      { href: "/backoffice/loja/definicoes", label: "Definições", perm: "loja.definicoes" },
    ],
  },
  {
    key: "site",
    label: "Site",
    items: [
      { href: "/backoffice/site/destaques", label: "Destaques", perm: "site.destaques" },
      { href: "/backoffice/site/colaboradores", label: "Colaboradores do Museu", perm: "site.colaboradores" },
      { href: "/backoffice/site/geal", label: "GEAL · Órgãos e documentos", perm: "site.geal" },
      { href: "/backoffice/site/equipa", label: "Equipa de investigação", perm: "site.equipa" },
      { href: "/backoffice/site/projetos", label: "Projetos de investigação", perm: "site.projetos" },
      { href: "/backoffice/site/producao", label: "Produção científica", perm: "site.producao" },
    ],
  },
  {
    key: "administracao",
    label: "Administração",
    items: [{ href: "/backoffice/utilizadores", label: "Utilizadores", perm: "utilizadores", fullOnly: true }],
  },
  {
    key: "estatisticas",
    label: "Estatísticas",
    flat: true,
    bottom: true,
    items: [{ href: "/backoffice/estatisticas", label: "Estatísticas", perm: "estatisticas" }],
  },
];

/** Ações sensíveis dentro das páginas, com permissão própria. */
export const EXTRA_PERMS: { perm: string; label: string; hint: string; v2?: boolean }[] = [
  {
    perm: "extra.reembolsos",
    label: "Reembolsos e anulações",
    hint: "Anular e reembolsar bilhetes, vendas da receção e encomendas da loja; notas de crédito.",
    v2: true,
  },
  {
    perm: "extra.problemas",
    label: "Resolver encomendas com problemas",
    hint: "Encomendas pagas depois de expirar, emitir faturas em falta, reenviar emails da loja.",
    v2: true,
  },
  {
    perm: "extra.checkin",
    label: "Anular check-ins antigos",
    hint: "Desfazer um check-in feito há mais de 15 minutos.",
    v2: true,
  },
  { perm: "extra.apagar", label: "Apagar registos", hint: "Apagar pedidos de visita escolar e sócios." },
];

/** Conjunto da antiga "Receção" (ponto de partida rápido ao escolher permissões). */
export const RECEPCAO_PRESET = [
  "caixa.vender",
  "caixa.sessao",
  "caixa.vendas",
  "caixa.sessoes",
  "bilheteira.vendas",
  "bilheteira.checkin",
  "bilheteira.sessoes",
  "bilheteira.encomendas",
  "visitas",
  "socios.lista",
  "socios.quotas",
  "loja.encomendas",
];

/** Grupos do menu visíveis neste site (sem as áreas do site v2 quando estão desligadas). */
export const activeNav = () => BACKOFFICE_NAV.filter((g) => SITE_V2 || !g.v2);
export const activeExtras = () => EXTRA_PERMS.filter((e) => SITE_V2 || !e.v2);

/** Todas as permissões que se podem dar a uma pessoa (sem as de acesso total). */
export const ALL_PERMS = [
  ...BACKOFFICE_NAV.flatMap((g) => g.items.filter((i) => !i.fullOnly).map((i) => i.perm)),
  ...EXTRA_PERMS.map((e) => e.perm),
];

/** Menu de uma pessoa: só os itens a que tem acesso. */
export function navFor(can: (perm: string) => boolean, full: boolean): NavGroup[] {
  return activeNav()
    .map((g) => ({ ...g, items: g.items.filter((i) => (i.fullOnly ? full : can(i.perm))) }))
    .filter((g) => g.items.length);
}
