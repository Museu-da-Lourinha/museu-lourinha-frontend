import Link from "next/link";
import { requirePerm } from "@/lib/auth/session";
import { MemberForm } from "@/components/backoffice/socios/MemberForm";

export const metadata = { title: "Novo sócio" };

export default async function NovoSocioPage() {
  await requirePerm("socios.lista");
  return (
    <>
      <p className="bo-sub">
        <Link href="/backoffice/socios">← Sócios</Link>
      </p>
      <h1 className="bo-h1">Novo sócio</h1>
      <p className="bo-sub">Para sócios inscritos na receção ou por email. Quem se inscreve no site aparece sozinho na lista.</p>
      <div className="bo-section" style={{ maxWidth: 760 }}>
        <MemberForm />
      </div>
    </>
  );
}
