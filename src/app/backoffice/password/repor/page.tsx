/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { ResetPasswordForm } from "@/components/backoffice/ResetPasswordForm";

export const metadata = { title: "Repor a password" };
export const dynamic = "force-dynamic";

/** Página do link enviado por email: escolher a nova password. */
export default async function ReporPasswordPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams;
  return (
    <main className="bo-login">
      <div className="bo-login-box">
        <div className="bo-login-head">
          <img alt="Museu da Lourinhã" src="/img/logo-branco.png" width={150} />
          <h1>Repor a password</h1>
        </div>
        {token ? (
          <ResetPasswordForm token={token} />
        ) : (
          <div className="bo-form">
            <p className="bo-msg bad">Este link não é válido.</p>
            <Link href="/backoffice/password/esqueci">Pedir novo link</Link>
          </div>
        )}
      </div>
    </main>
  );
}
