import { notFound } from "next/navigation";
import { after } from "next/server";
import { syncStockIfStale } from "@/lib/shop/vendus-stock.server";
import { SITE_V2 } from "@/lib/features";

/** A Loja do Museu só existe no site v2 (ver src/lib/features.ts). */
export default function Layout({ children }: { children: React.ReactNode }) {
  if (!SITE_V2) notFound();
  // Stock vindo do Vendus: se a última leitura tiver mais de 5 min, lê de novo depois de responder.
  after(() => syncStockIfStale(5));
  return children;
}
