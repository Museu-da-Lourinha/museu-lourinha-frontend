import { requireStaff } from "@/lib/auth/session";
import { signOut } from "@/lib/backoffice/actions";
import { navFor } from "@/lib/backoffice/nav";
import { Sidebar } from "@/components/backoffice/Sidebar";

export const dynamic = "force-dynamic";

export default async function PainelLayout({ children }: { children: React.ReactNode }) {
  const staff = await requireStaff();
  return (
    <div className="bo-shell">
      <Sidebar groups={navFor(staff.isAdmin)} signOut={signOut} user={{ name: staff.name, role: staff.isAdmin ? "Administração" : "Receção" }} />
      <main className="bo-main">{children}</main>
    </div>
  );
}
