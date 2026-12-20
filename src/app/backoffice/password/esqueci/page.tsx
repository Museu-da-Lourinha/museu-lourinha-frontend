/* eslint-disable @next/next/no-img-element */
import { ForgotPasswordForm } from "@/components/backoffice/ForgotPasswordForm";

export const metadata = { title: "Esqueci-me da password" };
export const dynamic = "force-dynamic";

/** Pedido de link para repor a password (sem sessão). */
export default function EsqueciPasswordPage() {
  return (
    <main className="bo-login">
      <div className="bo-login-box">
        <div className="bo-login-head">
          <img alt="Museu da Lourinhã" src="/img/logo-branco.png" width={150} />
          <h1>Esqueci-me da password</h1>
        </div>
        <p className="bo-login-note">Indique o email da sua conta. Enviamos um link para escolher uma nova password.</p>
        <ForgotPasswordForm />
      </div>
    </main>
  );
}
