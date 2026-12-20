import Link from "next/link";
import { eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { requirePerm } from "@/lib/auth/session";
import { getDb } from "@/lib/db";
import { museumStaff } from "@/lib/db/schema";
import { deleteStaff } from "@/lib/backoffice/staff-actions";
import { StaffForm } from "@/components/backoffice/StaffForm";
import { ConfirmButton } from "@/components/backoffice/ConfirmButton";

export const metadata = { title: "Colaboradores do Museu" };

export default async function ColaboradorPage({ params }: { params: Promise<{ id: string }> }) {
  await requirePerm("site.colaboradores");
  const { id } = await params;
  const isNew = id === "novo";
  let p: typeof museumStaff.$inferSelect | undefined;
  if (!isNew) {
    if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
    [p] = await getDb().select().from(museumStaff).where(eq(museumStaff.id, id));
    if (!p) notFound();
  }
  return (
    <>
      <p className="bo-muted">
        <Link href="/backoffice/site/colaboradores">← Colaboradores do Museu</Link>
      </p>
      <h1 className="bo-h1">{isNew ? "Nova pessoa" : p!.name}</h1>
      <p className="bo-sub">A função em inglês é opcional: sem ela, o site em inglês mostra a portuguesa.</p>
      <div className="bo-section">
        <StaffForm person={p} />
      </div>
      {p && (
        <form action={deleteStaff.bind(null, p.id)}>
          <ConfirmButton message={`Remover ${p.name} dos colaboradores? Esta ação não se pode desfazer (para esconder sem apagar, desligue “Visível no site”).`}>
            Remover
          </ConfirmButton>
        </form>
      )}
    </>
  );
}
