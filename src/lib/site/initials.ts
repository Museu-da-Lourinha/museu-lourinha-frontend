/** Usado no site e no formulário do backoffice (sem dependências do servidor). */
/** "Carla Alexandra Tomás" → "CT" (primeira letra do primeiro e do último nome; ignora "de", "da", "F."…). */
export function initialsOf(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  const real = words.filter((w) => w.length > 2 && !w.endsWith("."));
  const w = real.length ? real : words;
  return ((w[0]?.[0] ?? "") + (w.length > 1 ? w[w.length - 1][0] : "")).toUpperCase();
}
