import { UploadError, uploadImage } from "@/lib/media/storage";

/**
 * Lê um ImageField do formulário: ficheiro novo (carregado e comprimido),
 * "Remover" (null) ou o caminho escrito. Só para server actions.
 */
export async function imageFromForm(
  f: FormData,
  name: string,
  opts: { folder: string; title: string; maxSize?: number },
): Promise<{ image: string | null } | { error: string }> {
  const file = f.get(`${name}File`);
  if (file instanceof File && file.size > 0) {
    try {
      return {
        image: await uploadImage(file, opts.folder, {
          maxSize: opts.maxSize ?? 1600,
          name: opts.title,
        }),
      };
    } catch (e) {
      return {
        error:
          e instanceof UploadError ? e.message : "Falha a guardar a imagem.",
      };
    }
  }
  if (f.get(`${name}Remove`) === "on") return { image: null };
  const path = String(f.get(name) ?? "").trim();
  if (!path) return { image: null };
  if (!/^(\/(img|api\/media)\/\S+|https:\/\/\S+)$/.test(path))
    return {
      error: "Imagem: escolha um ficheiro, ou um caminho /img/… ou https://…",
    };
  return { image: path };
}
