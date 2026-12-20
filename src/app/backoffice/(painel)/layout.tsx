import { ROLE_LABEL, requireStaff } from "@/lib/auth/session";
import { setViewAs, signOut } from "@/lib/backoffice/actions";
import { navFor } from "@/lib/backoffice/nav";
import { Sidebar } from "@/components/backoffice/Sidebar";

export const dynamic = "force-dynamic";

export default async function PainelLayout({ children }: { children: React.ReactNode }) {
  const staff = await requireStaff();
  const viewing = staff.role !== staff.realRole;
  return (
    <div className="bo-shell">
      <Sidebar
        groups={navFor(staff.isAdmin)}
        signOut={signOut}
        user={{ name: staff.name, role: ROLE_LABEL[staff.role] }}
        viewAs={staff.realRole === "developer" ? { current: staff.role, set: setViewAs } : undefined}
      />
      <main className="bo-main">
        {viewing && (
          <div className="bo-viewas-banner" role="status">
            <span>
              Está a ver o backoffice como <strong>{ROLE_LABEL[staff.role]}</strong>. As ações também ficam limitadas a esse papel.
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
