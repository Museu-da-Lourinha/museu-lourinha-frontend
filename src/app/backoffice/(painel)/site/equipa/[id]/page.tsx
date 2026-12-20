import Link from "next/link";
import { eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { requirePerm } from "@/lib/auth/session";
import { getDb } from "@/lib/db";
import { teamMembers } from "@/lib/db/schema";
import { deleteTeamMember } from "@/lib/backoffice/team-actions";
import { TeamMemberForm } from "@/components/backoffice/TeamMemberForm";
import { ConfirmButton } from "@/components/backoffice/ConfirmButton";

export const metadata = { title: "Equipa de investigação" };

export default async function MembroPage({ params }: { params: Promise<{ id: string }> }) {
  await requirePerm("site.equipa");
  const { id } = await params;
  const isNew = id === "novo";
  let m: typeof teamMembers.$inferSelect | undefined;
  if (!isNew) {
    if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
    [m] = await getDb().select().from(teamMembers).where(eq(teamMembers.id, id));
    if (!m) notFound();
  }
  return (
    <>
      <p className="bo-muted">
        <Link href="/backoffice/site/equipa">← Equipa de investigação</Link>
      </p>
      <h1 className="bo-h1">{isNew ? "Nova pessoa" : m!.namePt}</h1>
      <p className="bo-sub">Os campos em inglês são opcionais: sem eles, o site em inglês mostra o texto português.</p>
      <div className="bo-section">
        <TeamMemberForm member={m} />
      </div>
      {m && (
        <form action={deleteTeamMember.bind(null, m.id)}>
          <ConfirmButton message={`Remover ${m.namePt} da equipa? Esta ação não se pode desfazer (para esconder sem apagar, desligue “Visível no site”).`}>
            Remover da equipa
          </ConfirmButton>
        </form>
      )}
    </>
  );
}
