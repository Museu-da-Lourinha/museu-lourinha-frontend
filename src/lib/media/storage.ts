import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { randomBytes } from "node:crypto";
import { put } from "@vercel/blob";
import sharp from "sharp";

/**
 * Imagens carregadas no backoffice.
 * - Produção: Vercel Blob (BLOB_READ_WRITE_TOKEN, criado ao ligar um Blob store ao projeto).
 * - Desenvolvimento (sem token): pasta .uploads/, servida por /api/media/….
 *
 * Todas as imagens são reduzidas (lado maior ≤ maxSize px) e comprimidas em JPEG,
 * conforme a regra do site (imagens leves, ≤ 400 KB).
 */

const ACCEPTED = ["image/jpeg", "image/png", "image/webp", "image/heic", "image/heif", "image/avif"];
export const MAX_UPLOAD_BYTES = 12 * 1024 * 1024;

export class UploadError extends Error {}

const slug = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/\.[a-z0-9]+$/, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 50) || "imagem";

/** Guarda uma imagem e devolve o URL público. */
export async function uploadImage(file: File, folder: string, opts: { maxSize?: number; name?: string } = {}): Promise<string> {
  if (!ACCEPTED.includes(file.type)) throw new UploadError("Formato não suportado (use JPG, PNG ou WebP).");
  if (file.size > MAX_UPLOAD_BYTES) throw new UploadError("Imagem demasiado grande (máximo 12 MB).");

  let out: Buffer;
  try {
    out = await sharp(Buffer.from(await file.arrayBuffer()))
      .rotate() // respeita a orientação EXIF das fotos do telemóvel
      .resize({ width: opts.maxSize ?? 1600, height: opts.maxSize ?? 1600, fit: "inside", withoutEnlargement: true })
      .jpeg({ quality: 82, mozjpeg: true })
      .toBuffer();
  } catch {
    throw new UploadError("Não foi possível ler a imagem.");
  }

  const path = `${folder}/${slug(opts.name ?? file.name)}-${randomBytes(3).toString("hex")}.jpg`;

  if (process.env.BLOB_READ_WRITE_TOKEN) {
    const blob = await put(path, out, { access: "public", contentType: "image/jpeg", cacheControlMaxAge: 60 * 60 * 24 * 365 });
    return blob.url;
  }
  const file_ = join(process.cwd(), ".uploads", path);
  await mkdir(join(file_, ".."), { recursive: true });
  await writeFile(file_, out);
  return `/api/media/${path}`;
}
