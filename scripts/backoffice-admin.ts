/**
 * Cria (ou promove) um administrador do backoffice.
 * Uso: npm run backoffice:admin -- email@museulourinha.org "Nome" 'password-com-10+caracteres'
 * Se o email já existir, passa a administrador (a password não muda).
 */
import { eq } from "drizzle-orm";
import { createAuth } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { user } from "@/lib/db/auth-schema";

async function main() {
  const [email, name, password] = process.argv.slice(2);
  if (!email || !name) throw new Error("Uso: npm run backoffice:admin -- <email> <nome> <password>");
  const db = getDb();
  const [existing] = await db.select().from(user).where(eq(user.email, email.toLowerCase()));
  if (!existing) {
    if (!password || password.length < 10) throw new Error("Password com pelo menos 10 caracteres");
    await createAuth({ allowSignUp: true }).api.signUpEmail({ body: { email, name, password } });
  }
  await db.update(user).set({ role: "admin" }).where(eq(user.email, email.toLowerCase()));
  console.log(existing ? `${email} passou a administrador.` : `Administrador ${email} criado.`);
  process.exit(0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
