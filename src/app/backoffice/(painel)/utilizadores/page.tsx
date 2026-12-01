import { desc } from "drizzle-orm";
import { requireAdmin } from "@/lib/auth/session";
import { getDb } from "@/lib/db";
import { user } from "@/lib/db/auth-schema";
import { dateTime } from "@/lib/backoffice/format";
import { resetStaffPassword, setStaffBlocked, setStaffRole } from "@/lib/backoffice/actions";
import { CreateUserForm } from "@/components/backoffice/CreateUserForm";

export const metadata = { title: "Utilizadores" };

/** Contas do backoffice (só administração). */
export default async function UtilizadoresPage() {
  const me = await requireAdmin();
  const users = await getDb().select().from(user).orderBy(desc(user.createdAt));

  return (
    <>
      <h1 className="bo-h1">Utilizadores</h1>
      <p className="bo-sub">
        <strong>Receção</strong>: check-in, encomendas, fatura e reenvio de emails. <strong>Administração</strong>: tudo, incluindo
        reembolsos e contas.
      </p>
      <div className="bo-section">
        <h2 className="bo-h2">Nova conta</h2>
        <CreateUserForm />
      </div>
      <div className="bo-section bo-scroll">
        <table className="bo-table">
          <thead>
            <tr>
              <th>Nome</th>
              <th>Email</th>
              <th>Papel</th>
              <th>Estado</th>
              <th>Criada</th>
              <th>Nova password</th>
            </tr>
          </thead>
          <tbody>
            {users.map((u) => {
              const self = u.id === me.id;
              const isAdmin = u.role === "admin";
              return (
                <tr key={u.id}>
                  <td>
                    {u.name}
                    {self && <span className="bo-muted"> (eu)</span>}
                  </td>
                  <td>{u.email}</td>
                  <td>
                    {isAdmin ? "Administração" : "Receção"}
                    {!self && (
                      <form action={setStaffRole.bind(null, u.id, isAdmin ? "user" : "admin")}>
                        <button className="bo-btn-sm" type="submit">
                          {isAdmin ? "Passar a receção" : "Passar a administração"}
                        </button>
                      </form>
                    )}
                  </td>
                  <td>
                    <span className={`bo-badge ${u.banned ? "bad" : "ok"}`}>{u.banned ? "Bloqueada" : "Ativa"}</span>
                    {!self && (
                      <form action={setStaffBlocked.bind(null, u.id, !u.banned)}>
                        <button className={`bo-btn-sm${u.banned ? "" : " bad"}`} type="submit">
                          {u.banned ? "Desbloquear" : "Bloquear"}
                        </button>
                      </form>
                    )}
                  </td>
                  <td className="bo-muted">{dateTime(u.createdAt)}</td>
                  <td>
                    <form action={resetStaffPassword.bind(null, u.id)} style={{ display: "flex", gap: 6 }}>
                      <input aria-label={`Nova password para ${u.email}`} minLength={10} name="password" required style={{ width: 150 }} type="text" />
                      <button className="bo-btn-sm" type="submit">
                        Mudar
                      </button>
                    </form>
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
