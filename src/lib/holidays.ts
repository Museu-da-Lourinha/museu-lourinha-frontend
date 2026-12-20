import { easterSunday } from "@/lib/museum-hours";

/**
 * Feriados nacionais de Portugal (e o Carnaval, que é facultativo) num ano.
 * Devolve [AAAA-MM-DD, nome].
 */
export function portugueseHolidays(year: number): [string, string][] {
  const [em, ed] = easterSunday(year);
  const easter = Date.UTC(year, em, ed);
  const rel = (days: number) => new Date(easter + days * 86400000).toISOString().slice(0, 10);
  const fixed = (m: number, d: number) => `${year}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
  return [
    [fixed(1, 1), "Ano Novo"],
    [rel(-47), "Carnaval (facultativo)"],
    [rel(-2), "Sexta-feira Santa"],
    [rel(0), "Páscoa"],
    [fixed(4, 25), "Dia da Liberdade"],
    [fixed(5, 1), "Dia do Trabalhador"],
    [rel(60), "Corpo de Deus"],
    [fixed(6, 10), "Dia de Portugal"],
    [fixed(8, 15), "Assunção de Nossa Senhora"],
    [fixed(10, 5), "Implantação da República"],
    [fixed(11, 1), "Todos os Santos"],
    [fixed(12, 1), "Restauração da Independência"],
    [fixed(12, 8), "Imaculada Conceição"],
    [fixed(12, 25), "Natal"],
  ];
}
