/**
 * MAQUETE da Loja Online (Fase 0 do docs/PLAN-loja-online.md).
 *
 * Dados de exemplo só para aprovar a estrutura e o aspeto. Na Fase 1 isto passa
 * a vir da base de dados (editado no backoffice).
 * - Categorias e subcategorias: as aprovadas pelo Museu (messages → LojaPage.cats).
 * - Produtos: um por subcategoria, com o nome da subcategoria. Não são produtos reais.
 * - Preços: não há (mostra-se "00,00 €"). Não se inventam preços.
 * - Fotos: ilustrações da marca no lugar das fotografias de produto.
 */

export type Tx = { pt: string; en: string };
export type Area = "a-pal" | "a-arq" | "a-etn" | "a-jar";

export type ShopCategory = {
  slug: string;
  name: Tx;
  area: Area;
  icon: string;
  banner: string;
  subs: { slug: string; name: Tx }[];
};

export type ShopCollection = {
  slug: string;
  name: Tx;
  area: Area;
  icon: string;
  image: string;
};

export type ShopProduct = {
  slug: string;
  cat: string;
  sub: string;
  name: Tx;
  area: Area;
  icon: string;
  collection: string;
  isNew?: boolean;
  onSale?: boolean;
  soldOut?: boolean;
  /** Tamanhos (t-shirts): mostra o seletor de variantes. */
  sizes?: string[];
};

const s = (slug: string, pt: string, en = pt) => ({ slug, name: { pt, en } });

export const SHOP_CATEGORIES: ShopCategory[] = [
  {
    slug: "criancas",
    name: { pt: "Crianças", en: "Kids" },
    area: "a-pal",
    icon: "/img/ic-pegada-azulao.png",
    banner: "/img/edu-visita-guiada.jpg",
    subs: [
      s("peluches", "Peluches", "Plush Toys"),
      s("ovos-escavar", "Ovos de Escavar", "Dig-it Eggs"),
      s("ovos", "Ovos", "Eggs"),
      s("dinossauros", "Dinossauros", "Dinosaurs"),
    ],
  },
  {
    slug: "familia",
    name: { pt: "Família", en: "Family" },
    area: "a-jar",
    icon: "/img/ic-ginkgo-floresta.png",
    banner: "/img/ext-02.jpg",
    subs: [s("puzzles", "Puzzles"), s("jogos", "Jogos", "Games")],
  },
  {
    slug: "livros",
    name: { pt: "Livros", en: "Books" },
    area: "a-arq",
    icon: "/img/ic-biface-grena.png",
    banner: "/img/laboratorio-inventario.jpg",
    subs: [
      s("portugal-jurassico", "Portugal Jurássico"),
      s("arqueologia-na-lourinha", "Arqueologia na Lourinhã"),
      s("horacio", "Horácio"),
      s("livro-isabel", "Livro Isabel", "Isabel book"),
      s("lourinha-antes-e-depois", "Lourinhã Antes e Depois"),
      s("orquideas", "Orquídeas", "Orchids"),
    ],
  },
  {
    slug: "produtos-locais",
    name: { pt: "Produtos Locais", en: "Local Products" },
    area: "a-etn",
    icon: "/img/ic-anfora-laranja.png",
    banner: "/img/etn-tear.jpg",
    subs: [
      s("aguardente", "Aguardente", "Brandy"),
      s("gin", "Gin"),
      s("doces", "Doces", "Sweets"),
      s("moinhos", "Moinhos", "Windmills"),
    ],
  },
  {
    slug: "t-shirts",
    name: { pt: "T-shirts", en: "T-shirts" },
    area: "a-pal",
    icon: "/img/ic-sauropode-azulao.png",
    banner: "/img/pal-esqueleto.jpg",
    subs: [
      s("hand-made", "Hand Made"),
      s("torvossauros", "Torvossauros", "Torvosaurus"),
      s("sauropode", "Saurópode", "Sauropod"),
      s("paleoarte", "Paleoarte", "Palaeoart"),
    ],
  },
  {
    slug: "textil",
    name: { pt: "Têxtil", en: "Textiles" },
    area: "a-etn",
    icon: "/img/ic-roda-fiar-laranja.png",
    banner: "/img/etn-amolador.jpg",
    subs: [
      s("almofadas", "Almofadas", "Cushions"),
      s("sacos", "Sacos", "Bags"),
      s("bolsas", "Bolsas", "Pouches"),
      s("tote-bags", "Tote Bags"),
      s("porta-chaves", "Porta-chaves", "Keychains"),
    ],
  },
  {
    slug: "sugestoes-presentes",
    name: { pt: "Sugestões Presentes", en: "Gift Ideas" },
    area: "a-jar",
    icon: "/img/ic-feto-floresta.png",
    banner: "/img/fachada-museu.jpg",
    subs: [
      s("canecas", "Canecas", "Mugs"),
      s("prints-paleoarte", "Prints Paleoarte", "Palaeoart Prints"),
      s("lapis-museu", "Lápis Museu", "Museum Pencils"),
      s("fitas-pescoco", "Fitas Pescoço", "Lanyards"),
    ],
  },
];

