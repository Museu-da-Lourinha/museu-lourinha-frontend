import Link from "next/link";
import { notFound } from "next/navigation";
import { requirePerm } from "@/lib/auth/session";
import { categoryTree } from "@/lib/backoffice/shop-queries";
import { deleteShopCategory } from "@/lib/backoffice/shop-actions";
import { ShopCategoryForm } from "@/components/backoffice/loja/ShopCategoryForm";
import { ConfirmButton } from "@/components/backoffice/ConfirmButton";

export const metadata = { title: "Loja · Categoria" };

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ em?: string; ok?: string }>;
};

export default async function CategoriaPage({ params, searchParams }: Props) {
  await requirePerm("loja.categorias");
  const { id } = await params;
  const { em, ok } = await searchParams;
  const tree = await categoryTree();
  const isNew = id === "nova";
  const c = isNew
    ? undefined
    : tree.flatMap((x) => [x, ...x.children]).find((x) => x.id === id);
  if (!isNew && !c) notFound();
  const kids = c ? (tree.find((x) => x.id === c.id)?.children.length ?? 0) : 0;

  return (
    <>
      <p className="bo-muted">
        <Link href="/backoffice/loja/categorias">← Categorias da loja</Link>
      </p>
      <h1 className="bo-h1">
        {c ? c.namePt : em ? "Nova subcategoria" : "Nova categoria"}
      </h1>
      {ok && <p className="bo-msg ok">Criada.</p>}
      <div className="bo-section">
        <ShopCategoryForm category={c} parentId={em} parents={tree} />
      </div>
      {c && (
        <form action={deleteShopCategory.bind(null, c.id)}>
          <ConfirmButton
            message={`Apagar “${c.namePt}”${kids ? ` e as suas ${kids} subcategorias` : ""}? Os produtos não são apagados, só deixam de estar nesta categoria.`}
          >
            Apagar categoria
          </ConfirmButton>
        </form>
      )}
    </>
  );
}
