import Link from "next/link";
import { eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth/session";
import { getDb } from "@/lib/db";
import { user } from "@/lib/db/auth-schema";
import { resetStaffPassword } from "@/lib/backoffice/actions";

export const metadata = { title: "Password temporária" };

/** Definir uma password temporária (para quem não tem acesso ao email). */
export default async function PasswordTemporariaPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const [u] = await getDb().select().from(user).where(eq(user.id, id));
  if (!u) notFound();
  return (
    <>
      <p className="bo-sub">
        <Link href="/backoffice/utilizadores">← Utilizadores</Link>
      </p>
      <h1 className="bo-h1">Password temporária</h1>
      <p className="bo-sub">
        {u.name} · {u.email}
      </p>
      <div className="bo-section" style={{ maxWidth: 560 }}>
        <p style={{ marginBottom: 18 }}>
          Use só quando a pessoa não tem acesso ao email (de resto, prefira <strong>Enviar link por email</strong>). Diga-lhe a password
          pessoalmente ou por telefone: no próximo login vai ter de escolher uma nova, e as sessões abertas noutros computadores terminam.
        </p>
        <form action={resetStaffPassword.bind(null, u.id)} className="bo-form">
          <label>
            Password temporária (mínimo 10 caracteres)
            <input autoComplete="off" minLength={10} name="password" required type="text" />
          </label>
          <button className="btn btn-az" type="submit">
            Definir password
          </button>
        </form>
      </div>
    </>
  );
}
