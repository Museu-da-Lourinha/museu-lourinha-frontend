/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth/session";
import { getProduct } from "@/lib/bilheteira/catalog.server";
import { ProductForm } from "@/components/backoffice/ProductForm";
import { TicketForm } from "@/components/backoffice/TicketForm";

export const metadata = { title: "Editar visita" };

export default async function EditarVisitaPage({ params }: { params: Promise<{ slug: string }> }) {
  await requireAdmin();
  const { slug } = await params;
  const p = await getProduct(slug, { includeInactive: true });
  if (!p) notFound();
  // Bilhetes individuais (não são pacote nem grupo): base dos pacotes e do preço de grupo.
  const singles = p.tickets.filter((t) => !t.covers && !t.groupOf).map((t) => ({ id: t.id, name: t.name.pt }));
  return (
    <>
      <p className="bo-muted">
        <Link href="/backoffice/bilheteira/catalogo">← Catálogo</Link>
      </p>
      <h1 className="bo-h1">{p.name.pt}</h1>
      <p className="bo-sub">
        {p.active ? (
          <a href={`/pt/bilheteira/${p.slug}`} rel="noreferrer" target="_blank">
            Ver no site ↗
          </a>
        ) : (
          "Oculta no site."
        )}
      </p>
      <div className="bo-section">
        <div className="bo-edit-head">
          <img alt="" src={p.image} />
          <h2 className="bo-h2">Visita</h2>
        </div>
        <ProductForm product={p} />
      </div>
      <div className="bo-section">
        <h2 className="bo-h2">Bilhetes e preços</h2>
        <p className="bo-muted" style={{ marginBottom: 12 }}>
          Preços com IVA. Um bilhete com vendas não se apaga: fica desativado.
        </p>
        {p.tickets.map((t, i) => (
          <TicketForm key={t.id} others={singles.filter((o) => o.id !== t.id)} productSlug={p.slug} sort={i} ticket={t} />
        ))}
        <h3 className="bo-h3">Novo bilhete</h3>
        <TicketForm others={singles} productSlug={p.slug} sort={p.tickets.length} />
      </div>
    </>
  );
}
