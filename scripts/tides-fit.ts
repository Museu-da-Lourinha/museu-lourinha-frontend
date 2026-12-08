/**
 * Ajusta as constantes harmónicas da maré para a costa da Lourinhã e grava-as em
 * src/data/tides-lourinha.json (usadas por src/lib/tides.ts).
 *
 * Fonte: nível do mar horário do Open-Meteo (Marine API, sea_level_height_msl),
 * 2 anos. Correr de novo só se se quiser refazer o ajuste:
 *   npx tsx scripts/tides-fit.ts
 */
import { writeFileSync } from "node:fs";
import { CONSTITUENTS, terms } from "../src/lib/tides";

const LAT = 39.27;
const LON = -9.37;
const START = "2024-12-01";
const END = "2026-11-30";

async function main() {
  const url = `https://marine-api.open-meteo.com/v1/marine?latitude=${LAT}&longitude=${LON}&hourly=sea_level_height_msl&timezone=GMT&start_date=${START}&end_date=${END}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Open-Meteo ${res.status}`);
  const data = (await res.json()) as { hourly: { time: string[]; sea_level_height_msl: (number | null)[] } };
  const names = Object.keys(CONSTITUENTS);
  const n = 1 + 2 * names.length;

  // Equações normais (AᵀA x = Aᵀy).
  const ata = Array.from({ length: n }, () => new Float64Array(n));
  const aty = new Float64Array(n);
  let count = 0;
  data.hourly.time.forEach((t, i) => {
    const y = data.hourly.sea_level_height_msl[i];
    if (y == null) return;
    const tt = terms(Date.parse(`${t}:00Z`));
    const row = [1, ...names.flatMap((k) => tt[k])];
    for (let r = 0; r < n; r++) {
      aty[r] += row[r] * y;
      for (let c = 0; c < n; c++) ata[r][c] += row[r] * row[c];
    }
    count++;
  });

  // Eliminação de Gauss com pivô parcial.
  const M = ata.map((r, i) => [...r, aty[i]]);
  for (let col = 0; col < n; col++) {
    let piv = col;
    for (let r = col + 1; r < n; r++) if (Math.abs(M[r][col]) > Math.abs(M[piv][col])) piv = r;
    [M[col], M[piv]] = [M[piv], M[col]];
    for (let r = 0; r < n; r++) {
      if (r === col) continue;
      const k = M[r][col] / M[col][col];
      for (let c = col; c <= n; c++) M[r][c] -= k * M[col][c];
    }
  }
  const x = M.map((r, i) => r[n] / r[i]);

  const out = {
    source: `Open-Meteo Marine API, sea_level_height_msl, ${LAT},${LON}, ${START}..${END}, ${count} horas`,
    z0: Math.round(x[0] * 1e4) / 1e4,
    c: Object.fromEntries(names.map((k, i) => [k, [Math.round(x[1 + 2 * i] * 1e4) / 1e4, Math.round(x[2 + 2 * i] * 1e4) / 1e4]])),
  };
  writeFileSync("src/data/tides-lourinha.json", JSON.stringify(out, null, 2) + "\n");
  const amp = names.map((k, i) => [k, Math.hypot(x[1 + 2 * i], x[2 + 2 * i]).toFixed(3)]);
  console.log(`Ajuste com ${count} horas. Amplitudes (m):`, Object.fromEntries(amp));
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
