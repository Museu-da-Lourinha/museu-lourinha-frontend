import Link from "next/link";
import { eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { requirePerm } from "@/lib/auth/session";
import { getDb } from "@/lib/db";
import { researchProjects } from "@/lib/db/schema";
import { deleteProject } from "@/lib/backoffice/research-actions";
import { ProjectForm } from "@/components/backoffice/ProjectForm";
import { ConfirmButton } from "@/components/backoffice/ConfirmButton";

export const metadata = { title: "Projetos de investigação" };

export default async function ProjetoPage({ params }: { params: Promise<{ id: string }> }) {
  await requirePerm("site.projetos");
  const { id } = await params;
  const isNew = id === "novo";
  let p: typeof researchProjects.$inferSelect | undefined;
  if (!isNew) {
    if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
    [p] = await getDb().select().from(researchProjects).where(eq(researchProjects.id, id));
    if (!p) notFound();
  }
  return (
    <>
      <p className="bo-muted">
        <Link href="/backoffice/site/projetos">← Projetos de investigação</Link>
      </p>
      <h1 className="bo-h1">{isNew ? "Novo projeto" : p!.titlePt}</h1>
      <p className="bo-sub">
        O inglês é opcional: sem título em inglês, o site em inglês mostra o projeto em português. Os campos vazios não aparecem no site.
      </p>
      <div className="bo-section">
        <ProjectForm project={p} />
      </div>
      {p && (
        <form action={deleteProject.bind(null, p.id)}>
          <ConfirmButton message={`Apagar o projeto “${p.titlePt}”? Esta ação não se pode desfazer (para esconder sem apagar, desligue “Visível no site”).`}>
            Apagar projeto
          </ConfirmButton>
        </form>
      )}
    </>
  );
}
