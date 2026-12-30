import { Injectable, Logger } from '@nestjs/common';
import { distanceMetres, pointDansGeometrie, type Point } from '../common/geo.js';
import { Memoire, telecharger } from '../common/memoire.js';
import { MeteoService } from '../meteo/meteo.service.js';
import { niveauPluie } from '../meteo/previsions.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { evaluerSituation, RAYON_SITUATION_M } from '../regles/situation.js';
import { SignalementsService } from '../signalements/signalements.service.js';
import { AlertesService } from '../alertes/alertes.service.js';

export interface LieuTrouve extends Point {
  nom: string;
  detail: string;
}

const HEURE = 3_600_000;
/** Rayon de recherche d'une station météo, et âge maximum de sa mesure */
const STATION_M = 15_000;
const STATION_H = 3;
export const sansAccent = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

export interface AdresseOsm {
  lat: string;
  lon: string;
  name?: string;
  display_name?: string;
}

/** Adresse d'OpenStreetMap (Nominatim) → nom court et précision. */
export function lireAdresses(r: AdresseOsm[]): LieuTrouve[] {
  const vus = new Set<string>();
  return r.flatMap((a) => {
    const parties = (a.display_name ?? '').split(', ');
    const nom = a.name || parties[0];
    if (!nom) return [];
    const detail = [...new Set(parties)].filter((x) => x && x !== nom && !/^C[oô]te d.Ivoire$/.test(x)).slice(0, 2).join(', ');
    const cle = sansAccent(`${nom}|${detail}`);
    if (vus.has(cle)) return [];
    vus.add(cle);
    return [{ nom, detail, latitude: Number(a.lat), longitude: Number(a.lon) }];
  });
}

@Injectable()
export class LieuxService {
  private readonly logger = new Logger(LieuxService.name);
  private readonly recherches = new Memoire<LieuTrouve[]>(24 * HEURE);
  private readonly noms = new Memoire<LieuTrouve | null>(24 * HEURE, undefined, 1000);
  /** Heure du prochain appel permis à Nominatim, qui accepte une demande par seconde pour toute l'application. */
  private creneau = 0;

  constructor(
    private readonly prisma: PrismaService,
    private readonly meteo: MeteoService,
    private readonly signalements: SignalementsService,
    private readonly alertes: AlertesService,
  ) {}

  private async nominatim<T>(chemin: string, params: Record<string, string>, attenteMaxMs: number): Promise<T> {
    const attente = Math.max(0, this.creneau - Date.now());
    if (attente > attenteMaxMs) throw new Error('trop de demandes');
    this.creneau = Date.now() + attente + 1_100;
    if (attente) await new Promise((r) => setTimeout(r, attente));
    const q = new URLSearchParams({ ...params, format: 'jsonv2', 'accept-language': 'fr' });
    return (await (await telecharger(`https://nominatim.openstreetmap.org/${chemin}?${q}`)).json()) as T;
  }

  /**
   * Quartiers connus de FlowManage, puis rues, marchés, écoles… d'OpenStreetMap.
   * `rapide` : quartiers seulement, pendant la frappe (Nominatim interdit la recherche lettre par lettre).
   */
  async chercher(texte: string, rapide = false): Promise<LieuTrouve[]> {
    const q = sansAccent(texte);
    if (q.length < 2) return [];
    const zones = await this.prisma.zoneRisque.findMany({ select: { nom: true, commune: true, geometrie: true } });
    const connus = zones
      .filter((z) => sansAccent(`${z.nom} ${z.commune}`).includes(q))
      .slice(0, 4)
      .flatMap((z) => {
        const plats = enPaires((z.geometrie as { coordinates: unknown[] }).coordinates.flat(4) as number[]);
        if (!plats.length) return [];
        const milieu = (i: number) => (Math.min(...plats.map((c) => c[i])) + Math.max(...plats.map((c) => c[i]))) / 2;
        return [{ nom: z.nom, detail: z.commune, latitude: milieu(1), longitude: milieu(0) }];
      });
    if (rapide) return connus;
    let adresses: LieuTrouve[] = [];
    try {
      adresses = await this.recherches.lire(q, async () => lireAdresses(await this.nominatim<AdresseOsm[]>('search', { q: texte.trim(), countrycodes: 'ci', limit: '8' }, 5_000)));
    } catch (e) {
      this.logger.warn(`Recherche d'adresses indisponible : ${(e as Error).message}`);
    }
    const dejaLa = new Set(connus.map((c) => sansAccent(c.nom)));
    return [...connus, ...adresses.filter((a) => !dejaLa.has(sansAccent(a.nom)))].slice(0, 8);
  }

