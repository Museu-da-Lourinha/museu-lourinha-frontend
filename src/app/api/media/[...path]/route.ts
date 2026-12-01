import { readFile } from "node:fs/promises";
import { join, normalize } from "node:path";

/**
 * Serve as imagens e os PDFs guardados localmente (desenvolvimento, sem Vercel Blob).
 * Em produção as imagens têm URLs do Vercel Blob e esta rota não é usada.
 */
export async function GET(_: Request, ctx: { params: Promise<unknown> }) {
  if (process.env.BLOB_READ_WRITE_TOKEN) return new Response("not found", { status: 404 });
  const { path } = (await ctx.params) as { path: string[] };
  const root = join(process.cwd(), ".uploads");
  const file = normalize(join(root, ...path));
  const type = file.endsWith(".jpg") ? "image/jpeg" : file.endsWith(".pdf") ? "application/pdf" : null;
  if (!file.startsWith(root + "/") || !type) return new Response("not found", { status: 404 });
  try {
    const data = await readFile(file);
    return new Response(new Uint8Array(data), { headers: { "Content-Type": type, "Cache-Control": "public, max-age=3600" } });
  } catch {
    return new Response("not found", { status: 404 });
  }
}
