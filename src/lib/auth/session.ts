import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getAuth } from ".";

export type Staff = { id: string; name: string; email: string; isAdmin: boolean };

/** Utilizador do backoffice com sessão ativa, ou null. */
export async function currentStaff(): Promise<Staff | null> {
  const s = await getAuth().api.getSession({ headers: await headers() });
  if (!s || s.user.banned) return null;
  return { id: s.user.id, name: s.user.name, email: s.user.email, isAdmin: s.user.role === "admin" };
}

/** Exige sessão (receção ou administração); sem sessão → login. */
export async function requireStaff(): Promise<Staff> {
  const s = await currentStaff();
  if (!s) redirect("/backoffice/login");
  return s;
}

/** Exige administração. */
export async function requireAdmin(): Promise<Staff> {
  const s = await requireStaff();
  if (!s.isAdmin) redirect("/backoffice");
  return s;
}
