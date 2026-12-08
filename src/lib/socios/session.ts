import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { and, eq, gt, isNull, sql } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { memberLoginTokens, members, type Member } from "@/lib/db/schema";
import { siteUrl } from "@/lib/bilheteira/site-url";

/**
 * Sessão da área de sócio: entra-se com um link enviado por email (sem palavra-passe).
 * O link leva a uma página com o botão "Entrar" (o token só é gasto ao carregar no
 * botão, para os filtros de email que abrem links não o gastarem).
 * A sessão é um cookie assinado (HMAC com BETTER_AUTH_SECRET), válido 30 dias.
 */

const COOKIE = "ml_socio";
const SESSION_DAYS = 30;

const secret = () => {
  const s = process.env.BETTER_AUTH_SECRET;
  if (!s) throw new Error("BETTER_AUTH_SECRET não está definido");
  return s;
};
const sign = (v: string) => createHmac("sha256", secret()).update(`socio:${v}`).digest("base64url");
const hash = (token: string) => createHash("sha256").update(token).digest("hex");

/** Cria um link de acesso. `minutes`: validade (60 no "entrar"; mais nos lembretes de quota). */
export async function createLoginLink(m: Pick<Member, "id" | "locale">, minutes = 60, next?: string) {
  const token = randomBytes(24).toString("base64url");
  await getDb()
    .insert(memberLoginTokens)
    .values({ tokenHash: hash(token), memberId: m.id, expiresAt: new Date(Date.now() + minutes * 60_000) });
  const q = new URLSearchParams({ t: token, ...(next ? { next } : {}) });
  return `${siteUrl()}/${m.locale === "en" ? "en" : "pt"}/socios/entrar?${q}`;
}

/** Links pedidos na última hora (limite contra abusos). */
export async function recentLoginLinks(memberId: string) {
  const [r] = await getDb()
    .select({ n: sql<number>`count(*)::int` })
    .from(memberLoginTokens)
    .where(and(eq(memberLoginTokens.memberId, memberId), gt(memberLoginTokens.createdAt, sql`now() - interval '1 hour'`)));
  return r?.n ?? 0;
}

/** O token ainda serve? (sem o gastar) */
export async function tokenIsValid(token: string) {
  if (!/^[A-Za-z0-9_-]{20,64}$/.test(token)) return false;
  const [t] = await getDb()
    .select({ id: memberLoginTokens.memberId })
    .from(memberLoginTokens)
    .where(and(eq(memberLoginTokens.tokenHash, hash(token)), isNull(memberLoginTokens.usedAt), gt(memberLoginTokens.expiresAt, new Date())));
  return Boolean(t);
}

/** Gasta o token e abre a sessão. Devolve false se o link já não for válido. */
export async function consumeLoginToken(token: string): Promise<boolean> {
  if (!/^[A-Za-z0-9_-]{20,64}$/.test(token)) return false;
  const db = getDb();
  const [t] = await db
    .update(memberLoginTokens)
    .set({ usedAt: new Date() })
    .where(and(eq(memberLoginTokens.tokenHash, hash(token)), isNull(memberLoginTokens.usedAt), gt(memberLoginTokens.expiresAt, new Date())))
    .returning({ memberId: memberLoginTokens.memberId });
  if (!t) return false;
  await db.update(members).set({ lastLoginAt: new Date() }).where(eq(members.id, t.memberId));
  await startSession(t.memberId);
  return true;
}

export async function startSession(memberId: string) {
  const exp = Date.now() + SESSION_DAYS * 86400_000;
  const v = `${memberId}.${exp}`;
  (await cookies()).set(COOKIE, `${v}.${sign(v)}`, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_DAYS * 86400,
  });
}

export async function endSession() {
  (await cookies()).delete(COOKIE);
}

/** Sócio com sessão aberta, ou null. */
export async function currentMember(): Promise<Member | null> {
  const raw = (await cookies()).get(COOKIE)?.value;
  if (!raw) return null;
  const [id, exp, sig] = raw.split(".");
  if (!id || !exp || !sig || Number(exp) < Date.now()) return null;
  const good = Buffer.from(sign(`${id}.${exp}`));
  const got = Buffer.from(sig);
  if (good.length !== got.length || !timingSafeEqual(good, got)) return null;
  if (!/^[0-9a-f-]{36}$/.test(id)) return null;
  const [m] = await getDb().select().from(members).where(eq(members.id, id));
  return m ?? null;
}
