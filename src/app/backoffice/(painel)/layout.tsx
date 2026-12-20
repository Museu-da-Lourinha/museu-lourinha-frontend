import { asc, ne } from "drizzle-orm";
import { ROLE_LABEL, VIEW_AS_COOKIE, requireStaff } from "@/lib/auth/session";
import { getDb } from "@/lib/db";
import { user } from "@/lib/db/auth-schema";
import { setViewAs, signOut } from "@/lib/backoffice/actions";
import { navFor } from "@/lib/backoffice/nav";
import { Sidebar } from "@/components/backoffice/Sidebar";
import { NoStatsMarker } from "@/components/backoffice/NoStatsMarker";
import { cookies } from "next/headers";

export const dynamic = "force-dynamic";

export default async function PainelLayout({ children }: { children: React.ReactNode }) {
  const staff = await requireStaff();
  const viewing = staff.role !== staff.realRole || staff.viewingAs !== null;
  const developer = staff.realRole === "developer";
  const people = developer
    ? await getDb().select({ id: user.id, name: user.name }).from(user).where(ne(user.id, staff.id)).orderBy(asc(user.name))
    : [];
  const view = viewing ? ((await cookies()).get(VIEW_AS_COOKIE)?.value ?? "developer") : "developer";
  const who = staff.viewingAs ?? ROLE_LABEL[staff.role];
  return (
    <div className="bo-shell">
      <NoStatsMarker />
      <Sidebar
        groups={navFor(staff.can, staff.isAdmin)}
        signOut={signOut}
        user={{ name: staff.name, role: staff.viewingAs ? `A ver como ${staff.viewingAs}` : ROLE_LABEL[staff.role] }}
        viewAs={developer ? { current: view, people, set: setViewAs } : undefined}
      />
      <main className="bo-main">
        {viewing && (
          <div className="bo-viewas-banner" role="status">
            <span>
              Está a ver o backoffice como <strong>{who}</strong>. As ações também ficam limitadas a esses acessos.
            </span>
            <form action={setViewAs.bind(null, "developer")}>
              <button type="submit">Voltar à vista de Desenvolvimento</button>
            </form>
          </div>
        )}
        {children}
      </main>
    </div>
  );
}
