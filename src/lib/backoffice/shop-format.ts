/** Rótulos do backoffice para as encomendas da loja online. */
export const FULFILLMENT: Record<string, { label: string; tone: string }> = {
  novo: { label: "Por preparar", tone: "warn" },
  preparado: { label: "Preparada", tone: "info" },
  enviado: { label: "Enviada", tone: "ok" },
  entregue: { label: "Entregue", tone: "ok" },
};

export const kg = (g: number) => `${(g / 1000).toLocaleString("pt-PT", { maximumFractionDigits: 3 })} kg`;
