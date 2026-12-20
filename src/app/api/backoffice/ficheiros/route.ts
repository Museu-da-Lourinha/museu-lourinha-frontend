import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { handleUpload, type HandleUploadBody } from "@vercel/blob/client";
import { currentStaff } from "@/lib/auth/session";

/**
 * Carregamento de PDFs do backoffice (documentos do GEAL).
 * - Produção (Vercel Blob): o browser envia o ficheiro diretamente para o Blob
 *   (sem o limite de 4,5 MB das funções); aqui só se autoriza (POST JSON).
 * - Desenvolvimento (sem BLOB_READ_WRITE_TOKEN): recebe o ficheiro (multipart) e
 *   guarda-o em .uploads/, servido por /api/media/….
 * Só para quem gere o GEAL (permissão site.geal).
 */
const MAX_BYTES = 50 * 1024 * 1024;
const FOLDERS = ["geal"];

const slug = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/\.pdf$/, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 60) || "documento";

export async function GET() {
  const staff = await currentStaff();
  if (!staff?.can("site.geal")) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  return NextResponse.json({ direct: !!process.env.BLOB_READ_WRITE_TOKEN });
}

export async function POST(req: Request) {
  const staff = await currentStaff();
  if (!staff?.can("site.geal")) return NextResponse.json({ error: "Sem permissão." }, { status: 403 });

  if (process.env.BLOB_READ_WRITE_TOKEN) {
    const body = (await req.json()) as HandleUploadBody;
    try {
      const res = await handleUpload({
        body,
        request: req,
        onBeforeGenerateToken: async (pathname) => {
          if (!FOLDERS.some((f) => pathname.startsWith(`${f}/`)) || !pathname.endsWith(".pdf")) throw new Error("Caminho inválido.");
          return { allowedContentTypes: ["application/pdf"], maximumSizeInBytes: MAX_BYTES, addRandomSuffix: true, cacheControlMaxAge: 60 * 60 * 24 * 365 };
        },
      });
      return NextResponse.json(res);
    } catch (e) {
      return NextResponse.json({ error: e instanceof Error ? e.message : "Falha no carregamento." }, { status: 400 });
    }
  }

  // Desenvolvimento: guarda localmente.
  const form = await req.formData();
  const file = form.get("file");
  const folder = String(form.get("folder") ?? "");
  if (!(file instanceof File) || file.type !== "application/pdf") return NextResponse.json({ error: "Escolha um ficheiro PDF." }, { status: 400 });
  if (file.size > MAX_BYTES) return NextResponse.json({ error: "Ficheiro demasiado grande (máximo 50 MB)." }, { status: 400 });
  if (!FOLDERS.includes(folder)) return NextResponse.json({ error: "Pasta inválida." }, { status: 400 });
  const path = `${folder}/${slug(file.name)}-${randomBytes(3).toString("hex")}.pdf`;
  const dest = join(process.cwd(), ".uploads", path);
  await mkdir(join(dest, ".."), { recursive: true });
  await writeFile(dest, Buffer.from(await file.arrayBuffer()));
  return NextResponse.json({ url: `/api/media/${path}` });
}
