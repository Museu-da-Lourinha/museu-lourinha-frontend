/**
 * Previsão de marés para a costa da Lourinhã (praias do Caniçal, Porto Batel,
 * Porto Dinheiro), para planear as visitas de campo.
 *
 * Método harmónico clássico: a maré é uma soma de ondas com períodos astronómicos
 * conhecidos (M2, S2, K1, O1…). As amplitudes e fases de cada onda neste ponto
 * da costa estão em src/data/tides-lourinha.json e foram ajustadas por mínimos
 * quadrados a 2 anos de nível do mar do Open-Meteo (scripts/tides-fit.ts).
 * Assim a previsão funciona para qualquer data, sem chamadas externas.
 *
 * Precisão esperada: hora da baixa-mar com erro de minutos (não serve para
 * navegação). Não inclui efeitos do tempo (vento, pressão).
 */
import TIDES from "@/data/tides-lourinha.json";

type Doodson = [number, number, number, number]; // multiplicadores de tau, s, h, p
type Nodal = (N: number) => { f: number; u: number };

const D2R = Math.PI / 180;
const one: Nodal = () => ({ f: 1, u: 0 });
const m2: Nodal = (N) => ({ f: 1 - 0.037 * Math.cos(N), u: -2.1 * Math.sin(N) });
const k1: Nodal = (N) => ({ f: 1.006 + 0.115 * Math.cos(N), u: -8.9 * Math.sin(N) });
const o1: Nodal = (N) => ({ f: 1.009 + 0.187 * Math.cos(N), u: 10.8 * Math.sin(N) });
const k2: Nodal = (N) => ({ f: 1.024 + 0.286 * Math.cos(N), u: -17.7 * Math.sin(N) });
const mf: Nodal = (N) => ({ f: 1.043 + 0.414 * Math.cos(N), u: -23.7 * Math.sin(N) });
const mm: Nodal = (N) => ({ f: 1 - 0.13 * Math.cos(N), u: 0 });
const pow = (base: Nodal, n: number): Nodal => (N) => {
  const b = base(N);
  return { f: b.f ** n, u: b.u * n };
};

/** Ondas usadas (números de Doodson e correção nodal). */
export const CONSTITUENTS: Record<string, { d: Doodson; nodal: Nodal }> = {
  M2: { d: [2, 0, 0, 0], nodal: m2 },
  S2: { d: [2, 2, -2, 0], nodal: one },
  N2: { d: [2, -1, 0, 1], nodal: m2 },
  K2: { d: [2, 2, 0, 0], nodal: k2 },
  "2N2": { d: [2, -2, 0, 2], nodal: m2 },
  MU2: { d: [2, -2, 2, 0], nodal: m2 },
  NU2: { d: [2, -1, 2, -1], nodal: m2 },
  L2: { d: [2, 1, 0, -1], nodal: m2 },
  K1: { d: [1, 1, 0, 0], nodal: k1 },
  O1: { d: [1, -1, 0, 0], nodal: o1 },
  P1: { d: [1, 1, -2, 0], nodal: one },
  Q1: { d: [1, -2, 0, 1], nodal: o1 },
  M4: { d: [4, 0, 0, 0], nodal: pow(m2, 2) },
  MS4: { d: [4, 2, -2, 0], nodal: m2 },
  MN4: { d: [4, -1, 0, 1], nodal: pow(m2, 2) },
  M6: { d: [6, 0, 0, 0], nodal: pow(m2, 3) },
  MF: { d: [0, 2, 0, 0], nodal: mf },
  MM: { d: [0, 1, 0, -1], nodal: mm },
  SSA: { d: [0, 0, 2, 0], nodal: one },
  SA: { d: [0, 0, 1, 0], nodal: one },
};

/** Argumentos astronómicos (graus) no instante `ms` (epoch, UTC). */
export function astro(ms: number) {
  const T = (ms / 86400000 + 2440587.5 - 2451545.0) / 36525;
  const s = 218.3165 + 481267.8813 * T;
  const h = 280.4665 + 36000.7698 * T;
  const p = 83.3532 + 4069.0137 * T;
  const N = 125.0445 - 1934.1363 * T;
  const utHours = (((ms / 3600000) % 24) + 24) % 24;
  const tau = 15 * utHours + h - s;
  return { tau, s, h, p, N: N * D2R };
}

