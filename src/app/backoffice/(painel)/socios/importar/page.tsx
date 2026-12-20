import { requirePerm } from "@/lib/auth/session";
import { IMPORT_COLUMNS } from "@/lib/socios/import";
import { ImportForm } from "@/components/backoffice/socios/ImportForm";

export const metadata = { title: "Importar sócios" };

/** Importar a lista de sócios que o Museu já tem (CSV exportado do Excel). */
export default async function ImportarSociosPage() {
  await requirePerm("socios.importar");
  return (
    <>
      <h1 className="bo-h1">Importar lista de sócios</h1>
      <p className="bo-sub">
        Primeiro lê-se o ficheiro e mostra-se o que vai entrar; só depois se grava. Linhas com um n.º ou email que já existam ficam de fora (não
        substituem sócios já criados).
      </p>
      <div className="bo-section">
        <p className="bo-muted" style={{ marginTop: 0 }}>
          Colunas reconhecidas (a ordem não importa; só &quot;nome&quot; é obrigatória): {IMPORT_COLUMNS.join(", ")}. Em &quot;quotas pagas&quot; escreva os anos
          separados por espaços (ex.: 2024 2025). Modalidade: Individual, Jovem, Família ou Mecenas.
        </p>
        <ImportForm columns={IMPORT_COLUMNS} />
      </div>
    </>
  );
}
