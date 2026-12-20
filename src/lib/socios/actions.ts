"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { and, eq, gt, sql } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/lib/db";
import { members } from "@/lib/db/schema";
import { consumeLoginToken, currentMember, endSession, recentLoginLinks, startSession } from "./session";
import { sendLoginEmail } from "./emails";
import { startQuotaPayment } from "./payments.server";
import { ONLINE_TIERS, currentYear } from "./tiers";

/** Ações públicas da área de sócio e da inscrição online. */

const loc = (l: string) => (l === "en" ? "en" : "pt");
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export type LoginState = { sent?: boolean; error?: "invalid" };

/** Pede o link de acesso. Responde sempre igual (não revela quem é sócio). */
export async function requestLoginLink(_: LoginState, f: FormData): Promise<LoginState> {
  const email = String(f.get("email") ?? "").trim().toLowerCase();
  if (!EMAIL.test(email) || email.length > 200) return { error: "invalid" };
  const [m] = await getDb().select().from(members).where(sql`lower(${members.email}) = ${email}`);
  if (m && (await recentLoginLinks(m.id)) < 5) {
    try {
      await sendLoginEmail(m);
    } catch (e) {
      console.error("[socios] email de acesso falhou", e);
    }
  }
  return { sent: true };
}

/** Botão "Entrar" da página do link. */
export async function enterWithToken(locale: string, f: FormData) {
  const ok = await consumeLoginToken(String(f.get("t") ?? ""));
  const next = String(f.get("next") ?? "");
  redirect(`/${loc(locale)}/socios${ok ? (next === "pagar" ? "#quota" : "") : "/entrar?invalido=1"}`);
}

export async function logout(locale: string) {
  await endSession();
  redirect(`/${loc(locale)}/socios`);
}

/** Pagar a quota do ano corrente (sócio com sessão). */
export async function payQuota(locale: string) {
  const m = await currentMember();
  if (!m) redirect(`/${loc(locale)}/socios`);
  let url: string;
  try {
    url = await startQuotaPayment(m, currentYear());
  } catch (e) {
    console.error("[socios] pagamento da quota", e);
    redirect(`/${loc(locale)}/socios?pagamento=falhou`);
  }
  redirect(url);
}

/* ---------- Inscrição online ---------- */

const optDate = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .optional()
  .or(z.literal("").transform(() => undefined));

const JoinInput = z
  .object({
    tier: z.enum(ONLINE_TIERS),
    name: z.string().trim().min(3).max(200),
    email: z.string().trim().toLowerCase().max(200).regex(EMAIL),
    phone: z.string().trim().min(9).max(30),
    birthDate: optDate,
    nif: z
      .string()
      .trim()
      .regex(/^\d{9}$/)
      .optional()
      .or(z.literal("").transform(() => undefined)),
    address: z.string().trim().min(3).max(300),
    postalCode: z.string().trim().min(4).max(20),
    city: z.string().trim().min(2).max(100),
    consent: z.literal("on"),
    /** Armadilha para robôs (ver SchoolVisitInput). */
    sf_hp: z.string().max(0).optional(),
  })
  .refine((v) => v.tier !== "jovem" || v.birthDate, { path: ["birthDate"] });

export type JoinState = { error?: "invalid" | "emailExists" | "family" | "tooMany" | "server"; fields?: string[] };

export async function joinOnline(locale: string, _: JoinState, f: FormData): Promise<JoinState> {
  const raw = Object.fromEntries([...f.entries()].filter(([k]) => !k.startsWith("fam")).map(([k, v]) => [k, String(v)]));
  const parsed = JoinInput.safeParse(raw);
  if (!parsed.success) return { error: "invalid", fields: [...new Set(parsed.error.issues.map((i) => String(i.path[0] ?? "")))] };
  const v = parsed.data;

  // Família: restantes pessoas (2 a 5).
  const names = f.getAll("famName").map((x) => String(x).trim());
  const births = f.getAll("famBirth").map((x) => String(x).trim());
  const family = names
    .map((name, i) => ({ name: name.slice(0, 200), birthDate: /^\d{4}-\d{2}-\d{2}$/.test(births[i] ?? "") ? births[i] : undefined }))
    .filter((p) => p.name.length >= 2);
  if (v.tier === "familia" && (family.length < 2 || family.length > 5)) return { error: "family" };

  const h = await headers();
  const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || null;
  const db = getDb();
  if (ip) {
    const [r] = await db
      .select({ n: sql<number>`count(*)::int` })
      .from(members)
      .where(and(eq(members.clientIp, ip), gt(members.createdAt, sql`now() - interval '24 hours'`)));
    if ((r?.n ?? 0) >= 5) return { error: "tooMany" };
  }

  const data = {
    tier: v.tier,
    name: v.name,
    email: v.email,
    phone: v.phone,
    birthDate: v.birthDate ?? null,
    nif: v.nif ?? null,
    address: v.address,
    postalCode: v.postalCode,
    city: v.city,
    family: v.tier === "familia" ? family : null,
    source: "online",
    locale: loc(locale),
    consentAt: new Date(),
    clientIp: ip,
  };

  const [existing] = await db.select().from(members).where(sql`lower(${members.email}) = ${v.email}`);
  let member;
  if (existing) {
    // Só se reaproveita uma inscrição online nunca concluída (os dados são todos substituídos).
    if (existing.status !== "pendente" || existing.number) return { error: "emailExists" };
    [member] = await db.update(members).set(data).where(eq(members.id, existing.id)).returning();
  } else {
    [member] = await db.insert(members).values({ ...data, status: "pendente" }).returning();
  }
  await startSession(member.id);

  let url: string;
  try {
    url = await startQuotaPayment(member, currentYear());
  } catch (e) {
    console.error("[socios] inscrição: link de pagamento", e);
    return { error: "server" };
  }
  redirect(url);
}
