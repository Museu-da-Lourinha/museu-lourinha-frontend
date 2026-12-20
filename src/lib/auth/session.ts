import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getAuth } from ".";

export type Staff = { id: string; name: string; email: string; isAdmin: boolean; mustChangePassword: boolean };

/** Página onde se escolhe a password (obrigatória depois de um administrador a definir). */
export const PASSWORD_PAGE = "/backoffice/password";

/** Sessão do backoffice, incluindo quem ainda tem de trocar a password. */
export async function sessionStaff(): Promise<Staff | null> {
  const s = await getAuth().api.getSession({ headers: await headers() });
  if (!s || s.user.banned) return null;
  return {
    id: s.user.id,
    name: s.user.name,
    email: s.user.email,
    isAdmin: s.user.role === "admin",
    mustChangePassword: Boolean(s.user.mustChangePassword),
  };
}

/**
 * Utilizador do backoffice com sessão ativa e password já escolhida, ou null
 * (as rotas /api/backoffice usam isto: quem ainda tem de trocar a password não acede a nada).
 */
export async function currentStaff(): Promise<Staff | null> {
  const s = await sessionStaff();
  return s && !s.mustChangePassword ? s : null;
}

/** Exige sessão, mesmo que a password ainda tenha de ser trocada (só para a página da password). */
export async function requireSignedIn(): Promise<Staff> {
  const s = await sessionStaff();
  if (!s) redirect("/backoffice/login");
  return s;
}

/**
 * Exige sessão (receção ou administração); sem sessão → login.
 * Com uma password dada por um administrador → página para escolher uma nova
 * (vale para páginas e para ações do servidor).
 */
export async function requireStaff(): Promise<Staff> {
  const s = await requireSignedIn();
  if (s.mustChangePassword) redirect(PASSWORD_PAGE);
  return s;
}

/** Exige administração. */
export async function requireAdmin(): Promise<Staff> {
  const s = await requireStaff();
  if (!s.isAdmin) redirect("/backoffice");
  return s;
}
