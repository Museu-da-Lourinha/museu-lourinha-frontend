import Link from "next/link";
import { eq } from "drizzle-orm";
import { requirePerm } from "@/lib/auth/session";
import { getDb } from "@/lib/db";
import { shopSettings } from "@/lib/db/schema";
import { ShopSettingsForm } from "@/components/backoffice/loja/ShopSettingsForm";

export const metadata = { title: "Loja · Definições" };

export default async function DefinicoesPage() {
  await requirePerm("loja.definicoes");
  const [s] = await getDb()
    .select()
    .from(shopSettings)
    .where(eq(shopSettings.id, 1));
  const open = s?.open ?? false;
  return (
    <>
      <h1 className="bo-h1">Definições da loja</h1>
      <p className="bo-sub">
        {open ? (
          <span className="bo-badge ok">Aberta</span>
        ) : (
          <span className="bo-badge mute">Fechada</span>
        )}{" "}
        Fechada, o público vê a página “em breve” com as categorias. Quem tem
        sessão no backoffice vê a loja completa, em pré-visualização:{" "}
        <a href="/pt/loja-online" rel="noreferrer" target="_blank">
          abrir a loja ↗
        </a>
      </p>
      <p className="bo-msg warn" style={{ marginBottom: 16 }}>
        Antes de abrir: preencha os preços dos portes em{" "}
        <Link href="/backoffice/loja/envios">Envios (CTT)</Link>, o peso de cada
        produto e confirme que o pagamento online (ifthenpay) está ligado.
      </p>
      <div className="bo-section">
        <ShopSettingsForm
          noticeEn={s?.noticeEn ?? null}
          noticePt={s?.noticePt ?? null}
          open={open}
        />
      </div>
    </>
  );
}