  private nommer(p: Point) {
    const lat = p.latitude.toFixed(3);
    const lon = p.longitude.toFixed(3);
    return this.noms
      .lire(`${lat},${lon}`, async () => lireAdresses([await this.nominatim<AdresseOsm>('reverse', { lat, lon, zoom: '16' }, 1_500)])[0] ?? null)
      .catch(() => null);
  }

  /** Tout ce que l'on sait d'un endroit, maintenant. */
  async situation(p: Point) {
    const [proches, alertes, zones, sodexam, meteo, adresse, causes, mesures] = await Promise.all([
      this.signalements.lister({ lat: p.latitude, lng: p.longitude, rayonKm: RAYON_SITUATION_M / 1000, heures: 24 }),
      this.alertes.actives({ lat: p.latitude, lng: p.longitude }),
      this.prisma.zoneRisque.findMany({ select: { id: true, nom: true, commune: true, niveau: true, estDemo: true, geometrie: true } }),
      this.meteo.sodexamIci(p),
      this.meteo.lire(p),
      this.nommer(p),
      this.prisma.cause.findMany({ where: { statut: { in: ['VALIDE', 'TRANSMIS', 'EN_COURS'] } }, select: { latitude: true, longitude: true } }),
      this.prisma.observationMeteo.findMany({ where: { pluieMm: { not: null }, observeLe: { gte: new Date(Date.now() - STATION_H * HEURE), lte: new Date() } }, orderBy: { observeLe: 'desc' }, take: 200 }),
    ]);
    const vigilances = sodexam.vigilances;
    const station = mesures.filter((m) => distanceMetres(p, m) <= STATION_M).sort((x, y) => distanceMetres(p, x) - distanceMetres(p, y))[0];
    const zoneIci = zones.find((z) => pointDansGeometrie(p, z.geometrie));
    const commune = zoneIci?.commune ?? null;
    const actifs = proches.filter((s) => s.statut !== 'RESOLU');
    const alertesIci = alertes.filter(
      (a) =>
        (a.latitude !== null && a.longitude !== null && distanceMetres(p, { latitude: a.latitude, longitude: a.longitude }) <= (a.rayonKm ?? 5) * 1000) ||
        (a.zoneId !== null && a.zoneId === zoneIci?.id) ||
        (a.latitude === null && a.zoneId === null && (!a.commune || a.commune === commune)),
    );
    return {
      ...evaluerSituation({
        signalements: actifs.map((s) => ({
          niveau: s.niveau,
          confirme: s.statut === 'CONFIRME' || s._count.confirmations >= 2,
          ageH: (Date.now() - s.createdAt.getTime()) / HEURE,
        })),
        alertes: alertesIci.map((a) => a.niveau),
        vigilances: vigilances.map((v) => v.niveau),
        pluiePrevue: meteo ? niveauPluie(meteo.pluie.prevue6h, 6) : null,
        zone: zoneIci?.niveau ?? null,
      }),
      lieu: { nom: zoneIci?.nom ?? adresse?.nom ?? null, detail: commune ?? adresse?.detail ?? null },
      zone: zoneIci ? { nom: zoneIci.nom, commune: zoneIci.commune, niveau: zoneIci.niveau, estDemo: zoneIci.estDemo } : null,
      rayonM: RAYON_SITUATION_M,
      signalements: actifs
        .map((s) => ({ ...s, distanceKm: Math.round(distanceMetres(p, s) / 10) / 100 }))
        .sort((x, y) => x.distanceKm - y.distanceKm)
        .slice(0, 10),
      alertes: alertesIci,
      pointsNoirs: causes.filter((c) => distanceMetres(p, c) <= RAYON_SITUATION_M).length,
      sodexam,
      /** Dernière mesure d'une station proche, si le service cartographie en a importé une */
      station: station ? { nom: station.stationNom ?? station.stationCode, source: station.source, pluieMm: station.pluieMm, periodeH: station.periodeH, observeLe: station.observeLe } : null,
      actualiseLe: new Date().toISOString(),
    };
  }
}

function enPaires(plat: number[]) {
  const r: number[][] = [];
  for (let i = 0; i + 1 < plat.length; i += 2) r.push([plat[i], plat[i + 1]]);
  return r;
}
