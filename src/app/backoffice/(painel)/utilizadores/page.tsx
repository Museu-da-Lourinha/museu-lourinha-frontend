import Link from "next/link";
import { desc } from "drizzle-orm";
import { ROLE_LABEL, asRole, requireAdmin, type Role } from "@/lib/auth/session";
import { getDb } from "@/lib/db";
import { user } from "@/lib/db/auth-schema";
import { dateTime } from "@/lib/backoffice/format";
import { sendStaffPasswordLink, setStaffBlocked, setStaffRole } from "@/lib/backoffice/actions";
import { DropMenu } from "@/components/backoffice/DropMenu";
import { CreateUserForm } from "@/components/backoffice/CreateUserForm";

export const metadata = { title: "Utilizadores" };

/** Contas do backoffice (só administração). */
export default async function UtilizadoresPage({ searchParams }: { searchParams: Promise<{ link?: string; temp?: string }> }) {
  const me = await requireAdmin();
  const { link: linkSentTo, temp } = await searchParams;
  const users = await getDb().select().from(user).orderBy(desc(user.createdAt));

  return (
    <>
      <h1 className="bo-h1">Utilizadores</h1>
      <p className="bo-sub">
        <strong>Receção</strong>: check-in, encomendas, fatura e reenvio de emails. <strong>Administração</strong>: tudo, incluindo
        reembolsos e contas.{" "}
        {me.realRole === "developer" && (
          <>
            <strong>Desenvolvimento</strong>: o mesmo que a Administração, e pode ver o backoffice como os outros papéis.
          </>
        )}
      </p>
      {linkSentTo && (
        <p className="bo-msg ok" role="status">
          Link enviado para {linkSentTo} (válido 24 horas).
        </p>
      )}
      {temp && (
        <p className="bo-msg ok" role="status">
          Password temporária definida. No próximo login a pessoa vai ter de escolher uma nova.
        </p>
      )}
      <div className="bo-section">
        <h2 className="bo-h2">Nova conta</h2>
        <CreateUserForm canCreateDeveloper={me.realRole === "developer"} />
      </div>
      <div className="bo-section bo-scroll">
        <table className="bo-table bo-users">
          <thead>
            <tr>
              <th>Pessoa</th>
              <th>Papel</th>
              <th>Estado</th>
              <th>Criada</th>
              <th aria-label="Ações" />
            </tr>
          </thead>
          <tbody>
            {users.map((u) => {
              const self = u.id === me.id;
              const role = asRole(u.role);
              const manageable = !self && (me.realRole === "developer" || role !== "developer");
              const otherRoles = (["user", "admin", "developer"] as Role[]).filter(
                (r) => r !== role && (r !== "developer" || me.realRole === "developer"),
              );
              return (
                <tr className={u.banned ? "is-blocked" : undefined} key={u.id}>
                  <td>
                    <strong>{u.name}</strong>
                    {self && <span className="bo-muted"> (eu)</span>}
                    <span className="bo-users-email">{u.email}</span>
                  </td>
                  <td>{ROLE_LABEL[role]}</td>
                  <td>
                    <span className={`bo-badge ${u.banned ? "bad" : "ok"}`}>{u.banned ? "Bloqueada" : "Ativa"}</span>
                  </td>
                  <td className="bo-muted">{dateTime(u.createdAt)}</td>
                  <td className="bo-users-actions">
                    {self ? (
                      <Link href="/backoffice/password">Alterar a minha password</Link>
                    ) : !manageable ? null : (
                      <DropMenu label="Gerir">
                        {!u.banned && (
                          <form action={sendStaffPasswordLink.bind(null, u.id)}>
                            <button role="menuitem" type="submit">
                              Enviar link para nova password
                            </button>
                          </form>
                        )}
                        {!u.banned && (
                          <Link href={`/backoffice/utilizadores/${u.id}/password`} role="menuitem">
                            Definir password temporária
                          </Link>
                        )}
                        {otherRoles.map((r) => (
                          <form action={setStaffRole.bind(null, u.id, r)} key={r}>
                            <button role="menuitem" type="submit">
                              Passar a {ROLE_LABEL[r].toLowerCase()}
                            </button>
                          </form>
                        ))}
                        <form action={setStaffBlocked.bind(null, u.id, !u.banned)}>
                          <button className={u.banned ? undefined : "is-danger"} role="menuitem" type="submit">
                            {u.banned ? "Desbloquear" : "Bloquear"}
                          </button>
                        </form>
                      </DropMenu>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </>
  );
}
