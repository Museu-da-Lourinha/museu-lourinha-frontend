/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { requireSignedIn } from "@/lib/auth/session";
import { signOut } from "@/lib/backoffice/actions";
import { ChangePasswordForm } from "@/components/backoffice/ChangePasswordForm";

export const metadata = { title: "Password" };
export const dynamic = "force-dynamic";

/**
 * Escolher a própria password. Obrigatória quando a password foi dada por um administrador
 * (conta nova ou password redefinida); de resto, acessível a partir do menu.
 */
export default async function PasswordPage() {
  const staff = await requireSignedIn();
  const forced = staff.mustChangePassword;
  return (
    <main className="bo-login">
      <div className="bo-login-box">
        <div className="bo-login-head">
          <img alt="Museu da Lourinhã" src="/img/logo-branco.png" width={150} />
          <h1>{forced ? "Escolha a sua password" : "Alterar password"}</h1>
        </div>
        <p className="bo-login-note">
          {forced
            ? `Olá, ${staff.name}. A password que recebeu foi definida por um administrador. Antes de continuar, escolha uma password só sua.`
            : `Conta ${staff.email}.`}
        </p>
        <ChangePasswordForm email={staff.email} />
        <form action={signOut} className="bo-login-foot">
          {forced ? <span /> : <Link href="/backoffice">← Voltar ao backoffice</Link>}
          <button type="submit">Sair</button>
        </form>
      </div>
    </main>
  );
}
