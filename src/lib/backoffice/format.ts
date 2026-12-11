export const eur = (cents: number) =>
  new Intl.NumberFormat("pt-PT", { style: "currency", currency: "EUR" }).format(cents / 100);

export const dateLong = (iso: string) =>
  new Intl.DateTimeFormat("pt-PT", { weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(
    new Date(`${iso}T00:00:00Z`),
  );

export const dateTime = (d: Date | string | null | undefined) =>
  d
    ? new Intl.DateTimeFormat("pt-PT", { dateStyle: "short", timeStyle: "short", timeZone: "Europe/Lisbon" }).format(new Date(d))
    : "—";

export const STATUS: Record<string, { label: string; tone: string }> = {
  pending: { label: "Pendente", tone: "warn" },
  paid: { label: "Paga", tone: "ok" },
  expired: { label: "Expirada", tone: "mute" },
  cancelled: { label: "Cancelada", tone: "mute" },
  refunded: { label: "Reembolsada", tone: "bad" },
};

export const METHOD: Record<string, string> = { MBWAY: "MB WAY", MB: "Multibanco", CCARD: "Cartão", FREE: "Gratuito", "POS-numerario": "Numerário (receção)", "POS-cartao": "Cartão (receção)", "POS-mbway": "MB WAY (receção)", "—": "—" };
