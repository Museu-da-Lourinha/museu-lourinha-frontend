import Link from "next/link";
import { eq } from "drizzle-orm";
import { notFound, redirect } from "next/navigation";
import { asRole, requireAdmin } from "@/lib/auth/session";
import { getDb } from "@/lib/db";
import { user } from "@/lib/db/auth-schema";
import { saveStaffPermissions } from "@/lib/backoffice/actions";
import { RECEPCAO_PRESET, activeExtras, activeNav } from "@/lib/backoffice/nav";
import { PermissionsForm } from "@/components/backoffice/PermissionsForm";

export const metadata = { title: "Acessos" };

const NEW_MSG: Record<string, string> = {
  convite: "Conta criada e convite enviado por email. Agora escolha as áreas a que esta pessoa tem acesso.",
  temp: "Conta criada com password temporária. Agora escolha as áreas a que esta pessoa tem acesso.",
};

/** Áreas do backoffice de uma conta com acesso por áreas. */
export default async function AcessosPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ novo?: string }> }) {
  const me = await requireAdmin();
  const { id } = await params;
  const { novo } = await searchParams;
  const [u] = await getDb().select().from(user).where(eq(user.id, id));
  if (!u) notFound();
  const role = asRole(u.role);
  if (role !== "user" || (u.id === me.id)) redirect("/backoffice/utilizadores");

  const groups = activeNav()
    .map((g) => ({ key: g.key, label: g.label, items: g.items.filter((i) => !i.fullOnly).map((i) => ({ perm: i.perm, label: i.label })) }))
    .filter((g) => g.items.length);

  return (
    <>
      <p className="bo-sub">
        <Link href="/backoffice/utilizadores">← Utilizadores</Link>
      </p>
      <h1 className="bo-h1">Acessos</h1>
      <p className="bo-sub">
        {u.name} · {u.email}
      </p>
      {novo === "falhou" ? (
        <p className="bo-msg bad">Conta criada, mas o email de convite falhou. Escolha as áreas e depois use &quot;Enviar link&quot; em Utilizadores.</p>
      ) : (
        novo && NEW_MSG[novo] && <p className="bo-msg ok">{NEW_MSG[novo]}</p>
      )}
      <div className="bo-section">
        <p className="bo-muted" style={{ marginBottom: 16 }}>
          A pessoa só vê no menu as áreas marcadas, e as outras páginas ficam bloqueadas. &quot;Dashboard&quot; aparece sempre. Gerir contas
          (Utilizadores) é só para a Administração.
        </p>
        <PermissionsForm
          action={saveStaffPermissions.bind(null, u.id)}
          extras={activeExtras()}
          groups={groups}
          initial={u.permissions}
          preset={RECEPCAO_PRESET}
        />
      </div>
    </>
  );
}
