import { ciel, mettreEnForme, niveauPluie } from './previsions.js';

const t0 = Date.UTC(2026, 5, 4, 12) / 1000;
const temps = Array.from({ length: 48 }, (_, i) => t0 + (i - 24) * 3600);
const reponse = {
  current: { time: t0 + 900, temperature_2m: 27.6, apparent_temperature: 31.2, relative_humidity_2m: 88, precipitation: 1.24, weather_code: 63, wind_speed_10m: 11.4, is_day: 1 },
  hourly: { time: temps, temperature_2m: temps.map(() => 27.4), precipitation_probability: temps.map((_, i) => (i === 30 ? null : 80)), precipitation: temps.map((_, i) => (i < 24 ? 1 : 10)), weather_code: temps.map(() => 65), is_day: temps.map(() => 1) },
  daily: { time: [t0], weather_code: [95], temperature_2m_max: [30.2], temperature_2m_min: [23.8], precipitation_sum: [42.26], precipitation_probability_max: [null] },
};

describe('Météo d’un endroit', () => {
  it('traduit les codes du ciel', () => {
    expect([0, 2, 3, 45, 53, 61, 65, 80, 82, 95, 99].map(ciel)).toEqual(['SOLEIL', 'NUAGES', 'COUVERT', 'BRUME', 'BRUINE', 'PLUIE', 'FORTE_PLUIE', 'PLUIE', 'FORTE_PLUIE', 'ORAGE', 'ORAGE']);
  });

  it('commence à l’heure en cours et calcule les cumuls', () => {
    const m = mettreEnForme(reponse);
    expect(m.maintenant).toMatchObject({ temperature: 28, ressenti: 31, humidite: 88, ciel: 'PLUIE', pluieMm: 1.2 });
    expect(m.heures[0].heure).toBe('2026-06-04T12:00:00.000Z');
    expect(m.heures).toHaveLength(24);
    expect(m.pluie.prevue6h).toBe(60);
    expect(m.jours[0]).toMatchObject({ max: 30, min: 24, pluieMm: 42.3, probabilite: 0, ciel: 'ORAGE' });
  });

  it('applique les seuils des alertes', () => {
    expect(niveauPluie(39, 6)).toBeNull();
    expect(niveauPluie(40, 6)).toBe('VIGILANCE');
    expect(niveauPluie(80, 6)).toBe('DANGER');
    expect(niveauPluie(200, 5)).toBeNull();
  });
});
