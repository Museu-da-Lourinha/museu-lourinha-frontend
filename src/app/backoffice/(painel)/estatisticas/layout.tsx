import { notFound } from "next/navigation";
import { SITE_V2 } from "@/lib/features";

/** As estatísticas de vendas só existe no site v2 (ver src/lib/features.ts). */
export default function Layout({ children }: { children: React.ReactNode }) {
  if (!SITE_V2) notFound();
  return children;
}
