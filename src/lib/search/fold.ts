/**
 * Normalização para pesquisa: minúsculas e sem acentos ("Coleções" → "colecoes").
 * Mantém o comprimento do texto (um carácter por carácter), para as posições
 * encontradas no texto normalizado servirem no original (destaque e excerto).
 * Usado no servidor e no browser.
 */
export function fold(s: string): string {
  let out = "";
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    out += c.charCodeAt(0) < 128 ? c.toLowerCase() : (c.normalize("NFD")[0] ?? c).toLowerCase()[0] ?? c;
  }
  return out;
}

/** Termos da pesquisa, já normalizados (ignora pontuação e repetições). */
export function terms(q: string): string[] {
  return [...new Set(fold(q).split(/[^a-z0-9À-￿]+/).filter((w) => w.length >= 2 || /\d/.test(w)))].slice(0, 8);
}

/** Intervalos [início, fim) onde aparecem os termos, ordenados e sem sobreposições. */
export function matchRanges(text: string, ts: string[]): [number, number][] {
  const f = fold(text);
  const r: [number, number][] = [];
  for (const t of ts) {
    for (let i = f.indexOf(t); i >= 0; i = f.indexOf(t, i + t.length)) r.push([i, i + t.length]);
  }
  r.sort((a, b) => a[0] - b[0]);
  const out: [number, number][] = [];
  for (const x of r) {
    const last = out[out.length - 1];
    if (last && x[0] <= last[1]) last[1] = Math.max(last[1], x[1]);
    else out.push([...x]);
  }
  return out;
}
