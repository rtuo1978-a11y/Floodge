import { Injectable, Logger } from '@nestjs/common';
import { pointDansGeometrie, type Point } from '../common/geo.js';
import { Memoire, telecharger } from '../common/memoire.js';
import { mettreEnForme, type Previsions, type ReponseOpenMeteo } from './previsions.js';
import { dateDuFlux, FLUX_SODEXAM, liensDuFlux, lireCap, type VigilanceSodexam } from './sodexam.js';

const MINUTE = 60_000;

/**
 * Deux sources, jamais mélangées à l'écran :
 *  - les vigilances viennent du flux officiel de la SODEXAM ;
 *  - température, pluie et prévisions viennent d'Open-Meteo, car la SODEXAM ne publie pas ces mesures en accès libre.
 */
@Injectable()
export class MeteoService {
  private readonly logger = new Logger(MeteoService.name);
  private readonly previsions = new Memoire<Previsions>(10 * MINUTE);
  private readonly vigilances = new Memoire<{ liste: VigilanceSodexam[]; majLe: string | null }>(5 * MINUTE);

  /** Météo au kilomètre près : deux voisins partagent la même réponse. */
  async lire(p: Point): Promise<Previsions | null> {
    const lat = p.latitude.toFixed(2);
    const lng = p.longitude.toFixed(2);
    const q = new URLSearchParams({
      latitude: lat,
      longitude: lng,
      current: 'temperature_2m,apparent_temperature,relative_humidity_2m,precipitation,weather_code,wind_speed_10m,is_day',
      hourly: 'temperature_2m,precipitation_probability,precipitation,weather_code,is_day',
      daily: 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max',
      timezone: 'Africa/Abidjan',
      timeformat: 'unixtime',
      past_hours: '24',
      forecast_hours: '30',
      forecast_days: '5',
    });
    try {
      return await this.previsions.lire(`${lat},${lng}`, async () =>
        mettreEnForme((await (await telecharger(`https://api.open-meteo.com/v1/forecast?${q}`)).json()) as ReponseOpenMeteo),
      );
    } catch (e) {
      this.logger.warn(`Météo indisponible : ${(e as Error).message}`);
      return null;
    }
  }

  private lireFlux() {
    return this.vigilances.lire('flux', async () => {
      const rss = await (await telecharger(FLUX_SODEXAM)).text();
      const lues = await Promise.all(
        liensDuFlux(rss).map(async (l) => {
          try {
            return lireCap(await (await telecharger(l)).text());
          } catch (e) {
            this.logger.warn(`Vigilance SODEXAM illisible : ${(e as Error).message}`);
            return null;
          }
        }),
      );
      return { liste: lues.filter((v) => v !== null), majLe: dateDuFlux(rss) };
    });
  }

  /**
   * Vigilances SODEXAM qui concernent un point. Sans contour, elle est gardée : mieux vaut prévenir trop que pas assez.
   * `aJour` est faux si le flux ne répond pas ou n'a pas bougé depuis un mois : l'écran ne doit alors
   * jamais laisser croire que « pas de vigilance » veut dire « pas de danger ».
   */
  async sodexamIci(p: Point, maintenant = new Date()) {
    try {
      const { liste, majLe } = await this.lireFlux();
      const ici = liste
        .filter((v) => !v.expire || Date.parse(v.expire) > maintenant.getTime())
        .filter((v) => !v.polygones.length || v.polygones.some((c) => pointDansGeometrie(p, { type: 'Polygon', coordinates: [c.map((x) => [x.longitude, x.latitude])] })))
        .map(({ polygones: _, ...v }) => v);
      return { aJour: majLe !== null && maintenant.getTime() - Date.parse(majLe) < 30 * 24 * 60 * MINUTE, majLe, vigilances: ici };
    } catch (e) {
      this.logger.warn(`Flux SODEXAM indisponible : ${(e as Error).message}`);
      return { aJour: false, majLe: null, vigilances: [] };
    }
  }
}
