import { SEUILS_PLUIE, type NiveauPluie } from '../regles/pluie.js';

/** Réponse d'Open-Meteo, limitée à ce que l'on demande (dates en secondes). */
export interface ReponseOpenMeteo {
  current: { time: number; temperature_2m: number; apparent_temperature: number; relative_humidity_2m: number; precipitation: number; weather_code: number; wind_speed_10m: number; is_day: number };
  hourly: { time: number[]; temperature_2m: number[]; precipitation_probability: (number | null)[]; precipitation: (number | null)[]; weather_code: number[]; is_day: number[] };
  daily: { time: number[]; weather_code: number[]; temperature_2m_max: number[]; temperature_2m_min: number[]; precipitation_sum: (number | null)[]; precipitation_probability_max: (number | null)[] };
}

export type Ciel = 'SOLEIL' | 'NUAGES' | 'COUVERT' | 'BRUME' | 'BRUINE' | 'PLUIE' | 'FORTE_PLUIE' | 'ORAGE';

/** Code météo international (WMO 4677) → un dessin et un mot. */
export function ciel(code: number): Ciel {
  if (code <= 1) return 'SOLEIL';
  if (code === 2) return 'NUAGES';
  if (code === 3) return 'COUVERT';
  if (code <= 48) return 'BRUME';
  if (code <= 57) return 'BRUINE';
  if (code >= 95) return 'ORAGE';
  if (code === 65 || code === 67 || code === 82) return 'FORTE_PLUIE';
  return 'PLUIE';
}

const un = (n: number) => Math.round(n * 10) / 10;
const iso = (s: number) => new Date(s * 1000).toISOString();

/** Niveau atteint par un cumul de pluie, avec les mêmes seuils que les alertes. */
export function niveauPluie(cumulMm: number, fenetreH: number): NiveauPluie | null {
  const seuil = SEUILS_PLUIE.find((s) => s.fenetreH === fenetreH)?.mm;
  if (!seuil) return null;
  return cumulMm >= seuil.DANGER ? 'DANGER' : cumulMm >= seuil.RISQUE ? 'RISQUE' : cumulMm >= seuil.VIGILANCE ? 'VIGILANCE' : null;
}

export function mettreEnForme(r: ReponseOpenMeteo) {
  const t = r.current.time;
  const h = r.hourly;
  // La pluie d'une heure est celle des 60 minutes qui la précèdent
  const somme = (debut: number, fin: number) => un(h.time.reduce((s, x, i) => (x > debut && x <= fin ? s + (h.precipitation[i] ?? 0) : s), 0));
  const heures = h.time
    .map((x, i) => ({ heure: iso(x), temperature: Math.round(h.temperature_2m[i]), probabilite: h.precipitation_probability[i] ?? 0, pluieMm: un(h.precipitation[i] ?? 0), ciel: ciel(h.weather_code[i]), jour: h.is_day[i] === 1, x }))
    .filter((o) => o.x > t - 3600)
    .slice(0, 24)
    .map(({ x: _, ...o }) => o);
  return {
    maintenant: {
      temperature: Math.round(r.current.temperature_2m),
      ressenti: Math.round(r.current.apparent_temperature),
      humidite: Math.round(r.current.relative_humidity_2m),
      ventKmh: Math.round(r.current.wind_speed_10m),
      pluieMm: un(r.current.precipitation),
      ciel: ciel(r.current.weather_code),
      jour: r.current.is_day === 1,
      heure: iso(t),
    },
    heures,
    jours: r.daily.time.map((x, i) => ({
      date: iso(x),
      ciel: ciel(r.daily.weather_code[i]),
      max: Math.round(r.daily.temperature_2m_max[i]),
      min: Math.round(r.daily.temperature_2m_min[i]),
      pluieMm: un(r.daily.precipitation_sum[i] ?? 0),
      probabilite: r.daily.precipitation_probability_max[i] ?? 0,
    })),
    pluie: { tombee24h: somme(t - 24 * 3600, t), prevue6h: somme(t, t + 6 * 3600) },
  };
}
export type Previsions = ReturnType<typeof mettreEnForme>;
