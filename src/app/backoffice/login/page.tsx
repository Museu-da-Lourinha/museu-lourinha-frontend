/* eslint-disable @next/next/no-img-element */
import { redirect } from "next/navigation";
import { currentStaff } from "@/lib/auth/session";
import { LoginForm } from "@/components/backoffice/LoginForm";

export const metadata = { title: "Entrar" };
export const dynamic = "force-dynamic";

export default async function LoginPage() {
  if (await currentStaff()) redirect("/backoffice");
  return (
    <main className="bo-login">
      <div className="bo-login-box">
        <div className="bo-login-head">
          <img alt="Museu da Lourinhã" src="/img/logo-branco.png" width={150} />
          <h1>Backoffice da bilheteira</h1>
        </div>
        <LoginForm />
      </div>
    </main>
  );
}
