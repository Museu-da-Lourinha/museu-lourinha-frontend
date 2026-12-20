import { currentStaff } from "@/lib/auth/session";
import { ordersForExport } from "@/lib/backoffice/queries";
import { addDays, lisbonToday } from "@/lib/bilheteira/availability";

export const dynamic = "force-dynamic";

/** Exportação CSV (Excel PT: separador ";" e BOM UTF-8) das encomendas pagas/reembolsadas por data de visita. */
export async function GET(req: Request) {
  const staff = await currentStaff();
  if (!staff) return new Response("unauthorized", { status: 401 });
  if (!["bilheteira.encomendas"].some((p) => staff.can(p))) return new Response("forbidden", { status: 403 });
  const sp = new URL(req.url).searchParams;
  const ok = (d: string | null) => (d && /^\d{4}-\d{2}-\d{2}$/.test(d) ? d : null);
  const today = lisbonToday().date;
  const from = ok(sp.get("de")) ?? addDays(today, -30);
  const to = ok(sp.get("ate")) ?? today;
  const rows = await ordersForExport(from, to);
  const cell = (v: unknown) => {
    let s = v === null || v === undefined ? "" : String(v);
    // Texto vindo do público (ex. nome) que comece por = + - @ seria lido como fórmula pelo Excel.
    if (typeof v === "string" && /^[=+\-@\t\r]/.test(s)) s = `'${s}`;
    return /[";\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const head = ["Encomenda", "Estado", "Visita", "Data visita", "Hora", "Pessoas", "Total (€)", "Método", "Pago em", "Nome", "Email", "NIF", "Fatura"];
  const body = rows.map((o) =>
    [o.number, o.status, o.productName, o.visitDate, o.sessionStart, o.seats, (o.totalCents / 100).toFixed(2).replace(".", ","),
      o.paymentMethod, o.paidAt?.toISOString() ?? "", o.buyerName, o.buyerEmail, o.buyerNif, o.invoiceRef].map(cell).join(";"),
  );
  return new Response("﻿" + [head.join(";"), ...body].join("\r\n"), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="encomendas_${from}_${to}.csv"`,
    },
  });
}
