import { eq } from "drizzle-orm";
import { requireAdmin } from "@/lib/auth/session";
import { getDb } from "@/lib/db";
import { shopSettings } from "@/lib/db/schema";
import { ShopSettingsForm } from "@/components/backoffice/loja/ShopSettingsForm";

export const metadata = { title: "Loja · Definições" };

export default async function DefinicoesPage() {
  await requireAdmin();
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
        A compra online (carrinho e pagamento) ainda está em construção. Até lá,
        mesmo com a loja aberta, o botão de compra diz “em breve”.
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
