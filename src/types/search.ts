export type SearchLocale = "pt" | "en";

/** page: secção de uma página do site · visit: visita à venda na bilheteira · product: produto da loja. */
export type SearchType =
  "page" | "visit" | "product" | "project" | "publication" | "team";

export const SEARCH_TYPES: SearchType[] = [
  "page",
  "visit",
  "product",
  "project",
  "publication",
  "team",
];

export type SearchDoc = {
  id: string;
  type: SearchType;
  title: string;
  /** Onde está (ex.: a página de uma secção, o cargo de uma pessoa, o ano de uma publicação). */
  context: string | null;
  text: string;
  /** Caminho no site, sem o idioma (ex.: "/visitar#horario"). */
  url: string;
  /** Ligação externa (ex.: o artigo científico). */
  external?: string | null;
};

export type SearchHit = SearchDoc & {
  /** Posições dos termos encontrados, para destacar. */
  titleMarks: [number, number][];
  textMarks: [number, number][];
};
