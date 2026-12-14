import { SITE_V2 } from "@/lib/features";

/**
 * Menu lateral do backoffice, por temas. Para uma área nova (ex.: Loja,
 * Guardiões, Conteúdos): acrescentar um grupo aqui e as páginas em
 * src/app/backoffice/(painel)/<tema>/.
 *
 * `adminOnly`: só aparece (e só abre) para a Administração.
 */
export type NavItem = { href: string; label: string; adminOnly?: boolean };
/** `flat`: grupo de um só item, mostrado como link direto no topo do menu (como "Início"). */
export type NavGroup = {
  key: string;
  label: string;
  items: NavItem[];
  adminOnly?: boolean;
  flat?: boolean;
  /** Só no site v2 (bilheteira própria, loja, sócios). Ver src/lib/features.ts. */
  v2?: boolean;
};

export const BACKOFFICE_NAV: NavGroup[] = [
  {
    key: "estatisticas",
    v2: true,
    label: "Estatísticas",
    adminOnly: true,
    flat: true,
    items: [
      {
        href: "/backoffice/estatisticas",
        label: "Estatísticas",
        adminOnly: true,
      },
    ],
  },
  {
    key: "caixa",
    v2: true,
    label: "Caixa",
    items: [
      { href: "/backoffice/caixa", label: "Vender" },
      { href: "/backoffice/caixa/sessao", label: "Abertura e fecho" },
      { href: "/backoffice/caixa/vendas", label: "Vendas da receção" },
      { href: "/backoffice/caixa/sessoes", label: "Histórico de caixa" },
    ],
  },
  {
    key: "bilheteira",
    v2: true,
    label: "Bilheteira",
    items: [
      { href: "/backoffice/bilheteira", label: "Vendas" },
      { href: "/backoffice/bilheteira/checkin", label: "Check-in" },
      { href: "/backoffice/bilheteira/sessoes", label: "Sessões" },
      { href: "/backoffice/bilheteira/encomendas", label: "Encomendas" },
      {
        href: "/backoffice/bilheteira/catalogo",
        label: "Catálogo",
        adminOnly: true,
      },
      {
        href: "/backoffice/bilheteira/fechos",
        label: "Datas fechadas",
        adminOnly: true,
      },
    ],
  },
  {
    key: "visitas-escolares",
    label: "Visitas escolares",
    items: [
      { href: "/backoffice/visitas-escolares", label: "Pedidos de marcação" },
    ],
  },
  {
    key: "socios",
    v2: true,
    label: "Sócios",
    items: [
      { href: "/backoffice/socios", label: "Sócios" },
      { href: "/backoffice/socios/quotas", label: "Quotas" },
      { href: "/backoffice/socios/importar", label: "Importar lista", adminOnly: true },
    ],
  },
  {
    key: "loja",
    v2: true,
    label: "Loja Online",
    items: [
      { href: "/backoffice/loja/encomendas", label: "Encomendas" },
      { href: "/backoffice/loja/produtos", label: "Produtos", adminOnly: true },
      { href: "/backoffice/loja/stock", label: "Stock", adminOnly: true },
      {
        href: "/backoffice/loja/categorias",
        label: "Categorias",
        adminOnly: true,
      },
      { href: "/backoffice/loja/envios", label: "Envios (CTT)", adminOnly: true },
      {
        href: "/backoffice/loja/definicoes",
        label: "Definições",
        adminOnly: true,
      },
    ],
  },
  {
    key: "site",
    label: "Site",
    adminOnly: true,
    items: [
      {
        href: "/backoffice/site/destaques",
        label: "Destaques",
        adminOnly: true,
      },
      {
        href: "/backoffice/site/colaboradores",
        label: "Colaboradores do Museu",
        adminOnly: true,
      },
      {
        href: "/backoffice/site/geal",
        label: "GEAL · Órgãos e documentos",
        adminOnly: true,
      },
      {
        href: "/backoffice/site/equipa",
        label: "Equipa de investigação",
        adminOnly: true,
      },
      {
        href: "/backoffice/site/projetos",
        label: "Projetos de investigação",
        adminOnly: true,
      },
      {
        href: "/backoffice/site/producao",
        label: "Produção científica",
        adminOnly: true,
      },
    ],
  },
  {
    key: "administracao",
    label: "Administração",
    adminOnly: true,
    items: [
      {
        href: "/backoffice/utilizadores",
        label: "Utilizadores",
        adminOnly: true,
      },
    ],
  },
];

export function navFor(isAdmin: boolean): NavGroup[] {
  return BACKOFFICE_NAV.filter((g) => (isAdmin || !g.adminOnly) && (SITE_V2 || !g.v2))
    .map((g) => ({
      ...g,
      items: g.items.filter((i) => isAdmin || !i.adminOnly),
    }))
    .filter((g) => g.items.length);
}
