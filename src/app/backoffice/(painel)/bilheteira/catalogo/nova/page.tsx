import Link from "next/link";
import { requirePerm } from "@/lib/auth/session";
import { ProductForm } from "@/components/backoffice/ProductForm";

export const metadata = { title: "Nova visita" };

export default async function NovaVisitaPage() {
  await requirePerm("bilheteira.catalogo");
  return (
    <>
      <p className="bo-muted">
        <Link href="/backoffice/bilheteira/catalogo">← Catálogo</Link>
      </p>
      <h1 className="bo-h1">Nova visita</h1>
      <p className="bo-sub">Depois de criar, acrescente os bilhetes e preços.</p>
      <div className="bo-section">
        <ProductForm />
      </div>
    </>
  );
}
