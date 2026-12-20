import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { getAuth } from ".";

/**
 * Papéis do backoffice:
 * - "user"      = Receção (check-in, encomendas, fatura, reenvio de emails);
 * - "admin"     = Administração (tudo, incluindo reembolsos e contas);
 * - "developer" = Desenvolvimento (tudo o que a Administração faz, e "Ver como":
 *                 ver e usar o backoffice exatamente como outro papel).
 */
export type Role = "user" | "admin" | "developer";

export const ROLE_LABEL: Record<Role, string> = { user: "Receção", admin: "Administração", developer: "Desenvolvimento" };

export const asRole = (r: string | null | undefined): Role => (r === "admin" || r === "developer" ? r : "user");

export type Staff = {
  id: string;
  name: string;
  email: string;
  /** Papel com que o backoffice se comporta (o "Ver como", para o Desenvolvimento). */
  role: Role;
  /** Papel real da conta. */
  realRole: Role;
  /** Administração ou Desenvolvimento, no papel efetivo. */
  isAdmin: boolean;
  mustChangePassword: boolean;
};

/** Cookie do "Ver como" (só tem efeito em contas de Desenvolvimento). */
export const VIEW_AS_COOKIE = "ml-bo-view-as";

/** Página onde se escolhe a password (obrigatória depois de um administrador a definir). */
export const PASSWORD_PAGE = "/backoffice/password";

/** Sessão do backoffice, incluindo quem ainda tem de trocar a password. */
export async function sessionStaff(): Promise<Staff | null> {
  const s = await getAuth().api.getSession({ headers: await headers() });
  if (!s || s.user.banned) return null;
  const realRole = asRole(s.user.role);
  let role = realRole;
  if (realRole === "developer") {
    const view = (await cookies()).get(VIEW_AS_COOKIE)?.value;
    if (view === "user" || view === "admin") role = view;
  }
  return {
    id: s.user.id,
    name: s.user.name,
    email: s.user.email,
    role,
    realRole,
    isAdmin: role !== "user",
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

/** Exige administração (no papel efetivo: o Desenvolvimento a "ver como Receção" não passa). */
export async function requireAdmin(): Promise<Staff> {
  const s = await requireStaff();
  if (!s.isAdmin) redirect("/backoffice");
  return s;
}

/** Exige uma conta de Desenvolvimento (pelo papel real, qualquer que seja o "Ver como"). */
export async function requireDeveloper(): Promise<Staff> {
  const s = await requireStaff();
  if (s.realRole !== "developer") redirect("/backoffice");
  return s;
}
