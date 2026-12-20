/* eslint-disable @next/next/no-img-element */
import { redirect } from "next/navigation";
import { sessionStaff } from "@/lib/auth/session";
import { LoginForm } from "@/components/backoffice/LoginForm";

export const metadata = { title: "Entrar" };
export const dynamic = "force-dynamic";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ password?: string }> }) {
  if (await sessionStaff()) redirect("/backoffice");
  return (
    <main className="bo-login">
      <div className="bo-login-box">
        <div className="bo-login-head">
          <img alt="Museu da Lourinhã" src="/img/logo-branco.png" width={150} />
          <h1>Backoffice</h1>
        </div>
        {(await searchParams).password === "reposta" && (
          <p className="bo-login-note">
            <span className="bo-msg ok" role="status">Password guardada. Já pode entrar com a nova password.</span>
          </p>
        )}
        <LoginForm />
      </div>
    </main>
  );
}
