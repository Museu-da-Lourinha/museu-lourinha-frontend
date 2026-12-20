import { asc } from "drizzle-orm";
import { requirePerm } from "@/lib/auth/session";
import { getDb } from "@/lib/db";
import { shopShippingRates, shopShippingZones } from "@/lib/db/schema";
import { countryOptions } from "@/lib/shop/countries";
import { centsToInput } from "@/lib/shop/catalog";
import { eur } from "@/lib/backoffice/format";
import { kg } from "@/lib/backoffice/shop-format";
import { ZoneForm } from "@/components/backoffice/loja/ZoneForm";

export const metadata = { title: "Loja · Envios" };

export default async function EnviosPage() {
  await requirePerm("loja.envios");
  const db = getDb();
  const [zones, rates] = await Promise.all([
    db.select().from(shopShippingZones).orderBy(asc(shopShippingZones.sort)),
    db.select().from(shopShippingRates).orderBy(asc(shopShippingRates.maxGrams)),
  ]);
  const countries = countryOptions("pt");
  const taken = new Map<string, string>();
  for (const z of zones) for (const c of z.countries) taken.set(c, z.id);
  const missingRates = zones.filter((z) => z.active && !rates.some((r) => r.zoneId === z.id));

  return (
    <>
      <h1 className="bo-h1">Envios (CTT)</h1>
      <p className="bo-sub">
        Portes por zona dos CTT e por peso da encomenda. O cliente paga o escalão mais baixo que cabe no peso total; acima do último escalão a zona não
        aceita a encomenda. O levantamento no Museu é sempre grátis. As bebidas alcoólicas só seguem para Portugal.
      </p>
      {missingRates.length > 0 && (
        <p className="bo-msg warn" style={{ marginBottom: 16 }}>
          Sem preços, estas zonas não aceitam envios: {missingRates.map((z) => z.namePt).join(", ")}. Os clientes podem sempre escolher levantar no Museu.
        </p>
      )}
      {zones.map((z) => {
        const zr = rates.filter((r) => r.zoneId === z.id);
        return (
          <details className="bo-section bo-zone" key={z.id} style={{ marginBottom: 14 }}>
            <summary>
              <strong>{z.namePt}</strong> <span className={`bo-badge ${z.active ? "ok" : "mute"}`}>{z.active ? "Ativa" : "Desligada"}</span>{" "}
              <span className="bo-muted">
                {z.kind !== "internacional" ? "Portugal" : z.rest ? "Resto do mundo" : `${z.countries.length} países`} ·{" "}
                {zr.length ? zr.map((r) => `até ${kg(r.maxGrams)} ${eur(r.priceCents)}`).join(" · ") : "sem preços"}
                {z.freeFromCents != null && ` · grátis a partir de ${eur(z.freeFromCents)}`}
              </span>
            </summary>
            <ZoneForm
              countries={z.kind === "internacional" && !z.rest ? countries.filter((c) => c.code !== "PT").map((c) => ({ ...c, other: taken.has(c.code) && taken.get(c.code) !== z.id })) : null}
              rest={z.rest}
              zone={{
                id: z.id,
                namePt: z.namePt,
                nameEn: z.nameEn ?? "",
                active: z.active,
                freeFrom: centsToInput(z.freeFromCents),
                selected: z.countries,
                rates: zr.map((r) => ({ kg: String(r.maxGrams / 1000).replace(".", ","), eur: centsToInput(r.priceCents) })),
              }}
            />
          </details>
        );
      })}
    </>
  );
}