/** Coleções transversais (como "Artists"/"Current" na Rijksmuseum): uma por área do Museu. */
export const SHOP_COLLECTIONS: ShopCollection[] = [
  {
    slug: "paleontologia",
    name: { pt: "Paleontologia", en: "Palaeontology" },
    area: "a-pal",
    icon: "/img/ic-trex-azulao.png",
    image: "/img/pal-torvosaurus.jpg",
  },
  {
    slug: "arqueologia",
    name: { pt: "Arqueologia", en: "Archaeology" },
    area: "a-arq",
    icon: "/img/ic-cranio-grena.png",
    image: "/img/arq-cranio.jpg",
  },
  {
    slug: "etnografia",
    name: { pt: "Etnografia", en: "Ethnography" },
    area: "a-etn",
    icon: "/img/ic-bilha-laranja.png",
    image: "/img/etn-tear.jpg",
  },
  {
    slug: "jardim-jurassico",
    name: { pt: "Jardim Jurássico", en: "Jurassic Garden" },
    area: "a-jar",
    icon: "/img/ic-feto-floresta.png",
    image: "/img/ext-02.jpg",
  },
];

const COLLECTION_OF: Record<Area, string> = {
  "a-pal": "paleontologia",
  "a-arq": "arqueologia",
  "a-etn": "etnografia",
  "a-jar": "jardim-jurassico",
};

/** Um produto de exemplo por subcategoria; alguns com selos, para se ver como ficam. */
export const SHOP_PRODUCTS: ShopProduct[] = SHOP_CATEGORIES.flatMap((c) =>
  c.subs.map((sub, k) => ({
    slug: `${c.slug}-${sub.slug}`,
    cat: c.slug,
    sub: sub.slug,
    name: sub.name,
    area: c.area,
    icon: c.icon,
    collection: COLLECTION_OF[c.area],
    isNew: k === 0,
    onSale: k === 1 && c.slug !== "livros",
    soldOut: k === 3,
    sizes:
      c.slug === "t-shirts" ? ["XS", "S", "M", "L", "XL", "XXL"] : undefined,
  })),
);

export const tx = (t: Tx, locale: string) => (locale === "en" ? t.en : t.pt);
export const categoryBySlug = (slug: string) =>
  SHOP_CATEGORIES.find((c) => c.slug === slug);
export const productBySlug = (slug: string) =>
  SHOP_PRODUCTS.find((p) => p.slug === slug);
export const productsIn = (cat: string, sub?: string) =>
  SHOP_PRODUCTS.filter((p) => p.cat === cat && (!sub || p.sub === sub));
/** "Novidades" na montra. */
export const newProducts = () =>
  SHOP_PRODUCTS.filter((p) => p.isNew).slice(0, 8);
export const relatedTo = (p: ShopProduct) =>
  SHOP_PRODUCTS.filter(
    (o) =>
      o.slug !== p.slug && (o.cat === p.cat || o.collection === p.collection),
  ).slice(0, 4);
