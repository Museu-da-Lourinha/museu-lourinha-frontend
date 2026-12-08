/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth/session";
import {
  allCollections,
  categoryTree,
  getProductFull,
} from "@/lib/backoffice/shop-queries";
import {
  deleteShopImage,
  deleteShopProduct,
  duplicateShopProduct,
  reorderShopImages,
  reorderShopVariants,
} from "@/lib/backoffice/shop-actions";
import { ShopProductForm } from "@/components/backoffice/loja/ShopProductForm";
import { ShopImageUpload } from "@/components/backoffice/loja/ShopImageUpload";
import { ShopVariantForm } from "@/components/backoffice/loja/ShopVariantForm";
import { MovesTable } from "@/components/backoffice/loja/MovesTable";
import { StockAdjustForm } from "@/components/backoffice/loja/StockAdjustForm";
import { Sortable } from "@/components/backoffice/Sortable";
import { ConfirmButton } from "@/components/backoffice/ConfirmButton";

export const metadata = { title: "Loja · Produto" };

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ ok?: string; copia?: string }>;
};

export default async function ProdutoPage({ params, searchParams }: Props) {
  await requireAdmin();
  const { id } = await params;
  const { ok, copia } = await searchParams;
  const [tree, collections] = await Promise.all([
    categoryTree(),
    allCollections(),
  ]);
  const back = (
    <p className="bo-muted">
      <Link href="/backoffice/loja/produtos">← Produtos da loja</Link>
    </p>
  );

  if (id === "novo")
    return (
      <>
        {back}
        <h1 className="bo-h1">Novo produto</h1>
        <p className="bo-sub">
          Depois de criar, pode juntar as fotografias e as variantes (ex.:
          tamanhos). O inglês é opcional.
        </p>
        <div className="bo-section">
          <ShopProductForm collections={collections} tree={tree} />
        </div>
      </>
    );

  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const full = await getProductFull(id);
  if (!full) notFound();
  const { p, images, variants, catIds, collIds, moves } = full;

  return (
    <>
      {back}
      <h1 className="bo-h1">{p.namePt}</h1>
      <p className="bo-sub">
        {p.status === "published" ? (
          <span className="bo-badge ok">Publicado</span>
        ) : (
          <span className="bo-badge mute">Rascunho</span>
        )}{" "}
        · Endereço: <code>/loja-online/produto/{p.slug}</code>
      </p>
      {ok && (
        <p className="bo-msg ok">Produto criado. Junte agora as fotografias.</p>
      )}
      {copia && (
        <p className="bo-msg ok">
          Cópia criada em rascunho, com stock a zero. Mude o nome e o que for
          preciso.
        </p>
      )}

      <div className="bo-section">
        <h2 className="bo-h2">
          Fotografias <small className="bo-muted">({images.length})</small>
        </h2>
        <p className="bo-muted" style={{ marginBottom: 12 }}>
          A primeira é a da grelha da loja. Arraste pela pega ⋮⋮ para mudar a
          ordem. Use fotos com fundo neutro e igual para todos os produtos.
        </p>
        {images.length > 0 && (
          <Sortable
            className="bo-shop-imgs"
            items={images.map((img, k) => ({
              id: img.id,
              label: `Fotografia ${k + 1}`,
              content: <img alt="" src={img.url} />,
              extra: (
                <form action={deleteShopImage.bind(null, p.id, img.id)}>
                  <ConfirmButton
                    className="bo-btn-sm bad"
                    message="Remover esta fotografia?"
                  >
                    ✕
                  </ConfirmButton>
                </form>
              ),
            }))}
            onReorder={reorderShopImages.bind(null, p.id)}
          />
        )}
        <ShopImageUpload productId={p.id} />
      </div>

      <div className="bo-section">
        <h2 className="bo-h2">Produto</h2>
        <ShopProductForm
          catIds={catIds}
          collIds={collIds}
          collections={collections}
          hasVariants={variants.length > 0}
          product={p}
          tree={tree}
        />
      </div>

      <div className="bo-section">
        <h2 className="bo-h2">
          Variantes <small className="bo-muted">({variants.length})</small>
        </h2>
        <p className="bo-muted" style={{ marginBottom: 12 }}>
          Para produtos com escolha (ex.: tamanhos de t-shirt). Cada variante
          tem o seu stock. Sem variantes, o stock é o do produto.
        </p>
        {variants.length > 1 && (
          <Sortable
            className="bo-list"
            items={variants.map((v) => ({
              id: v.id,
              label: v.namePt,
              className: v.active ? undefined : "off",
              content: <div>{v.namePt}</div>,
            }))}
            onReorder={reorderShopVariants.bind(null, p.id)}
          />
        )}
        {variants.map((v) => (
          <ShopVariantForm key={v.id} productId={p.id} variant={v} />
        ))}
        <h3 className="bo-h3">Nova variante</h3>
        <ShopVariantForm productId={p.id} />
      </div>

      <div className="bo-section" id="stock">
        <h2 className="bo-h2">Stock</h2>
        {variants.length ? (
          <table className="bo-table">
            <tbody>
              {variants.map((v) => (
                <tr key={v.id}>
                  <td>
                    <b>{v.namePt}</b>
                    {!v.active && (
                      <span className="bo-muted"> · não está à venda</span>
                    )}
                  </td>
                  <td className="num">{v.stock}</td>
                  <td>
                    <StockAdjustForm
                      compact
                      productId={p.id}
                      variantId={v.id}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <>
            <p style={{ marginBottom: 10 }}>
              Em stock: <b>{p.stock}</b>
            </p>
            <StockAdjustForm productId={p.id} variantId={null} />
          </>
        )}
        {moves.length > 0 && (
          <details style={{ marginTop: 16 }}>
            <summary className="bo-muted">
              Histórico ({moves.length} últimos movimentos)
            </summary>
            <MovesTable moves={moves} />
          </details>
        )}
      </div>

      <div className="bo-row-actions">
        <form action={duplicateShopProduct.bind(null, p.id)}>
          <button className="bo-btn-sm" type="submit">
            Duplicar produto
          </button>
        </form>
        <form action={deleteShopProduct.bind(null, p.id)}>
          <ConfirmButton
            message={`Apagar “${p.namePt}”, com fotografias, variantes e histórico de stock? Para o tirar da loja sem apagar, passe-o a rascunho.`}
          >
            Apagar produto
          </ConfirmButton>
        </form>
      </div>
    </>
  );
}
