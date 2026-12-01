import { asc, eq } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { museumStaff } from "@/lib/db/schema";
import { initialsOf } from "./initials";

export { initialsOf };

/** Colaboradores do GEAL – Museu da Lourinhã (página Museu → Equipa), editados no backoffice. */
export type StaffCard = { initials: string; name: string; role: string };

export async function staffCards(locale: string): Promise<StaffCard[]> {
  const rows = await getDb().select().from(museumStaff).where(eq(museumStaff.active, true)).orderBy(asc(museumStaff.sort), asc(museumStaff.name));
  return rows.map((r) => ({
    initials: r.initials?.trim() || initialsOf(r.name),
    name: r.name,
    role: (locale === "en" && r.roleEn) || r.rolePt,
  }));
}
