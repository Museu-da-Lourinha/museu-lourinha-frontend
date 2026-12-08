import { getDb } from "@/lib/db";

type Tx = Parameters<Parameters<ReturnType<typeof getDb>["transaction"]>[0]>[0];

/**
 * Grava uma ordem nova (sort = 0, 10, 20…) depois de confirmar que a lista
 * recebida tem exatamente os itens do grupo (nada a mais, nada a menos).
 */
export async function saveOrder(
  ids: string[],
  groupIds: string[],
  set: (t: Tx, id: string, sort: number) => Promise<unknown>,
): Promise<{ error?: string }> {
  if (
    !Array.isArray(ids) ||
    ids.length !== groupIds.length ||
    new Set(ids).size !== ids.length ||
    !ids.every((id) => groupIds.includes(id))
  )
    return {
      error: "A lista mudou entretanto. Recarregue a página e tente de novo.",
    };
  await getDb().transaction(async (t) => {
    for (const [k, id] of ids.entries()) await set(t, id, k * 10);
  });
  return {};
}
