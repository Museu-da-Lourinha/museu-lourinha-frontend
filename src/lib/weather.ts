/**
 * Previsão do tempo e da ondulação para a Lourinhã (Open-Meteo, sem chave; dados CC BY 4.0).
 * Usada no calendário do backoffice para planear as visitas de campo.
 * Só há previsão para os próximos 16 dias; fora disso, ou se o serviço falhar,
 * não aparece nada.
 */

/** Museu da Lourinhã. */
const LAT = 39.2417;
const LON = -9.3125;
const DAYS = 16;
/** Ponto no mar ao largo das praias (o mesmo do ajuste das marés). */
const SEA_LAT = 39.27;
const SEA_LON = -9.37;

export type DayWaves = {
  /** Altura máxima das ondas (m). */
  height: number;
  /** Período máximo (s). */
  period: number | null;
  /** Direção de onde vem a ondulação (N, NO…). */
  from: string | null;
};

/** Ícone a mostrar, por grupo de códigos WMO. */
export type WeatherIcon = "sun" | "partly" | "cloud" | "fog" | "drizzle" | "rain" | "snow" | "storm";

export type DayWeather = {
  /** Descrição curta (código WMO traduzido). */
  label: string;
  icon: WeatherIcon;
  min: number;
  max: number;
  /** Probabilidade máxima de chuva no dia (%). */
  rainChance: number | null;
  /** Chuva acumulada (mm). */
  rain: number | null;
  /** Vento máximo e rajadas (km/h). */
  wind: number | null;
  gusts: number | null;
  /** Ondulação (cerca de 10 dias de previsão; null depois disso). */
  waves: DayWaves | null;
};

/** Códigos WMO usados pelo Open-Meteo. */
const WMO: Record<number, string> = {
  0: "Céu limpo",
  1: "Pouco nublado",
  2: "Parcialmente nublado",
  3: "Nublado",
  45: "Nevoeiro",
  48: "Nevoeiro com geada",
  51: "Chuvisco fraco",
  53: "Chuvisco",
  55: "Chuvisco forte",
  56: "Chuvisco gelado",
  57: "Chuvisco gelado forte",
  61: "Chuva fraca",
  63: "Chuva",
  65: "Chuva forte",
  66: "Chuva gelada",
  67: "Chuva gelada forte",
  71: "Neve fraca",
  73: "Neve",
  75: "Neve forte",
  77: "Grãos de neve",
  80: "Aguaceiros fracos",
  81: "Aguaceiros",
  82: "Aguaceiros fortes",
  85: "Aguaceiros de neve",
  86: "Aguaceiros de neve fortes",
  95: "Trovoada",
  96: "Trovoada com granizo",
  99: "Trovoada com granizo forte",
};

const iconFor = (code: number): WeatherIcon => {
  if (code === 0) return "sun";
  if (code <= 2) return "partly";
  if (code === 3) return "cloud";
  if (code === 45 || code === 48) return "fog";
  if (code >= 51 && code <= 57) return "drizzle";
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return "snow";
  if (code >= 95) return "storm";
  return "rain";
};

type Daily = {
  time: string[];
  weather_code: (number | null)[];
  temperature_2m_max: (number | null)[];
  temperature_2m_min: (number | null)[];
  precipitation_probability_max: (number | null)[];
  precipitation_sum: (number | null)[];
  wind_speed_10m_max: (number | null)[];
  wind_gusts_10m_max: (number | null)[];
};

const round = (n: number | null | undefined) => (n == null ? null : Math.round(n));

const COMPASS = ["N", "NE", "E", "SE", "S", "SO", "O", "NO"];

/** Ondulação por dia. Vazio se o serviço falhar (o tempo aparece na mesma). */
async function wavesForecast(): Promise<Record<string, DayWaves>> {
  const url =
    `https://marine-api.open-meteo.com/v1/marine?latitude=${SEA_LAT}&longitude=${SEA_LON}` +
    `&daily=wave_height_max,wave_period_max,wave_direction_dominant&timezone=Europe%2FLisbon&forecast_days=${DAYS}`;
  try {
    const res = await fetch(url, { next: { revalidate: 3600 }, signal: AbortSignal.timeout(5000) });
    if (!res.ok) throw new Error(`Open-Meteo marine ${res.status}`);
    const { daily } = (await res.json()) as {
      daily: { time: string[]; wave_height_max: (number | null)[]; wave_period_max: (number | null)[]; wave_direction_dominant: (number | null)[] };
    };
    const out: Record<string, DayWaves> = {};
    daily.time.forEach((date, i) => {
      const h = daily.wave_height_max[i];
      if (h == null) return;
      const dir = daily.wave_direction_dominant[i];
      out[date] = {
        height: Math.round(h * 10) / 10,
        period: round(daily.wave_period_max[i]),
        from: dir == null ? null : COMPASS[Math.round(dir / 45) % 8],
      };
    });
    return out;
  } catch (err) {
    console.error("[calendário] Previsão da ondulação falhou", err);
    return {};
  }
}

/** Previsão por dia (AAAA-MM-DD, hora de Lisboa). Vazio se o serviço falhar. */
export async function weatherForecast(): Promise<Record<string, DayWeather>> {
  const wavesP = wavesForecast();
  const url =
    `https://api.open-meteo.com/v1/forecast?latitude=${LAT}&longitude=${LON}` +
    "&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,precipitation_sum,wind_speed_10m_max,wind_gusts_10m_max" +
    `&timezone=Europe%2FLisbon&forecast_days=${DAYS}`;
  try {
    const res = await fetch(url, { next: { revalidate: 3600 }, signal: AbortSignal.timeout(5000) });
    if (!res.ok) throw new Error(`Open-Meteo ${res.status}`);
    const { daily } = (await res.json()) as { daily: Daily };
    const waves = await wavesP;
    const out: Record<string, DayWeather> = {};
    daily.time.forEach((date, i) => {
      const code = daily.weather_code[i];
      const max = daily.temperature_2m_max[i];
      const min = daily.temperature_2m_min[i];
      if (code == null || max == null || min == null) return;
      out[date] = {
        label: WMO[code] ?? "—",
        icon: iconFor(code),
        min: Math.round(min),
        max: Math.round(max),
        rainChance: round(daily.precipitation_probability_max[i]),
        rain: daily.precipitation_sum[i] == null ? null : Math.round(daily.precipitation_sum[i]! * 10) / 10,
        wind: round(daily.wind_speed_10m_max[i]),
        gusts: round(daily.wind_gusts_10m_max[i]),
        waves: waves[date] ?? null,
      };
    });
    return out;
  } catch (err) {
    console.error("[calendário] Previsão do tempo falhou", err);
    return {};
  }
}
