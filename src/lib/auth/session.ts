import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { user as staffUser } from "@/lib/db/auth-schema";
import { getAuth } from ".";

/**
 * Papéis do backoffice:
 * - "user"      = acesso por áreas: só as permissões escolhidas em Utilizadores
 *                 (coluna user.permissions; ver src/lib/backoffice/nav.ts);
 * - "admin"     = Administração, acesso total (incluindo as contas);
 * - "developer" = Desenvolvimento (acesso total, e "Ver como": ver e usar o
 *                 backoffice exatamente como outra pessoa).
 */
export type Role = "user" | "admin" | "developer";

export const ROLE_LABEL: Record<Role, string> = { user: "Acesso por áreas", admin: "Administração", developer: "Desenvolvimento" };

export const asRole = (r: string | null | undefined): Role => (r === "admin" || r === "developer" ? r : "user");

export type Staff = {
  id: string;
  name: string;
  email: string;
  /** Papel com que o backoffice se comporta (o "Ver como", para o Desenvolvimento). */
  role: Role;
  /** Papel real da conta. */
  realRole: Role;
  /** Acesso total (Administração ou Desenvolvimento), no papel efetivo. */
  isAdmin: boolean;
  /** Permissões (só contam com acesso por áreas). */
  perms: string[];
  /** Tem esta permissão (com acesso total, todas). */
  can: (perm: string) => boolean;
  /** No "Ver como" de uma pessoa: o nome dela. */
  viewingAs: string | null;
  mustChangePassword: boolean;
};

/** Cookie do "Ver como" (só tem efeito em contas de Desenvolvimento): "admin" ou "u:<id da conta>". */
export const VIEW_AS_COOKIE = "ml-bo-view-as";

/** Página onde se escolhe a password (obrigatória depois de um administrador a definir). */
export const PASSWORD_PAGE = "/backoffice/password";

/** Sessão do backoffice, incluindo quem ainda tem de trocar a password. */
export async function sessionStaff(): Promise<Staff | null> {
  const s = await getAuth().api.getSession({ headers: await headers() });
  if (!s || s.user.banned) return null;
  const db = getDb();
  const realRole = asRole(s.user.role);
  let role = realRole;
  let permsOf = s.user.id;
  let viewingAs: string | null = null;
  if (realRole === "developer") {
    const view = (await cookies()).get(VIEW_AS_COOKIE)?.value;
    if (view === "admin") role = "admin";
    else if (view?.startsWith("u:")) {
      const [other] = await db
        .select({ id: staffUser.id, name: staffUser.name, role: staffUser.role })
        .from(staffUser)
        .where(eq(staffUser.id, view.slice(2)));
      if (other && other.id !== s.user.id) {
        role = asRole(other.role);
        permsOf = other.id;
        viewingAs = other.name;
      }
    }
  }
  const [row] = await db.select({ permissions: staffUser.permissions }).from(staffUser).where(eq(staffUser.id, permsOf));
  const perms = row?.permissions ?? [];
  const full = role !== "user";
  return {
    id: s.user.id,
    name: s.user.name,
    email: s.user.email,
    role,
    realRole,
    isAdmin: full,
    perms,
    can: (perm) => full || perms.includes(perm),
    viewingAs,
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

/** Exige acesso total (no papel efetivo: o Desenvolvimento a "ver como" outra pessoa não passa). */
export async function requireAdmin(): Promise<Staff> {
  const s = await requireStaff();
  if (!s.isAdmin) redirect("/backoffice");
  return s;
}

/**
 * Exige pelo menos uma das permissões (páginas e ações). Sem nenhuma, volta ao início.
 * Com acesso total passa sempre.
 */
export async function requirePerm(...perms: string[]): Promise<Staff> {
  const s = await requireStaff();
  if (!perms.some((p) => s.can(p))) redirect("/backoffice");
  return s;
}

/** Exige uma conta de Desenvolvimento (pelo papel real, qualquer que seja o "Ver como"). */
export async function requireDeveloper(): Promise<Staff> {
  const s = await requireStaff();
  if (s.realRole !== "developer") redirect("/backoffice");
  return s;
}
