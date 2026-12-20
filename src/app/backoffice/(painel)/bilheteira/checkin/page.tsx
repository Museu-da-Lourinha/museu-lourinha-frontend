import { requirePerm } from "@/lib/auth/session";
import { CheckInPanel } from "@/components/backoffice/CheckInPanel";

export const metadata = { title: "Check-in" };

export default async function CheckInPage() {
  await requirePerm("bilheteira.checkin");
  return (
    <>
      <h1 className="bo-h1">Check-in</h1>
      <p className="bo-sub">Leia o QR do bilhete (leitor ou câmara) ou escreva o código.</p>
      <CheckInPanel />
    </>
  );
}
