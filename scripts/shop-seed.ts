/**
 * Loja Online: carrega as 7 categorias aprovadas pelo Museu (com subcategorias)
 * e as 4 coleções das áreas do Museu. Só corre em tabelas vazias; não cria
 * produtos nem preços (são carregados pelo Museu no backoffice).
 * Uso: npm run shop:seed
 */
import { count } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { shopCategories, shopCollections, type ShopArea } from "@/lib/db/schema";

/** As 7 categorias aprovadas pelo Museu, com subcategorias (EN dos nomes a confirmar com o Museu). */
const s = (slug: string, pt: string, en = pt) => ({ slug, name: { pt, en } });

const SHOP_CATEGORIES = [
  {
    slug: "criancas",
    name: { pt: "Crianças", en: "Kids" },
    area: "a-pal" as ShopArea,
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
    area: "a-jar" as ShopArea,
    icon: "/img/ic-ginkgo-floresta.png",
    banner: "/img/ext-02.jpg",
    subs: [s("puzzles", "Puzzles"), s("jogos", "Jogos", "Games")],
  },
  {
    slug: "livros",
    name: { pt: "Livros", en: "Books" },
    area: "a-arq" as ShopArea,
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
    area: "a-etn" as ShopArea,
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
    area: "a-pal" as ShopArea,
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
    area: "a-etn" as ShopArea,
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
    area: "a-jar" as ShopArea,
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

/** As 4 coleções das áreas do Museu (o Museu pode criar mais no backoffice). */
const SHOP_COLLECTIONS = [
  {
    slug: "paleontologia",
    name: { pt: "Paleontologia", en: "Palaeontology" },
    area: "a-pal" as ShopArea,
    icon: "/img/ic-trex-azulao.png",
    image: "/img/pal-torvosaurus.jpg",
  },
  {
    slug: "arqueologia",
    name: { pt: "Arqueologia", en: "Archaeology" },
    area: "a-arq" as ShopArea,
    icon: "/img/ic-cranio-grena.png",
    image: "/img/arq-cranio.jpg",
  },
  {
    slug: "etnografia",
    name: { pt: "Etnografia", en: "Ethnography" },
    area: "a-etn" as ShopArea,
    icon: "/img/ic-bilha-laranja.png",
    image: "/img/etn-tear.jpg",
  },
  {
    slug: "jardim-jurassico",
    name: { pt: "Jardim Jurássico", en: "Jurassic Garden" },
    area: "a-jar" as ShopArea,
    icon: "/img/ic-feto-floresta.png",
    image: "/img/ext-02.jpg",
  },
];

async function main() {
  const db = getDb();
  const [{ n: cats }] = await db.select({ n: count() }).from(shopCategories);
  if (cats === 0) {
    for (const [i, c] of SHOP_CATEGORIES.entries()) {
      const [parent] = await db
        .insert(shopCategories)
        .values({
          slug: c.slug,
          sort: i * 10,
          namePt: c.name.pt,
          nameEn: c.name.en,
          banner: c.banner,
          icon: c.icon,
          area: c.area,
        })
        .returning({ id: shopCategories.id });
      await db.insert(shopCategories).values(
        c.subs.map((s, k) => ({
          parentId: parent.id,
          slug: `${c.slug}-${s.slug}`,
          sort: k * 10,
          namePt: s.name.pt,
          nameEn: s.name.en,
        })),
      );
    }
    console.log(`Categorias: ${SHOP_CATEGORIES.length} (+ subcategorias).`);
  } else console.log("Categorias: já existem, não mexi.");

  const [{ n: colls }] = await db.select({ n: count() }).from(shopCollections);
  if (colls === 0) {
    await db.insert(shopCollections).values(
      SHOP_COLLECTIONS.map((c, i) => ({
        slug: c.slug,
        sort: i * 10,
        namePt: c.name.pt,
        nameEn: c.name.en,
        image: c.image,
        icon: c.icon,
        area: c.area,
      })),
    );
    console.log(`Coleções: ${SHOP_COLLECTIONS.length}.`);
  } else console.log("Coleções: já existem, não mexi.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => process.exit());
