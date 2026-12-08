import { and, eq, notExists, sql } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { memberQuotas, members } from "@/lib/db/schema";

/** Sócios ativos sem a quota de `year` paga (por n.º de sócio). */
export async function unpaidMembers(year: number) {
  const db = getDb();
  return db
    .select()
    .from(members)
    .where(
      and(
        eq(members.status, "ativo"),
        notExists(
          db
            .select({ x: sql`1` })
            .from(memberQuotas)
            .where(and(eq(memberQuotas.memberId, members.id), eq(memberQuotas.year, year), eq(memberQuotas.status, "paga"))),
        ),
      ),
    )
    .orderBy(members.number);
}