/** Termo de cada onda: [f·cos(V+u), f·sin(V+u)] (para o ajuste e a previsão). */
export function terms(ms: number): Record<string, [number, number]> {
  const a = astro(ms);
  const out: Record<string, [number, number]> = {};
  for (const [name, c] of Object.entries(CONSTITUENTS)) {
    const { f, u } = c.nodal(a.N);
    const V = (c.d[0] * a.tau + c.d[1] * a.s + c.d[2] * a.h + c.d[3] * a.p + u) * D2R;
    out[name] = [f * Math.cos(V), f * Math.sin(V)];
  }
  return out;
}

type Fitted = { z0: number; c: Record<string, [number, number]> };
const FIT = TIDES as unknown as Fitted;

/** Nível do mar previsto (m, relativo ao nível médio) no instante `ms`. */
export function seaLevel(ms: number, fit: Fitted = FIT): number {
  const t = terms(ms);
  let z = fit.z0;
  for (const [name, [a, b]] of Object.entries(fit.c)) {
    const tt = t[name];
    if (tt) z += a * tt[0] + b * tt[1];
  }
  return z;
}

const lisbonDay = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Lisbon", year: "numeric", month: "2-digit", day: "2-digit" });
const lisbonTime = new Intl.DateTimeFormat("pt-PT", { timeZone: "Europe/Lisbon", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });

export type LowTide = { time: string; height: number };

/**
 * Baixa-mares de um dia (AAAA-MM-DD, hora de Lisboa): normalmente duas.
 * Procura mínimos de 10 em 10 minutos e afina ao minuto.
 */
export function lowTides(date: string, fit: Fitted = FIT): LowTide[] {
  const [y, m, d] = date.split("-").map(Number);
  const start = Date.UTC(y, m - 1, d) - 3 * 3600000;
  const end = Date.UTC(y, m - 1, d + 1) + 3 * 3600000;
  const step = 10 * 60000;
  const out: LowTide[] = [];
  let prev = seaLevel(start - step, fit);
  let cur = seaLevel(start, fit);
  for (let t = start; t <= end; t += step) {
    const next = seaLevel(t + step, fit);
    if (cur <= prev && cur < next) {
      let best = t;
      let bestZ = cur;
      for (let tt = t - step; tt <= t + step; tt += 60000) {
        const z = seaLevel(tt, fit);
        if (z < bestZ) {
          bestZ = z;
          best = tt;
        }
      }
      if (lisbonDay.format(new Date(best)) === date) out.push({ time: lisbonTime.format(new Date(best)), height: Math.round(bestZ * 100) / 100 });
    }
    prev = cur;
    cur = next;
  }
  return out;
}

/** Margem por omissão à volta da baixa-mar em que as praias se podem visitar. */
export const LOW_TIDE_MARGIN_MIN = 120;

export type LowTideWindow = { from: string; to: string; low: string };

/** Só interessam as janelas com alguma parte entre as 08:00 e as 19:00 (visitas de dia). */
const DAY_FROM = 8 * 60;
const DAY_TO = 19 * 60;

/**
 * Janelas de maré baixa de um dia: da baixa-mar menos `margin` à baixa-mar mais
 * `margin` (hora de Lisboa). Ex.: baixa-mar 10:00 → das 08:00 às 12:00.
 */
export function lowTideWindows(date: string, margin = LOW_TIDE_MARGIN_MIN, daytimeOnly = true): LowTideWindow[] {
  const toMin = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3));
  const fmt = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
  return lowTides(date)
    .map((l) => {
      const t = toMin(l.time);
      return { start: t - margin, end: t + margin, low: l.time };
    })
    .filter((w) => !daytimeOnly || (w.end > DAY_FROM && w.start < DAY_TO))
    .map((w) => ({ from: fmt(Math.max(0, w.start)), to: fmt(Math.min(23 * 60 + 59, w.end)), low: w.low }));
}
