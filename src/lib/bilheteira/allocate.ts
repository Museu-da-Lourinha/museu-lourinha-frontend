import type { Product, Ticket } from "@/data/bilheteira";

/**
 * Escolha automática de bilhetes (servidor e browser).
 *
 * Quando uma visita tem pacotes (ex.: Bilhete Família) ou preço de grupo, o cliente diz só
 * quem vem (quantos adultos, crianças, seniores…) e aqui escolhe-se a combinação de bilhetes
 * mais barata. A encomenda continua feita dos bilhetes reais (fatura, check-in e relatórios
 * não mudam). O servidor volta a calcular: do browser só chega quem vem.
 */

/** Visita com escolha automática: tem pelo menos um pacote ou preço de grupo à venda. */
export function isSmart(product: Product): boolean {
  return personTickets(product).length > 0 && product.tickets.some((t) => t.active !== false && (t.covers || t.groupOf));
}

/** Bilhetes "por pessoa" (os que o cliente escolhe): os que não são pacote nem grupo. */
export function personTickets(product: Product): Ticket[] {
  return product.tickets.filter((t) => t.active !== false && !t.covers && !t.groupOf);
}

export type Allocation = {
  /** id do bilhete → quantidade (pronto para quote()). */
  quantities: Record<string, number>;
  totalCents: number;
  /** Quanto custaria tudo com bilhetes individuais. */
  individualCents: number;
};

/** Limite de pessoas por compra online (o resto: visitas de grupo/escolas). */
export const SMART_MAX_PEOPLE = 60;

export function allocate(product: Product, people: Record<string, number>): Allocation {
  const persons = personTickets(product);
  const price = new Map(persons.map((t) => [t.id, t.priceCents]));
  const need: Record<string, number> = {};
  for (const t of persons) {
    const n = Math.max(0, Math.min(SMART_MAX_PEOPLE, Math.floor(people[t.id] ?? 0)));
    if (n) need[t.id] = n;
  }
  const individualCents = Object.entries(need).reduce((s, [id, n]) => s + n * (price.get(id) ?? 0), 0);

  // Pacotes que só usam bilhetes por pessoa desta visita.
  const packs = product.tickets.filter(
    (t) => t.active !== false && t.covers && Object.keys(t.covers).length && Object.keys(t.covers).every((id) => price.has(id)),
  );
  const group = product.tickets.find((t) => t.active !== false && t.groupOf?.length);

  let best: { cost: number; q: Record<string, number> } | null = null;

  /** Resto sem pacotes: individuais ou, a partir do mínimo, preço de grupo para os mais caros. */
  const finish = (rest: Record<string, number>, packQ: Record<string, number>, packCost: number) => {
    const indiv = Object.entries(rest).reduce((s, [id, n]) => s + n * (price.get(id) ?? 0), 0);
    let cost = indiv;
    let q: Record<string, number> = { ...packQ, ...Object.fromEntries(Object.entries(rest).filter(([, n]) => n > 0)) };
    if (group) {
      // Pessoas que o grupo pode cobrir, da mais cara para a mais barata.
      const elig = Object.entries(rest)
        .filter(([id, n]) => n > 0 && group.groupOf!.includes(id))
        .flatMap(([id, n]) => Array.from({ length: n }, () => id))
        .sort((a, b) => (price.get(b) ?? 0) - (price.get(a) ?? 0));
      for (let k = Math.max(1, group.minQty); k <= Math.min(elig.length, group.maxQty); k++) {
        const inGroup = elig.slice(0, k);
        const saved = inGroup.reduce((s, id) => s + (price.get(id) ?? 0), 0);
        const c = indiv - saved + k * group.priceCents;
        if (c < cost) {
          cost = c;
          const left = { ...rest };
          for (const id of inGroup) left[id]--;
          q = { ...packQ, [group.id]: k, ...Object.fromEntries(Object.entries(left).filter(([, n]) => n > 0)) };
        }
      }
    }
    const total = packCost + cost;
    if (!best || total < best.cost || (total === best.cost && count(q) < count(best.q))) best = { cost: total, q };
  };

  const count = (q: Record<string, number>) => Object.values(q).reduce((s, n) => s + n, 0);

  // Experimenta todas as quantidades de cada pacote (poucas pessoas: é rápido).
  const walk = (i: number, rest: Record<string, number>, packQ: Record<string, number>, packCost: number) => {
    if (i === packs.length) return finish(rest, packQ, packCost);
    const p = packs[i];
    const fits = Math.min(p.maxQty, ...Object.entries(p.covers!).map(([id, n]) => Math.floor((rest[id] ?? 0) / n)));
    for (let k = 0; k <= fits; k++) {
      if (k > 0 && k < p.minQty) continue;
      const left = { ...rest };
      for (const [id, n] of Object.entries(p.covers!)) left[id] = (left[id] ?? 0) - n * k;
      walk(i + 1, left, k ? { ...packQ, [p.id]: k } : packQ, packCost + k * p.priceCents);
    }
  };
  walk(0, need, {}, 0);

  const b = best as { cost: number; q: Record<string, number> } | null;
  return { quantities: b?.q ?? {}, totalCents: b?.cost ?? 0, individualCents };
}
