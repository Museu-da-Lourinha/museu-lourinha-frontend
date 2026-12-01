/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { requireStaff } from "@/lib/auth/session";
import { signOut } from "@/lib/backoffice/actions";
import { BoNav } from "@/components/backoffice/BoNav";

export const dynamic = "force-dynamic";

export default async function PainelLayout({ children }: { children: React.ReactNode }) {
  const staff = await requireStaff();
  const links = [
    { href: "/backoffice", label: "Painel" },
    { href: "/backoffice/checkin", label: "Check-in" },
    { href: "/backoffice/sessoes", label: "Sessões" },
    { href: "/backoffice/encomendas", label: "Encomendas" },
    ...(staff.isAdmin
      ? [
          { href: "/backoffice/catalogo", label: "Catálogo" },
          { href: "/backoffice/fechos", label: "Datas fechadas" },
          { href: "/backoffice/utilizadores", label: "Utilizadores" },
        ]
      : []),
  ];
  return (
    <>
      <header className="bo-top">
        <div className="bo-wrap bo-top-in">
          <Link className="bo-brand" href="/backoffice">
            <img alt="Museu da Lourinhã" src="/img/logo-branco.png" width={110} />
            <span>Bilheteira</span>
          </Link>
          <BoNav links={links} />
          <div className="bo-user">
            <span>
              {staff.name}
              <small>{staff.isAdmin ? "Administração" : "Receção"}</small>
            </span>
            <form action={signOut}>
              <button type="submit">Sair</button>
            </form>
          </div>
        </div>
      </header>
      <main className="bo-wrap bo-main">{children}</main>
    </>
  );
}
