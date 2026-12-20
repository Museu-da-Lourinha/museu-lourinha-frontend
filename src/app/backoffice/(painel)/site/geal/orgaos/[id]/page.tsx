import Link from "next/link";
import { eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { requirePerm } from "@/lib/auth/session";
import { getDb } from "@/lib/db";
import { gealBodies } from "@/lib/db/schema";
import { deleteBody } from "@/lib/backoffice/geal-actions";
import { BodyForm } from "@/components/backoffice/BodyForm";
import { ConfirmButton } from "@/components/backoffice/ConfirmButton";

export const metadata = { title: "GEAL · Órgão social" };

export default async function BodyPage({ params }: { params: Promise<{ id: string }> }) {
  await requirePerm("site.geal");
  const { id } = await params;
  let b: typeof gealBodies.$inferSelect | undefined;
  if (id !== "novo") {
    if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
    [b] = await getDb().select().from(gealBodies).where(eq(gealBodies.id, id));
    if (!b) notFound();
  }
  return (
    <>
      <p className="bo-muted">
        <Link href="/backoffice/site/geal">← GEAL · Órgãos e documentos</Link>
      </p>
      <h1 className="bo-h1">{b ? b.titlePt : "Novo órgão social"}</h1>
      <p className="bo-sub">Os campos em inglês são opcionais: sem eles, o site em inglês mostra o português.</p>
      <div className="bo-section">
        <BodyForm body={b} />
      </div>
      {b && (
        <form action={deleteBody.bind(null, b.id)}>
          <ConfirmButton message={`Remover “${b.titlePt}” e os seus membros? Esta ação não se pode desfazer (para esconder sem apagar, desligue “Visível no site”).`}>Remover</ConfirmButton>
        </form>
      )}
    </>
  );
}
