"use server";

import { revalidatePath } from "next/cache";
import { requireStaff } from "@/lib/auth/session";
import { getDb } from "@/lib/db";
import { auditLog } from "@/lib/db/schema";
import { createPosSale, invoicePosSale, PosSaleRejected, type PosSaleInput } from "./sales.server";

/** Ações da caixa da receção. Toda a equipa vende; tudo fica no audit_log. */

export async function submitPosSale(input: PosSaleInput): Promise<{ error?: string; id?: string }> {
  const staff = await requireStaff();
  try {
    const s = await createPosSale(input, staff);
    await getDb()
      .insert(auditLog)
      .values({ userId: staff.id, userEmail: staff.email, action: "pos-sale", orderId: null, details: { sale: s.number, total: s.totalCents, method: s.method } });
    revalidatePath("/backoffice/caixa", "layout");
    return { id: s.id };
  } catch (e) {
    if (e instanceof PosSaleRejected) return { error: e.message };
    console.error("[caixa] venda falhou", e);
    return { error: "Não foi possível registar a venda. Tente de novo." };
  }
}

export async function retryPosInvoice(saleId: string) {
  const staff = await requireStaff();
  const result = await invoicePosSale(saleId);
  await getDb().insert(auditLog).values({ userId: staff.id, userEmail: staff.email, action: "pos-invoice-retry", orderId: null, details: { saleId, result } });
  revalidatePath(`/backoffice/caixa/vendas/${saleId}`);
}
