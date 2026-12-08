"use client";

import { upload } from "@vercel/blob/client";

/**
 * Carrega um PDF a partir do browser e devolve o URL.
 * Com Vercel Blob vai diretamente para o Blob (ficheiros grandes, sem limite das funções);
 * em desenvolvimento passa pela rota, que o guarda em .uploads/.
 */
export async function uploadPdf(
  file: File,
  folder: "geal",
  onProgress?: (pct: number) => void,
): Promise<string> {
  if (file.type !== "application/pdf")
    throw new Error("Escolha um ficheiro PDF.");
  const mode = (await (await fetch("/api/backoffice/ficheiros")).json()) as {
    direct?: boolean;
    error?: string;
  };
  if (mode.error) throw new Error("Sem permissão.");
  const name = file.name
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9.]+/g, "-");
  if (mode.direct) {
    const blob = await upload(
      `${folder}/${name.endsWith(".pdf") ? name : `${name}.pdf`}`,
      file,
      {
        access: "public",
        handleUploadUrl: "/api/backoffice/ficheiros",
        contentType: "application/pdf",
        multipart: file.size > 8 * 1024 * 1024,
        onUploadProgress: (p) => onProgress?.(Math.round(p.percentage)),
      },
    );
    return blob.url;
  }
  const fd = new FormData();
  fd.set("file", file);
  fd.set("folder", folder);
  const res = await fetch("/api/backoffice/ficheiros", {
    method: "POST",
    body: fd,
  });
  const data = (await res.json()) as { url?: string; error?: string };
  if (!res.ok || !data.url)
    throw new Error(data.error ?? "Falha no carregamento.");
  onProgress?.(100);
  return data.url;
}
